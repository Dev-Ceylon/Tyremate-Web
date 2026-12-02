import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

function formatLocalDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function getDaysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
}

function getDaysInYear(year: number): number {
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
  return isLeap ? 366 : 365
}

describe("Sales Targets & Performance Calculation Engine", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("allows only monthly/annual assignment, auto-divides weekly/daily equally, and enforces RBAC", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)

    // 1. Log in as admin and verify seeded SalesRep user exists
    const adminLogin = await backend.login("admin", "1234")
    expect(adminLogin).toBeDefined()
    expect(adminLogin.permissions).toContain("targets.manage")

    // Admin fetches eligible sales reps
    const reps = await backend.invoke("salesTarget:getSalesReps")
    expect(Array.isArray(reps)).toBe(true)
    const salesRepUser = reps.find((r: any) => r.username === "salesrep")
    expect(salesRepUser).toBeDefined()
    expect(salesRepUser.id).toBeDefined()

    // Verify admin and superadmin are strictly excluded from eligible sales reps
    expect(reps.some((r: any) => r.username === "admin")).toBe(false)
    expect(reps.some((r: any) => r.username === "superadmin")).toBe(false)

    // Attempting to assign a target to an admin user must fail
    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: adminLogin.id,
        PeriodType: "monthly",
        TargetAmount: 100000,
        Category: "all",
      })
    ).rejects.toThrow(/not an eligible sales representative/i)

    // Attempting to directly create a daily or weekly target must fail
    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: salesRepUser.id,
        PeriodType: "daily",
        TargetAmount: 50000,
        Category: "all",
      })
    ).rejects.toThrow(/only 'monthly' and 'annually' targets can be assigned/i)

    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: salesRepUser.id,
        PeriodType: "weekly",
        TargetAmount: 250000,
        Category: "all",
      })
    ).rejects.toThrow(/only 'monthly' and 'annually' targets can be assigned/i)

    // Admin calling getMyActiveTargets is blocked because administrators do not receive targets
    await expect(
      backend.invoke("salesTarget:getMyActiveTargets")
    ).rejects.toThrow(/do not have permission/i)

    // Create a second sales rep user to verify multi-rep privacy
    const userAdmin = await backend.invoke("admin:createUser", {
      username: "john_sales",
      password: "password123",
      displayName: "John Sales Agent",
      roleIds: [4], // SalesRep role
    })
    expect(userAdmin.id).toBeDefined()

    // 2. Admin creates a Monthly target and an Annual target for 'salesrep'
    const now = new Date()
    const today = formatLocalDate(now)
    const daysInMonth = getDaysInMonth(now)
    const monthlyAmount = daysInMonth * 50000 // exact Rs. 50,000 / day & Rs. 350,000 / week
    const monthlyQty = daysInMonth * 2 // exact 2 units / day & 14 units / week

    const monthlyTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: salesRepUser.id,
      PeriodType: "monthly",
      TargetAmount: monthlyAmount,
      TargetQty: monthlyQty,
      Category: "all",
      Notes: "Monthly target for rep 1",
    })
    expect(monthlyTarget.TargetID).toBeDefined()
    expect(monthlyTarget.PeriodType).toBe("monthly")
    expect(monthlyTarget.PeriodDays).toBe(daysInMonth)
    expect(monthlyTarget.DerivedDailyAmount).toBe(50000)
    expect(monthlyTarget.DerivedWeeklyAmount).toBe(350000)
    expect(monthlyTarget.DerivedDailyQty).toBe(2)
    expect(monthlyTarget.DerivedWeeklyQty).toBe(14)
    expect(monthlyTarget.ActualAmount).toBe(0)
    expect(monthlyTarget.IsAchieved).toBe(0)
    expect(monthlyTarget.Status).toBe("in_progress")

    const annualTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: salesRepUser.id,
      PeriodType: "annually",
      TargetAmount: 5000000,
      TargetQty: 200,
      Category: "all",
    })
    expect(annualTarget.TargetID).toBeDefined()
    expect(annualTarget.PeriodType).toBe("annually")

    // Admin also creates a monthly target for rep 2 ('john_sales')
    const rep2Target = await backend.invoke("salesTarget:create", {
      SalesRepID: userAdmin.id,
      PeriodType: "monthly",
      TargetAmount: 750000,
      TargetQty: 30,
      Category: "all",
    })
    expect(rep2Target.TargetID).toBeDefined()

    // Admin can see all targets
    const allTargetsForAdmin = await backend.invoke("salesTarget:getAll")
    expect(allTargetsForAdmin.length).toBeGreaterThanOrEqual(3)

    // 3. Switch login to 'salesrep'
    const repLogin = await backend.login("salesrep", "1234")
    expect(repLogin.permissions).toContain("targets.view_own")
    expect(repLogin.permissions).not.toContain("targets.manage")

    // Rep calls salesTarget:getMyActiveTargets -> monthly & annually are assigned, daily & weekly are auto-divided from monthly
    const myActive = await backend.invoke("salesTarget:getMyActiveTargets")
    expect(myActive.monthly).toBeDefined()
    expect(myActive.monthly.TargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.annually).toBeDefined()
    expect(myActive.annually.TargetID).toBe(annualTarget.TargetID)

    expect(myActive.daily).toBeDefined()
    expect(myActive.daily.IsDerived).toBe(true)
    expect(myActive.daily.DerivedFromPeriodType).toBe("monthly")
    expect(myActive.daily.DerivedFromTargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.daily.StartDate).toBe(today)
    expect(myActive.daily.EndDate).toBe(today)
    expect(myActive.daily.TargetAmount).toBe(50000)
    expect(myActive.daily.TargetQty).toBe(2)

    expect(myActive.weekly).toBeDefined()
    expect(myActive.weekly.IsDerived).toBe(true)
    expect(myActive.weekly.DerivedFromPeriodType).toBe("monthly")
    expect(myActive.weekly.DerivedFromTargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.weekly.TargetAmount).toBe(350000)
    expect(myActive.weekly.TargetQty).toBe(14)

    // Rep calls salesTarget:getAll -> MUST strictly return only targets for salesrep
    const repTargets = await backend.invoke("salesTarget:getAll")
    expect(repTargets.length).toBe(2)
    repTargets.forEach((t: any) => {
      expect(t.SalesRepID).toBe(salesRepUser.id)
    })

    // Rep attempts parameter tampering by injecting another rep's ID in filter
    const spoofedTargets = await backend.invoke("salesTarget:getAll", { repId: userAdmin.id })
    expect(spoofedTargets.length).toBe(2)
    spoofedTargets.forEach((t: any) => {
      expect(t.SalesRepID).toBe(salesRepUser.id)
    })

    // 4. PRIVACY / RBAC ENFORCEMENT:
    await expect(
      backend.invoke("salesTarget:getById", rep2Target.TargetID)
    ).rejects.toThrow(/only authorized to view your own sales targets/i)

    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: salesRepUser.id,
        PeriodType: "monthly",
        TargetAmount: 100000,
      })
    ).rejects.toThrow(/permission.*targets\.manage/i)

    await expect(
      backend.invoke("salesTarget:delete", monthlyTarget.TargetID)
    ).rejects.toThrow(/permission.*targets\.manage/i)

    await expect(
      backend.invoke("salesTarget:getSalesReps")
    ).rejects.toThrow(/permission.*targets\.manage/i)

    // 5. SALES ATTRIBUTION & PROGRESS ACCUMULATION
    await backend.login("admin", "1234")

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-TARGET-01",
      Name: "Apex Haulers Ltd",
      Phone: "+94771112233",
      Address: "45 Port Road",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Bridgestone",
      Size: "195/65R15",
      Pattern: "Ecopia EP150",
    })

    // Create an approved SO for Rs 60,000 (qty 2 tyres @ 30,000 each) credited to salesrep today
    const so = await backend.invoke("so:create", {
      Date: today,
      Category: "tyre",
      CustomerID: customer.CustomerID,
      SalesRepID: salesRepUser.id,
      IsAdminApproved: 1,
      IsCompleted: 0,
    })
    expect(so.SoID).toBeDefined()

    await backend.invoke("soTyres:create", {
      SoID: so.SoID,
      TyreID: tyre.Id,
      Price: 30000,
      Discount: 0,
      Qty: 2,
      IsAdminApproved: 1,
    })

    // 6. Verify SalesRep sees live progress on auto-divided daily, weekly, and assigned monthly targets
    await backend.login("salesrep", "1234")
    const repActiveUpdated = await backend.invoke("salesTarget:getMyActiveTargets")

    // Derived daily target was Rs 50,000 / 2 units. Actual today is Rs 60,000 / 2 units -> ACHIEVED!
    expect(repActiveUpdated.daily.ActualAmount).toBe(60000)
    expect(repActiveUpdated.daily.ActualQty).toBe(2)
    expect(repActiveUpdated.daily.RemainingAmount).toBe(0)
    expect(repActiveUpdated.daily.RemainingQty).toBe(0)
    expect(repActiveUpdated.daily.AmountPercentage).toBe(100)
    expect(repActiveUpdated.daily.IsAchieved).toBe(1)
    expect(repActiveUpdated.daily.Status).toBe("achieved")

    // Derived weekly target was Rs 350,000 / 14 units. Actual this week is Rs 60,000 / 2 units -> in_progress
    expect(repActiveUpdated.weekly.ActualAmount).toBe(60000)
    expect(repActiveUpdated.weekly.ActualQty).toBe(2)
    expect(repActiveUpdated.weekly.RemainingAmount).toBe(290000)
    expect(repActiveUpdated.weekly.RemainingQty).toBe(12)
    expect(repActiveUpdated.weekly.IsAchieved).toBe(0)
    expect(repActiveUpdated.weekly.Status).toBe("in_progress")

    // Monthly target also reflects the Rs 60,000 actual
    expect(repActiveUpdated.monthly.ActualAmount).toBe(60000)
    expect(repActiveUpdated.monthly.ActualQty).toBe(2)
  })

  it("derives daily and weekly targets from annual target when no monthly target exists, and switches when monthly is added", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps.find((r: any) => r.username === "salesrep")

    const now = new Date()
    const daysInYear = getDaysInYear(now.getFullYear())
    const annualAmount = daysInYear * 10000 // exact Rs. 10,000/day & Rs. 70,000/week
    const annualQty = daysInYear * 1 // exact 1 unit/day & 7 units/week

    const annual = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "annually",
      TargetAmount: annualAmount,
      TargetQty: annualQty,
      Category: "all",
    })
    expect(annual.PeriodDays).toBe(daysInYear)
    expect(annual.DerivedDailyAmount).toBe(10000)
    expect(annual.DerivedWeeklyAmount).toBe(70000)
    expect(annual.DerivedDailyQty).toBe(1)
    expect(annual.DerivedWeeklyQty).toBe(7)

    // Log in as salesrep: daily and weekly should derive equally from the annual target
    await backend.login("salesrep", "1234")
    const activeFromAnnual = await backend.invoke("salesTarget:getMyActiveTargets")
    expect(activeFromAnnual.monthly).toBeNull()
    expect(activeFromAnnual.annually.TargetID).toBe(annual.TargetID)
    expect(activeFromAnnual.daily.IsDerived).toBe(true)
    expect(activeFromAnnual.daily.DerivedFromPeriodType).toBe("annually")
    expect(activeFromAnnual.daily.TargetAmount).toBe(10000)
    expect(activeFromAnnual.daily.TargetQty).toBe(1)
    expect(activeFromAnnual.weekly.IsDerived).toBe(true)
    expect(activeFromAnnual.weekly.DerivedFromPeriodType).toBe("annually")
    expect(activeFromAnnual.weekly.TargetAmount).toBe(70000)
    expect(activeFromAnnual.weekly.TargetQty).toBe(7)

    // Now admin assigns a monthly target -> daily and weekly should automatically switch to divide the monthly target
    await backend.login("admin", "1234")
    const daysInMonth = getDaysInMonth(now)
    const monthly = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: daysInMonth * 20000, // exact Rs. 20,000/day & Rs. 140,000/week
      TargetQty: daysInMonth * 2,
      Category: "all",
    })

    await backend.login("salesrep", "1234")
    const activeFromMonthly = await backend.invoke("salesTarget:getMyActiveTargets")
    expect(activeFromMonthly.monthly.TargetID).toBe(monthly.TargetID)
    expect(activeFromMonthly.daily.DerivedFromPeriodType).toBe("monthly")
    expect(activeFromMonthly.daily.TargetAmount).toBe(20000)
    expect(activeFromMonthly.daily.TargetQty).toBe(2)
    expect(activeFromMonthly.weekly.DerivedFromPeriodType).toBe("monthly")
    expect(activeFromMonthly.weekly.TargetAmount).toBe(140000)
    expect(activeFromMonthly.weekly.TargetQty).toBe(14)
  })

  it("handles category-specific targets, target updates recalculating breakdowns, and prevents duplicate periods", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps[0]
    const daysInMonth = getDaysInMonth(new Date())

    // 1. Create a monthly target for batteries only
    const batteryTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: daysInMonth * 5000,
      TargetQty: daysInMonth,
      Category: "battery",
      Notes: "Monthly Battery Target",
    })
    expect(batteryTarget.TargetID).toBeDefined()
    expect(batteryTarget.Category).toBe("battery")
    expect(batteryTarget.PeriodType).toBe("monthly")
    expect(batteryTarget.DerivedDailyAmount).toBe(5000)
    expect(batteryTarget.DerivedWeeklyAmount).toBe(35000)

    // 2. Prevent duplicate target for same rep, period, and category
    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: rep.id,
        PeriodType: "monthly",
        TargetAmount: 200000,
        Category: "battery",
      })
    ).rejects.toThrow(/already exists/i)

    // 3. Update target amount and notes -> derived weekly & daily automatically recalculate
    const updated = await backend.invoke("salesTarget:update", batteryTarget.TargetID, {
      TargetAmount: daysInMonth * 8000,
      Notes: "Revised Monthly Battery Target",
    })
    expect(updated.TargetAmount).toBe(daysInMonth * 8000)
    expect(updated.DerivedDailyAmount).toBe(8000)
    expect(updated.DerivedWeeklyAmount).toBe(56000)
    expect(updated.Notes).toBe("Revised Monthly Battery Target")

    // 4. Delete target
    const deleteResult = await backend.invoke("salesTarget:delete", batteryTarget.TargetID)
    expect(deleteResult.success).toBe(true)

    await expect(
      backend.invoke("salesTarget:getById", batteryTarget.TargetID)
    ).rejects.toThrow(/not found/i)
  })

  it("enforces that unapproved draft SOs do not count towards targets, and decrements upon SO deletion", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const today = formatLocalDate(new Date())
    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps[0]

    const target = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 4,
      Category: "all",
    })
    expect(target.ActualAmount).toBe(0)

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-REV-01",
      Name: "Reversion Test Customer",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Yokohama",
      Size: "215/60R16",
    })

    // 1. Create a DRAFT unapproved SO (IsAdminApproved = 0)
    const draftSo = await backend.invoke("so:create", {
      Date: today,
      Category: "tyre",
      CustomerID: customer.CustomerID,
      SalesRepID: rep.id,
      IsAdminApproved: 0,
      IsCompleted: 0,
    })
    await backend.invoke("soTyres:create", {
      SoID: draftSo.SoID,
      TyreID: tyre.Id,
      Price: 40000,
      Discount: 0,
      Qty: 2,
      IsAdminApproved: 0,
    })

    // Unapproved SO must NOT count towards target
    const targetWithDraft = await backend.invoke("salesTarget:getById", target.TargetID)
    expect(targetWithDraft.ActualAmount).toBe(0)
    expect(targetWithDraft.ActualQty).toBe(0)

    // 2. Admin approves the SO -> Target actuals now increase
    await backend.invoke("so:update", draftSo.SoID, {
      Date: today,
      Category: "tyre",
      IsAdminApproved: 1,
      IsCompleted: 0,
    })

    const targetWithApproved = await backend.invoke("salesTarget:getById", target.TargetID)
    expect(targetWithApproved.ActualAmount).toBe(80000)
    expect(targetWithApproved.ActualQty).toBe(2)
    expect(targetWithApproved.RemainingAmount).toBe(20000)

    // 3. Admin deletes the SO -> Target actuals must immediately revert to 0!
    await backend.invoke("so:delete", draftSo.SoID)

    const targetAfterDelete = await backend.invoke("salesTarget:getById", target.TargetID)
    expect(targetAfterDelete.ActualAmount).toBe(0)
    expect(targetAfterDelete.ActualQty).toBe(0)
    expect(targetAfterDelete.RemainingAmount).toBe(100000)
    expect(targetAfterDelete.IsAchieved).toBe(0)
  })

  it("handles category isolation: tyre sales do not count towards battery target and vice versa", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const today = formatLocalDate(new Date())
    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps[0]

    // Create a Tyre-only monthly target and a Battery-only monthly target for the same rep
    const tyreTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 80000,
      TargetQty: 2,
      Category: "tyre",
    })

    const batteryTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 40000,
      TargetQty: 1,
      Category: "battery",
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-CAT-01",
      Name: "Category Separation Logistics",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Goodyear",
      Size: "205/65R15",
    })

    await backend.invoke("batteries:create", {
      Brand: "Exide",
      Model: "Matrix 45Ah",
      Voltage: "12V",
      Capacity: "45Ah",
      Technology: "Lead-Acid",
      Application: "Automotive",
      ActualSellingPrice: 42000,
    })

    // Create an approved Tyre SO
    const tyreSo = await backend.invoke("so:create", {
      Date: today,
      Category: "tyre",
      CustomerID: customer.CustomerID,
      SalesRepID: rep.id,
      IsAdminApproved: 1,
      IsCompleted: 0,
    })
    await backend.invoke("soTyres:create", {
      SoID: tyreSo.SoID,
      TyreID: tyre.Id,
      Price: 40000,
      Discount: 0,
      Qty: 2,
      IsAdminApproved: 1,
    })

    // Check Tyre target: achieved (80,000 Rs, 2 tyres)
    const checkedTyreTarget = await backend.invoke("salesTarget:getById", tyreTarget.TargetID)
    expect(checkedTyreTarget.ActualAmount).toBe(80000)
    expect(checkedTyreTarget.ActualQty).toBe(2)
    expect(checkedTyreTarget.IsAchieved).toBe(1)

    // Check Battery target: MUST STILL BE 0!
    const checkedBatteryTarget = await backend.invoke("salesTarget:getById", batteryTarget.TargetID)
    expect(checkedBatteryTarget.ActualAmount).toBe(0)
    expect(checkedBatteryTarget.ActualQty).toBe(0)
    expect(checkedBatteryTarget.IsAchieved).toBe(0)
  })

  it("enforces role boundaries: Manager can manage targets while Cashier is completely blocked", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    // Create a Manager user (Role 2)
    await backend.invoke("admin:createUser", {
      username: "manager_user",
      password: "password123",
      displayName: "Branch Manager",
      roleIds: [2],
    })

    // Create a Cashier user (Role 3)
    await backend.invoke("admin:createUser", {
      username: "cashier_user",
      password: "password123",
      displayName: "Front Desk Cashier",
      roleIds: [3],
    })

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps[0]

    // 1. Manager Login: can manage monthly/annual targets
    await backend.login("manager_user", "password123")
    const managerCreatedTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 300000,
      Category: "all",
      Notes: "Target assigned by Branch Manager",
    })
    expect(managerCreatedTarget.TargetID).toBeDefined()
    expect(managerCreatedTarget.TargetAmount).toBe(300000)

    // 2. Cashier Login: completely blocked with ForbiddenError from all target endpoints
    await backend.login("cashier_user", "password123")

    await expect(
      backend.invoke("salesTarget:getAll")
    ).rejects.toThrow(/do not have permission.*targets/i)

    await expect(
      backend.invoke("salesTarget:getMyActiveTargets")
    ).rejects.toThrow(/do not have permission.*targets/i)

    await expect(
      backend.invoke("salesTarget:create", {
        SalesRepID: rep.id,
        PeriodType: "monthly",
        TargetAmount: 200000,
      })
    ).rejects.toThrow(/do not have permission.*targets/i)

    await expect(
      backend.invoke("salesTarget:delete", managerCreatedTarget.TargetID)
    ).rejects.toThrow(/do not have permission.*targets/i)
  })
})
