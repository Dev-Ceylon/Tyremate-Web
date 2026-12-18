import { beforeEach, describe, expect, it, vi } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("devTempLock mechanism", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("reports disabled when DEV_TEMP_LOCK_ENABLED is false", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    const status = await backend.invoke("devTempLock:getStatus")
    expect(status).toEqual({
      enabled: false,
      locked: false,
      durationDays: 14,
      firstStartedAtUtc: null,
      expiresAtUtc: null,
      lockedAtUtc: null,
    })
  })

  it("initializes and enforces lock when expired in database", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login()

    // Verify DevTempLock table exists
    const tableExists = backend.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='DevTempLock'").get()
    expect(tableExists).toBeDefined()

    // Insert an expired lock row directly into DevTempLock
    const past = new Date(Date.now() - 1000 * 60 * 60 * 24 * 15).toISOString()
    const expired = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString()
    backend.db.prepare("INSERT OR REPLACE INTO DevTempLock (Id, FirstStartedAtUtc, ExpiresAtUtc, LockedAtUtc) VALUES (1, ?, ?, NULL)").run(past, expired)

    const row = backend.db.prepare("SELECT * FROM DevTempLock WHERE Id = 1").get() as any
    expect(row.ExpiresAtUtc).toBe(expired)

    // Now test what devTempLockService does when DEV_TEMP_LOCK_ENABLED is true
    const config = require("../../backend/packages/config/devTempLockConfig")
    const service = require("../../backend/packages/services/devTempLockService")

    // Temporarily mock DEV_TEMP_LOCK_ENABLED
    config.DEV_TEMP_LOCK_ENABLED = true
    try {
      const lockStatus = service.getStatus()
      expect(lockStatus.enabled).toBe(true)
      expect(lockStatus.locked).toBe(true)
      expect(lockStatus.lockedAtUtc).toBeDefined()

      // Verify auth channels allow login and user retrieval while locked
      await backend.invoke("auth:clearUser")
      const clearedUser = await backend.invoke("auth:getUser")
      expect(clearedUser).toBeNull()

      const loggedIn = await backend.login("admin", "1234")
      expect(loggedIn).toBeDefined()
      expect(loggedIn.username).toBe("admin")

      const currentUser = await backend.invoke("auth:getUser")
      expect(currentUser).toBeDefined()
      expect(currentUser.username).toBe("admin")

      // And verify errorMiddleware blocks business calls for regular admin when locked
      await expect(backend.invoke("so:getAll")).rejects.toThrow(
        /This application is locked because its development access period has expired/
      )

      // Now login as superadmin - Super Admin bypasses lock restrictions
      const superAdminUser = await backend.login("superadmin", "1234")
      expect(superAdminUser).toBeDefined()
      expect(superAdminUser.username).toBe("superadmin")

      // Super Admin CAN perform business operations even when system is locked
      const soList = await backend.invoke("so:getAll")
      expect(Array.isArray(soList)).toBe(true)
    } finally {
      config.DEV_TEMP_LOCK_ENABLED = false
    }
  })

  it("allows superadmin to configure and enable/disable lock and update period", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)

    // Regular admin tries to configure lock -> rejected
    await backend.login("admin", "1234")
    await expect(
      backend.invoke("devTempLock:configure", { enabled: true, durationDays: 7 }),
    ).rejects.toThrow(/Only a Super Admin can configure temporary system lock settings/)

    // Super Admin configures lock -> accepted
    await backend.login("superadmin", "1234")
    const configured = await backend.invoke("devTempLock:configure", {
      enabled: true,
      durationDays: 30,
      restartPeriod: true,
    })
    expect(configured.enabled).toBe(true)
    expect(configured.durationDays).toBe(30)
    expect(configured.locked).toBe(false)
    expect(configured.expiresAtUtc).toBeDefined()

    // Regular admin logs in and can access system because 30-day period is in the future
    await backend.login("admin", "1234")
    const soList = await backend.invoke("so:getAll")
    expect(Array.isArray(soList)).toBe(true)

    // Now superadmin disables lock
    await backend.login("superadmin", "1234")
    const disabled = await backend.invoke("devTempLock:configure", { enabled: false })
    expect(disabled.enabled).toBe(false)
    expect(disabled.locked).toBe(false)
  })

  it("caches getStatus for 60s, invalidates on configure, and enforces expiry immediately", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    const service = require("../../backend/packages/services/devTempLockService")

    // 1. Warm the cache, then verify subsequent calls make 0 DB queries
    const first = service.getStatus()
    expect(first.enabled).toBe(false)

    const prepareSpy = vi.spyOn(backend.db, "prepare")
    try {
      const s1 = service.getStatus()
      const s2 = service.getStatus()
      const s3 = service.getStatus()
      expect(s1).toEqual(first)
      expect(s2).toEqual(first)
      expect(s3).toEqual(first)
      expect(prepareSpy).toHaveBeenCalledTimes(0)

      // Shallow-copy protection: mutating returned object does not corrupt cache
      s1.locked = true
      expect(service.getStatus().locked).toBe(false)

      // 2. configure() invalidates cache immediately
      await backend.login("superadmin", "1234")
      await backend.invoke("devTempLock:configure", {
        enabled: true,
        durationDays: 10,
        restartPeriod: true,
      })
      prepareSpy.mockClear()

      const afterConfigure = service.getStatus()
      expect(afterConfigure.enabled).toBe(true)
      expect(afterConfigure.durationDays).toBe(10)
      expect(afterConfigure.locked).toBe(false)
      expect(prepareSpy).toHaveBeenCalledTimes(0)

      // 3. TTL expiration triggers a fresh DB read
      const baseNow = Date.now()
      vi.useFakeTimers()
      try {
        vi.setSystemTime(baseNow + service.STATUS_CACHE_TTL_MS + 1000)
        prepareSpy.mockClear()
        const afterTtl = service.getStatus()
        expect(afterTtl.enabled).toBe(true)
        expect(prepareSpy.mock.calls.length).toBeGreaterThan(0)
      } finally {
        vi.useRealTimers()
      }

      // 4. Mid-TTL expiry enforcement: if expiresAtUtc passes, cache is bypassed immediately
      const baseExpiryTest = Date.now()
      const shortExpiry = new Date(baseExpiryTest + 5000).toISOString()
      await backend.invoke("devTempLock:configure", {
        enabled: true,
        expiresAtUtc: shortExpiry,
      })
      expect(service.getStatus().locked).toBe(false)

      vi.useFakeTimers()
      try {
        vi.setSystemTime(baseExpiryTest + 6000)
        prepareSpy.mockClear()
        const afterExpiry = service.getStatus()
        expect(afterExpiry.locked).toBe(true)
        expect(prepareSpy.mock.calls.length).toBeGreaterThan(0)
      } finally {
        vi.useRealTimers()
      }
    } finally {
      prepareSpy.mockRestore()
    }
  })
})
