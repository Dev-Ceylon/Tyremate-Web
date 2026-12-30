import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("People & HR Module ($name)", ({ getTarget }) => {
  it("manages employees, departments, bulk attendance, leave approvals with attendance sync, lifecycle events, and RBAC", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login("admin", "1234")

    // 1. Seeded departments & leave types
    const depts = (await backend.invoke("hr:departments:list", { activeOnly: true })) as Array<{ Id: number; Code: string }>
    expect(depts.length).toBeGreaterThanOrEqual(5)
    expect(depts.some((d) => d.Code === "WORKSHOP")).toBe(true)

    const leaveTypes = (await backend.invoke("hr:leaves:getTypes", { activeOnly: true })) as Array<{ Id: number; Code: string }>
    expect(leaveTypes.length).toBeGreaterThanOrEqual(4)
    const annualLeave = leaveTypes.find((lt) => lt.Code === "ANNUAL")!

    // 2. Startup backfill: seeded salesrep is auto-added to HREmployee; admin/superadmin are excluded
    const initialEmployees = (await backend.invoke("hr:employees:getPaged", { page: 1, limit: 25 })) as {
      items: Array<{ EmployeeCode: string; LinkedUsername: string | null }>
    }
    expect(initialEmployees.items.some((e) => e.LinkedUsername === "salesrep")).toBe(true)
    expect(initialEmployees.items.some((e) => e.LinkedUsername === "admin" || e.LinkedUsername === "superadmin")).toBe(false)

    // Calling sync again is a no-op
    const hrEmployeeService = require("../../backend/packages/services/hrEmployeeService")
    expect(hrEmployeeService.syncNonAdminUsersToEmployees()).toEqual({ created: 0 })

    // Creating a new non-admin user auto-creates a linked employee; creating an Admin does not
    await backend.invoke("admin:createUser", {
      username: "cashier_one",
      displayName: "Cashier One",
      password: "password123",
      roleIds: [3],
    })
    await backend.invoke("admin:createUser", {
      username: "admin_two",
      displayName: "Admin Two",
      password: "password123",
      roleIds: [1],
    })
    const afterCreate = (await backend.invoke("hr:employees:getPaged", { page: 1, limit: 25 })) as {
      items: Array<{ LinkedUsername: string | null }>
    }
    expect(afterCreate.items.some((e) => e.LinkedUsername === "cashier_one")).toBe(true)
    expect(afterCreate.items.some((e) => e.LinkedUsername === "admin_two")).toBe(false)

    // 3. Create branches for transfer test
    const b1 = (await backend.invoke("branches:create", { BranchCode: "HR-B1", BranchName: "Kandy Branch" })) as { Id: number }
    const b2 = (await backend.invoke("branches:create", { BranchCode: "HR-B2", BranchName: "Colombo Branch" })) as { Id: number }

    // 4. Create unlinked staff Employee & verify auto EmployeeCode + JOINED event
    const emp = (await backend.invoke("hr:employees:create", {
      FullName: "Kamal Perera",
      NicOrIdNo: "199512345678",
      Phone: "0771234567",
      BranchId: b1.Id,
      DepartmentId: depts[0].Id,
      Designation: "Senior Tyre Fitter",
      EmploymentType: "FULL_TIME",
      JoinDate: "2026-01-10",
    })) as any

    expect(emp.EmployeeCode).toMatch(/^EMP-\d{4}$/)
    expect(emp.BranchName).toBe("Kandy Branch")

    // Update branch -> logs BRANCH_TRANSFER event
    await backend.invoke("hr:employees:update", emp.Id, { BranchId: b2.Id })
    const events = (await backend.invoke("hr:employees:listEvents", emp.Id)) as Array<{ EventType: string }>
    expect(events.some((e) => e.EventType === "JOINED")).toBe(true)
    expect(events.some((e) => e.EventType === "BRANCH_TRANSFER")).toBe(true)

    // Paged directory
    const paged = (await backend.invoke("hr:employees:getPaged", { search: "Kamal", page: 1, limit: 10 })) as { items: unknown[]; totalCount: number }
    expect(paged.totalCount).toBe(1)

    // 4. Bulk daily attendance + monthly summary
    const daily = (await backend.invoke("hr:attendance:markBulk", {
      attendanceDate: "2026-12-15",
      branchId: b2.Id,
      entries: [{ EmployeeId: emp.Id, BranchId: b2.Id, Status: "PRESENT", CheckInTime: "08:30", CheckOutTime: "17:30" }],
    })) as Array<{ Status: string }>
    expect(daily[0].Status).toBe("PRESENT")

    const monthly = (await backend.invoke("hr:attendance:getMonthlySummary", { yearMonth: "2026-12" })) as Array<{ EmployeeId: number; PresentDays: number }>
    expect(monthly.find((m) => m.EmployeeId === emp.Id)?.PresentDays).toBe(1)

    // 5. SalesRep self-service leave request + Admin approval -> balance + attendance sync
    await backend.login("salesrep", "1234")
    const mine = (await backend.invoke("hr:employees:getMine")) as { Id: number }
    expect(mine.Id).toBeGreaterThan(0)

    // RBAC: SalesRep cannot create employees or approve leaves
    await expect(backend.invoke("hr:employees:create", { FullName: "Blocked", JoinDate: "2026-01-01" })).rejects.toThrow()

    const leaveReq = (await backend.invoke("hr:leaves:create", {
      LeaveTypeId: annualLeave.Id,
      FromDate: "2026-12-20",
      ToDate: "2026-12-21",
      Reason: "Family trip",
    })) as { Id: number; Days: number; Status: string }
    expect(leaveReq.Days).toBe(2)
    expect(leaveReq.Status).toBe("PENDING")

    // Overlapping leave request rejected
    await expect(
      backend.invoke("hr:leaves:create", {
        LeaveTypeId: annualLeave.Id,
        FromDate: "2026-12-21",
        ToDate: "2026-12-22",
        Reason: "Overlap",
      }),
    ).rejects.toThrow(/overlapping/i)

    // Admin approves -> deducts 2 days from balance & marks 2026-12-20/21 ON_LEAVE
    await backend.login("admin", "1234")
    const approved = (await backend.invoke("hr:leaves:review", leaveReq.Id, { decision: "APPROVED" })) as { Status: string }
    expect(approved.Status).toBe("APPROVED")

    const balances = (await backend.invoke("hr:leaves:getBalances", { employeeId: mine.Id, year: 2026 })) as Array<{ LeaveTypeId: number; UsedDays: number; RemainingDays: number }>
    const annualBal = balances.find((b) => b.LeaveTypeId === annualLeave.Id)!
    expect(annualBal.UsedDays).toBe(2)
    expect(annualBal.RemainingDays).toBe(12)

    const attDec20 = (await backend.invoke("hr:attendance:getDaily", { attendanceDate: "2026-12-20" })) as Array<{ EmployeeId: number; Status: string }>
    expect(attDec20.find((a) => a.EmployeeId === mine.Id)?.Status).toBe("ON_LEAVE")

    // 6. Verify EXPLAIN QUERY PLAN uses HR indexes
    const planText = (sql: string) =>
      (backend.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as Array<{ detail?: string }>)
        .map((r) => r.detail || "")
        .join(" | ")
    expect(planText("SELECT Id FROM HREmployee WHERE BranchId = 1 AND Status = 'ACTIVE'")).toMatch(/idx_hr_employee_branch_status/)
    expect(planText("SELECT Id FROM HRAttendance WHERE AttendanceDate = '2026-12-20' AND BranchId = 1")).toMatch(/idx_hr_attendance_date_branch/)
    expect(planText("SELECT Id FROM HRLeaveRequest WHERE Status = 'PENDING' ORDER BY FromDate DESC")).toMatch(/idx_hr_leave_req_status_dates/)

    // 7. Designation Master: seeded with non-admin roles + Cashier (excluding Admin & Super Admin)
    const seededDesignations = (await backend.invoke("hr:designations:list", { activeOnly: false })) as Array<{
      Id: number
      Code: string
      Name: string
      IsActive: number
    }>
    const seededNames = seededDesignations.map((d) => d.Name)
    expect(seededNames).toContain("Manager")
    expect(seededNames).toContain("Cashier")
    expect(seededNames).toContain("SalesRep")
    expect(seededNames).not.toContain("Admin")
    expect(seededNames).not.toContain("Super Admin")

    const createdDesig = (await backend.invoke("hr:designations:save", {
      Code: "TECH",
      Name: "Tyre Technician",
      Description: "Bay technician",
    })) as { Id: number; Code: string; Name: string }
    expect(createdDesig.Code).toBe("TECH")

    const empWithDesig = (await backend.invoke("hr:employees:create", {
      FullName: "Kamal Perera",
      DesignationId: createdDesig.Id,
      JoinDate: "2026-12-01",
    })) as { Id: number; DesignationId: number; Designation: string }
    expect(empWithDesig.DesignationId).toBe(createdDesig.Id)
    expect(empWithDesig.Designation).toBe("Tyre Technician")

    // Renaming a designation updates linked employee display name
    await backend.invoke("hr:designations:save", {
      Id: createdDesig.Id,
      Code: "TECH",
      Name: "Senior Tyre Technician",
      IsActive: 1,
    })
    const refreshedEmp = (await backend.invoke("hr:employees:getById", empWithDesig.Id)) as { Designation: string }
    expect(refreshedEmp.Designation).toBe("Senior Tyre Technician")

    // Newly created Cashier user auto-links to Cashier DesignationId
    const cashierRole = backend.db.prepare("SELECT roleId FROM roles WHERE roleName = 'Cashier'").get() as { roleId: number }
    const createdCashierUser = (await backend.invoke("admin:createUser", {
      username: "hr_cashier_1",
      password: "Password@123",
      displayName: "Nimali Silva",
      roleIds: [cashierRole.roleId],
    })) as { id: number }
    const cashierEmp = (await backend.invoke("hr:employees:getPaged", { search: "Nimali Silva" })) as {
      items: Array<{ UserId: number; DesignationId: number | null; Designation: string | null }>
    }
    const cashierDesig = seededDesignations.find((d) => d.Name === "Cashier")!
    expect(cashierEmp.items[0]?.UserId).toBe(createdCashierUser.id)
    expect(cashierEmp.items[0]?.DesignationId).toBe(cashierDesig.Id)
    expect(cashierEmp.items[0]?.Designation).toBe("Cashier")
  })
})
