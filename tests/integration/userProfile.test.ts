import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("User Profile Management ($name)", ({ getTarget }) => {
  it("reads and updates extended profile fields, syncs session displayName, validates inputs, and enforces RBAC", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login("admin", "1234")
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const branches = (await backend.invoke("branches:getAll")) as any[]
    const branchId = branches[0]?.Id ?? null

    // 1. Default profile for signed-in user
    const initial = (await backend.invoke("profile:getMe")) as any
    expect(initial.Username).toBe("admin")
    expect(initial.AvatarColor).toBe("#2563eb")
    expect(Array.isArray(initial.Roles)).toBe(true)
    expect(Array.isArray(initial.Permissions)).toBe(true)

    // 2. Validation rejections
    await expect(
      backend.invoke("profile:updateMe", { email: "not-an-email" }),
    ).rejects.toThrow(/valid email/i)

    await expect(
      backend.invoke("profile:updateMe", { avatarColor: "red" }),
    ).rejects.toThrow(/6-digit hex color/i)

    await expect(
      backend.invoke("profile:updateMe", { branchId: 999999 }),
    ).rejects.toThrow(/branch not found/i)

    // 3. Update full profile & verify session displayName sync
    const updated = (await backend.invoke("profile:updateMe", {
      displayName: "Kasun Perera",
      employeeCode: "EMP-007",
      jobTitle: "Operations Lead",
      department: "Sales & Workshop",
      branchId,
      nicOrIdNo: "901234567V",
      email: "kasun@tyremate.lk",
      phone: "077-1234567",
      secondaryPhone: "081-2223344",
      address: "100 Peradeniya Rd, Kandy",
      emergencyContactName: "Nimal Perera",
      emergencyContactPhone: "071-9998877",
      bio: "Managing Kandy showroom operations.",
      avatarColor: "#0d9488",
    })) as any

    expect(updated.DisplayName).toBe("Kasun Perera")
    expect(updated.EmployeeCode).toBe("EMP-007")
    expect(updated.JobTitle).toBe("Operations Lead")
    expect(updated.Department).toBe("Sales & Workshop")
    expect(updated.BranchId).toBe(branchId)
    expect(updated.Email).toBe("kasun@tyremate.lk")
    expect(updated.AvatarColor).toBe("#0d9488")

    const me = (await backend.invoke("auth:getUser")) as any
    expect(me.displayName).toBe("Kasun Perera")

    // 4. profile:getByUserId requires user.view permission
    const adminLookup = (await backend.invoke("profile:getByUserId", initial.UserId)) as any
    expect(adminLookup.Email).toBe("kasun@tyremate.lk")

    await backend.login("salesrep", "1234")
    await expect(backend.invoke("profile:getByUserId", initial.UserId)).rejects.toThrow(/permission/i)

    // SalesRep can still read and update their own profile
    const repProfile = (await backend.invoke("profile:getMe")) as any
    expect(repProfile.Username).toBe("salesrep")
    const repUpdated = (await backend.invoke("profile:updateMe", {
      displayName: "Sales Rep One",
      phone: "077-0001122",
    })) as any
    expect(repUpdated.DisplayName).toBe("Sales Rep One")
    expect(repUpdated.Phone).toBe("077-0001122")
  })
})
