import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Super Admin Feature Management ($name)", ({ getTarget }) => {
  it("defaults all features enabled, restricts toggling to Super Admin only, and blocks disabled feature IPCs", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())

    // 1. Admin (roleId 1) can read flags, all enabled by default, but CANNOT toggle features
    await backend.login("admin", "1234")
    const initial = (await backend.invoke("featureFlags:getAll")) as {
      definitions: Array<{ key: string }>
      flags: Record<string, boolean>
    }
    expect(initial.definitions.length).toBeGreaterThanOrEqual(15)
    expect(initial.flags.opex_capex).toBe(true)
    expect(initial.flags.pre_sales).toBe(true)

    await expect(backend.invoke("featureFlags:setFlag", "opex_capex", false)).rejects.toThrow(
      /Only Super Admin can enable or disable system features/i,
    )
    await expect(backend.invoke("featureFlags:setFlags", { opex_capex: false })).rejects.toThrow(
      /Only Super Admin can enable or disable system features/i,
    )

    // SalesRep (roleId 4) is also blocked
    await backend.login("salesrep", "1234")
    await expect(backend.invoke("featureFlags:setFlag", "inquiries", false)).rejects.toThrow(
      /Only Super Admin can enable or disable system features/i,
    )

    // 2. Super Admin (roleId 0) disables opex_capex & pre_sales
    await backend.login("superadmin", "1234")
    await expect(backend.invoke("featureFlags:setFlag", "nonexistent_feature", false)).rejects.toThrow(
      /Unknown feature key/i,
    )

    const updated = (await backend.invoke("featureFlags:setFlags", {
      opex_capex: false,
      pre_sales: false,
    })) as { flags: Record<string, boolean> }
    expect(updated.flags.opex_capex).toBe(false)
    expect(updated.flags.pre_sales).toBe(false)

    // 3. Disabled feature IPC channels are blocked for all users (including Admin & Super Admin)
    await expect(backend.invoke("expense:getPaged", {})).rejects.toThrow(/disabled by the Super Admin/i)
    await expect(backend.invoke("preSales:getPaged", {})).rejects.toThrow(/disabled by the Super Admin/i)

    await backend.login("admin", "1234")
    await expect(backend.invoke("expense:getPaged", {})).rejects.toThrow(/disabled by the Super Admin/i)

    // 4. Super Admin re-enables opex_capex -> access immediately restored
    await backend.login("superadmin", "1234")
    await backend.invoke("featureFlags:setFlag", "opex_capex", true)
    const pagedExpenses = (await backend.invoke("expense:getPaged", {})) as { items: unknown[]; totalCount: number }
    expect(pagedExpenses.totalCount).toBe(0)
    expect(Array.isArray(pagedExpenses.items)).toBe(true)

    // pre_sales remains disabled until re-enabled
    await expect(backend.invoke("preSales:getPaged", {})).rejects.toThrow(/disabled by the Super Admin/i)
  })
})
