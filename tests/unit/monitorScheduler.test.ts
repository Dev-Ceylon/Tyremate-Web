import { createRequire } from "node:module"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)
const root = path.resolve(__dirname, "../..")

const monitorScheduler = require(path.join(root, "backend/packages/services/notifications/monitorScheduler"))
const { sessionStore } = require(path.join(root, "backend/apps/electron/auth/sessionStore"))

describe("monitorScheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    monitorScheduler.resetVisibility()
    sessionStore.clearUser()
  })

  afterEach(() => {
    vi.useRealTimers()
    monitorScheduler.resetVisibility()
    sessionStore.clearUser()
  })

  it("runs immediately and repeats on interval when initialDelayMs is 0 and auth is not required", () => {
    const onTick = vi.fn()
    const scheduler = monitorScheduler.createMonitorScheduler(onTick)

    scheduler.start({ intervalMs: 30000 })
    expect(onTick).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(30000)
    expect(onTick).toHaveBeenCalledTimes(2)

    scheduler.stop()
    vi.advanceTimersByTime(60000)
    expect(onTick).toHaveBeenCalledTimes(2)
  })

  it("defers initial execution when initialDelayMs > 0", () => {
    const onTick = vi.fn()
    const scheduler = monitorScheduler.createMonitorScheduler(onTick)

    scheduler.start({ intervalMs: 60000, initialDelayMs: 10000 })
    expect(onTick).not.toHaveBeenCalled()

    vi.advanceTimersByTime(9999)
    expect(onTick).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(60000)
    expect(onTick).toHaveBeenCalledTimes(2)

    scheduler.stop()
  })

  it("skips execution until user logs in when requireAuth is true", () => {
    const onTick = vi.fn()
    const scheduler = monitorScheduler.createMonitorScheduler(onTick)

    scheduler.start({
      intervalMs: 600000,
      initialDelayMs: 5000,
      requireAuth: true,
    })

    vi.advanceTimersByTime(5000)
    expect(onTick).not.toHaveBeenCalled()

    vi.advanceTimersByTime(monitorScheduler.AUTH_RETRY_INTERVAL_MS)
    expect(onTick).not.toHaveBeenCalled()

    sessionStore.setUser({ id: 1, username: "admin" })
    vi.advanceTimersByTime(monitorScheduler.AUTH_RETRY_INTERVAL_MS)
    expect(onTick).toHaveBeenCalledTimes(1)

    scheduler.stop()
  })

  it("pauses when tab is hidden and resumes without slamming when visible again", () => {
    const onTick = vi.fn()
    const scheduler = monitorScheduler.createMonitorScheduler(onTick)
    sessionStore.setUser({ id: 1, username: "admin" })

    scheduler.start({
      intervalMs: 600000,
      initialDelayMs: 1000,
      requireAuth: true,
      pauseWhenHidden: true,
    })

    // First run at 1000ms
    vi.advanceTimersByTime(1000)
    expect(onTick).toHaveBeenCalledTimes(1)

    // Hide tab -> advancing past interval does NOT run onTick
    monitorScheduler.setVisibility(false)
    vi.advanceTimersByTime(120000)
    expect(onTick).toHaveBeenCalledTimes(1)

    // Become visible while NOT overdue (only 120s of 600s elapsed -> 480s remaining)
    monitorScheduler.setVisibility(true)
    expect(onTick).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(479999)
    expect(onTick).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(2)

    // Hide tab again and advance past full 600s interval (overdue)
    monitorScheduler.setVisibility(false)
    vi.advanceTimersByTime(700000)
    expect(onTick).toHaveBeenCalledTimes(2)

    // Become visible when overdue -> waits DEFAULT_RESUME_DELAY_MS before running
    monitorScheduler.setVisibility(true)
    expect(onTick).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(monitorScheduler.DEFAULT_RESUME_DELAY_MS - 1)
    expect(onTick).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1)
    expect(onTick).toHaveBeenCalledTimes(3)

    scheduler.stop()
  })

  it("defers tick when shouldDefer returns true", () => {
    const onTick = vi.fn()
    let busy = true
    const scheduler = monitorScheduler.createMonitorScheduler(onTick)

    scheduler.start({
      intervalMs: 60000,
      initialDelayMs: 1000,
      shouldDefer: () => busy,
      deferMs: 1500,
    })

    vi.advanceTimersByTime(1000)
    expect(onTick).not.toHaveBeenCalled()

    busy = false
    vi.advanceTimersByTime(1500)
    expect(onTick).toHaveBeenCalledTimes(1)

    scheduler.stop()
  })
})
