import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Backend Optimizations ($name)", ({ getTarget }) => {
  it("uses performance indexes in EXPLAIN QUERY PLAN, caches appSettings, batches admin:listUsers, and keeps SQL out of services", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login("superadmin", "1234")

    // 1. Verify EXPLAIN QUERY PLAN uses the new indexes
    const planText = (sql: string) => {
      const rows = backend.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as Array<{ detail?: string }>
      return rows.map((r) => r.detail || "").join(" | ")
    }

    expect(planText("SELECT SoID FROM SO ORDER BY Date DESC, SoID DESC LIMIT 20")).toMatch(/idx_so_date_id/)
    expect(planText("SELECT 1 FROM Inquiry WHERE ConvertedSOID = 1 LIMIT 1")).toMatch(/idx_inquiry_converted_so/)
    expect(planText("SELECT ID FROM PO ORDER BY Date DESC, ID DESC LIMIT 20")).toMatch(/idx_po_date_id/)
    expect(planText("SELECT ID FROM SOPayments WHERE SoID = 1")).toMatch(/idx_so_payments_soid/)
    expect(planText("SELECT ID FROM Reminders WHERE IsCompleted = 0 ORDER BY ReminderDate")).toMatch(/idx_reminders_pending_date/)

    // 2. Verify appSettingsService caches hot lookups and invalidates on write
    const appSettingsService = require(path.resolve(__dirname, "../../backend/packages/services/appSettingsService"))
    await backend.invoke("admin:setBusinessConfig", {
      businessName: "Cached Tyre House",
      address: "100 Main St",
      phone: "081-1112222",
    })
    const cfg1 = appSettingsService.getBusinessConfig()
    expect(cfg1.businessName).toBe("Cached Tyre House")

    // Direct DB mutation without cache invalidation should still return cached value
    backend.db.prepare("UPDATE AppSettings SET SettingValue = 'Mutated Direct' WHERE SettingKey = 'business.name'").run()
    expect(appSettingsService.getBusinessConfig().businessName).toBe("Cached Tyre House")

    // Writing via service invalidates cache immediately
    await backend.invoke("admin:setBusinessConfig", {
      businessName: "Updated Tyre House",
      address: "100 Main St",
      phone: "081-1112222",
    })
    expect(appSettingsService.getBusinessConfig().businessName).toBe("Updated Tyre House")

    // 3. Verify batched admin:listUsers returns roles accurately for seeded users
    const users = (await backend.invoke("admin:listUsers")) as Array<{ username: string; roles: Array<{ roleName: string }> }>
    const superAdmin = users.find((u) => u.username === "superadmin")
    const admin = users.find((u) => u.username === "admin")
    const salesrep = users.find((u) => u.username === "salesrep")
    expect(superAdmin?.roles.some((r) => r.roleName === "Super Admin")).toBe(true)
    expect(admin?.roles.some((r) => r.roleName === "Admin")).toBe(true)
    expect(salesrep?.roles.some((r) => r.roleName === "SalesRep")).toBe(true)

    // 4. Verify invoice:getBySourceIds returns only matching source records and handles empty/large lists
    expect(await backend.invoke("invoice:getBySourceIds", "delivery", [])).toEqual([])
    expect(await backend.invoke("invoice:getBySourceIds", "delivery", [999999])).toEqual([])

    const largeIds = Array.from({ length: 205 }, (_, i) => i + 1)
    const largeRes = await backend.invoke("invoice:getBySourceIds", "delivery", largeIds)
    expect(Array.isArray(largeRes)).toBe(true)

    // 5. Verify zero raw db.prepare( calls remain in backend/packages/services/*.js
    const servicesDir = path.resolve(__dirname, "../../backend/packages/services")
    const offenders: string[] = []
    for (const file of fs.readdirSync(servicesDir)) {
      if (!file.endsWith(".js")) continue
      const content = fs.readFileSync(path.join(servicesDir, file), "utf8")
      if (/db\.prepare\s*\(/.test(content)) {
        offenders.push(file)
      }
    }
    expect(offenders).toEqual([])
  })
})
