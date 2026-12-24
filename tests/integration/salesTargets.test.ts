import { beforeEach, describe, expect, it } from "vitest"
import Database from "better-sqlite3"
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
    const monthStart = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1))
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

    // Rep calls salesTarget:getMyActiveTargets on Day 1 of the month -> monthly & annually are assigned, daily & weekly are auto-divided from monthly
    const myActive = await backend.invoke("salesTarget:getMyActiveTargets", monthStart)
    expect(myActive.monthly).toBeDefined()
    expect(myActive.monthly.TargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.annually).toBeDefined()
    expect(myActive.annually.TargetID).toBe(annualTarget.TargetID)

    expect(myActive.daily).toBeDefined()
    expect(myActive.daily.IsDerived).toBe(true)
    expect(myActive.daily.DerivedFromPeriodType).toBe("monthly")
    expect(myActive.daily.DerivedFromTargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.daily.StartDate).toBe(monthStart)
    expect(myActive.daily.EndDate).toBe(monthStart)
    expect(myActive.daily.BaseTargetAmount).toBe(50000)
    expect(myActive.daily.CarryForwardAmount).toBe(0)
    expect(myActive.daily.TargetAmount).toBe(50000)
    expect(myActive.daily.TargetQty).toBe(2)

    expect(myActive.weekly).toBeDefined()
    expect(myActive.weekly.IsDerived).toBe(true)
    expect(myActive.weekly.DerivedFromPeriodType).toBe("monthly")
    expect(myActive.weekly.DerivedFromTargetID).toBe(monthlyTarget.TargetID)
    expect(myActive.weekly.BaseTargetAmount).toBe(350000)
    expect(myActive.weekly.CarryForwardAmount).toBe(0)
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

    // Create an approved SO for Rs 60,000 (qty 2 tyres @ 30,000 each) credited to salesrep on Day 1
    const so = await backend.invoke("so:create", {
      Date: monthStart,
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
    const repActiveUpdated = await backend.invoke("salesTarget:getMyActiveTargets", monthStart)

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

    // Log in as salesrep on Jan 1: daily and weekly should derive equally from the annual target
    const yearStart = `${now.getFullYear()}-01-01`
    await backend.login("salesrep", "1234")
    const activeFromAnnual = await backend.invoke("salesTarget:getMyActiveTargets", yearStart)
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
    const monthStart = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1))
    const daysInMonth = getDaysInMonth(now)
    const monthly = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: daysInMonth * 20000, // exact Rs. 20,000/day & Rs. 140,000/week
      TargetQty: daysInMonth * 2,
      Category: "all",
    })

    await backend.login("salesrep", "1234")
    const activeFromMonthly = await backend.invoke("salesTarget:getMyActiveTargets", monthStart)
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

  it("carries forward unachieved shortfalls across days, weeks, months, and years without double-counting", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps.find((r: any) => r.username === "salesrep")

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-CF-01",
      Name: "Rollover Fleet Co",
    })
    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "205/55R16",
    })

    const recordApprovedSale = async (date: string, amount: number, qty: number) => {
      const so = await backend.invoke("so:create", {
        Date: date,
        Category: "tyre",
        CustomerID: customer.CustomerID,
        SalesRepID: rep.id,
        IsAdminApproved: 1,
        IsCompleted: 0,
      })
      await backend.invoke("soTyres:create", {
        SoID: so.SoID,
        TyreID: tyre.Id,
        Price: amount / qty,
        Discount: 0,
        Qty: qty,
        IsAdminApproved: 1,
      })
    }

    // ------------------------------------------------------------------
    // 1. DAILY & WEEKLY CARRY-FORWARD WITHIN A 30-DAY MONTH (June 2026)
    //    2026-06-01 is a Monday -> clean ISO weeks!
    //    Base Monthly = 300,000 (Base Daily = 10,000, Base Weekly = 70,000)
    //    Base Qty = 30 (Base Daily Qty = 1, Base Weekly Qty = 7)
    // ------------------------------------------------------------------
    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      StartDate: "2026-06-01",
      EndDate: "2026-06-30",
      TargetAmount: 300000,
      TargetQty: 30,
      Category: "all",
    })

    // Day 1 (Mon 2026-06-01): rep sells only Rs. 4,000 (qty 1) -> Rs. 6,000 shortfall
    await recordApprovedSale("2026-06-01", 4000, 1)

    await backend.login("salesrep", "1234")
    const day2 = await backend.invoke("salesTarget:getMyActiveTargets", "2026-06-02")
    expect(day2.daily.BaseTargetAmount).toBe(10000)
    expect(day2.daily.CarryForwardAmount).toBe(6000)
    expect(day2.daily.TargetAmount).toBe(16000)
    expect(day2.daily.BaseTargetQty).toBe(1)
    expect(day2.daily.CarryForwardQty).toBe(0)
    // Week 1 started on 2026-06-01 so no prior week shortfall yet
    expect(day2.weekly.BaseTargetAmount).toBe(70000)
    expect(day2.weekly.CarryForwardAmount).toBe(0)
    expect(day2.weekly.TargetAmount).toBe(70000)

    // Day 2 (Tue 2026-06-02): rep catches up AND surpasses by selling Rs. 20,000 (qty 2)
    // Total Jun 1..2 = 24,000 vs expected 20,000 -> Day 3 carry-forward resets to 0!
    await backend.login("admin", "1234")
    await recordApprovedSale("2026-06-02", 20000, 2)

    await backend.login("salesrep", "1234")
    const day3 = await backend.invoke("salesTarget:getMyActiveTargets", "2026-06-03")
    expect(day3.daily.CarryForwardAmount).toBe(0)
    expect(day3.daily.TargetAmount).toBe(10000)

    // No more sales in Week 1 (Jun 1..7 total = 24,000 vs 70,000 -> shortfall = 46,000; qty 3 vs 7 -> shortfall = 4)
    // On Week 2 (Mon 2026-06-08): Weekly target rolls over the 46,000 shortfall -> 70,000 + 46,000 = 116,000!
    const week2 = await backend.invoke("salesTarget:getMyActiveTargets", "2026-06-08")
    expect(week2.weekly.BaseTargetAmount).toBe(70000)
    expect(week2.weekly.CarryForwardAmount).toBe(46000)
    expect(week2.weekly.TargetAmount).toBe(116000)
    expect(week2.weekly.BaseTargetQty).toBe(7)
    expect(week2.weekly.CarryForwardQty).toBe(4)
    expect(week2.weekly.TargetQty).toBe(11)

    // In Week 2, rep sells Rs. 116,000 (qty 11) -> total Jun 1..14 = 140,000 (qty 14) = 100% on pace!
    await backend.login("admin", "1234")
    await recordApprovedSale("2026-06-10", 116000, 11)

    // On Week 3 (Mon 2026-06-15): Weekly carry-forward resets cleanly to 0!
    await backend.login("salesrep", "1234")
    const week3 = await backend.invoke("salesTarget:getMyActiveTargets", "2026-06-15")
    expect(week3.weekly.CarryForwardAmount).toBe(0)
    expect(week3.weekly.TargetAmount).toBe(70000)
    expect(week3.weekly.CarryForwardQty).toBe(0)
    expect(week3.weekly.TargetQty).toBe(7)

    // ------------------------------------------------------------------
    // 2. MONTHLY CARRY-FORWARD (June 2026 -> July 2026 -> August 2026 -> future Sept 2026)
    //    June total actual = 140,000 (qty 14) vs 300,000 (qty 30)
    //    -> June shortfall = 160,000 (qty 16) rolls into July!
    // ------------------------------------------------------------------
    await backend.login("admin", "1234")
    const julyTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      StartDate: "2026-07-01",
      EndDate: "2026-07-31",
      TargetAmount: 150000,
      TargetQty: 15,
      Category: "all",
    })
    // Effective July = 150,000 base + 160,000 carry-forward = 310,000 (exact 10,000/day & 70,000/week for 31 days!)
    expect(julyTarget.BaseTargetAmount).toBe(150000)
    expect(julyTarget.CarryForwardAmount).toBe(160000)
    expect(julyTarget.TargetAmount).toBe(310000)
    expect(julyTarget.BaseTargetQty).toBe(15)
    expect(julyTarget.CarryForwardQty).toBe(16)
    expect(julyTarget.TargetQty).toBe(31)
    expect(julyTarget.DerivedDailyAmount).toBe(10000)
    expect(julyTarget.DerivedWeeklyAmount).toBe(70000)

    // Editing July's base target updates BaseTargetAmount cleanly without double-counting carry-forward
    const editedJuly = await backend.invoke("salesTarget:update", julyTarget.TargetID, {
      TargetAmount: 150000,
      TargetQty: 15,
      Notes: "Confirmed base",
    })
    expect(editedJuly.BaseTargetAmount).toBe(150000)
    expect(editedJuly.CarryForwardAmount).toBe(160000)
    expect(editedJuly.TargetAmount).toBe(310000)

    // July actual = 250,000 (qty 25) -> remaining shortfall = 60,000 (qty 6) cascades into August!
    await recordApprovedSale("2026-07-15", 250000, 25)

    const augustTarget = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      StartDate: "2026-08-01",
      EndDate: "2026-08-31",
      TargetAmount: 200000,
      TargetQty: 20,
      Category: "all",
    })
    expect(augustTarget.BaseTargetAmount).toBe(200000)
    expect(augustTarget.CarryForwardAmount).toBe(60000)
    expect(augustTarget.TargetAmount).toBe(260000)
    expect(augustTarget.CarryForwardQty).toBe(6)
    expect(augustTarget.TargetQty).toBe(26)

    // Unfinished period check: while July is in progress (refDate = 2026-07-15), August must NOT prematurely get July's deficit
    await backend.login("salesrep", "1234")
    const midJulyActive = await backend.invoke("salesTarget:getMyActiveTargets", "2026-07-01")
    expect(midJulyActive.monthly.TargetAmount).toBe(310000)
    expect(midJulyActive.daily.TargetAmount).toBe(10000)
    expect(midJulyActive.weekly.TargetAmount).toBe(70000)

    // ------------------------------------------------------------------
    // 3. ANNUAL CARRY-FORWARD (2025 -> 2026)
    // ------------------------------------------------------------------
    await backend.login("admin", "1234")
    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "annually",
      StartDate: "2025-01-01",
      EndDate: "2025-12-31",
      TargetAmount: 1000000,
      TargetQty: 100,
      Category: "all",
    })
    // Rep sold 650,000 (qty 60) in 2025 -> shortfall = 350,000 (qty 40)
    await recordApprovedSale("2025-08-10", 650000, 60)

    const annual2026 = await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "annually",
      StartDate: "2026-01-01",
      EndDate: "2026-12-31",
      TargetAmount: 3300000, // + 350,000 carry-forward = 3,650,000 (exact 10,000/day & 70,000/week for 365 days!)
      TargetQty: 325, // + 40 carry-forward = 365 (exact 1/day & 7/week!)
      Category: "all",
    })
    expect(annual2026.BaseTargetAmount).toBe(3300000)
    expect(annual2026.CarryForwardAmount).toBe(350000)
    expect(annual2026.TargetAmount).toBe(3650000)
    expect(annual2026.BaseTargetQty).toBe(325)
    expect(annual2026.CarryForwardQty).toBe(40)
    expect(annual2026.TargetQty).toBe(365)
    expect(annual2026.DerivedDailyAmount).toBe(10000)
    expect(annual2026.DerivedWeeklyAmount).toBe(70000)
    expect(annual2026.DerivedDailyQty).toBe(1)
    expect(annual2026.DerivedWeeklyQty).toBe(7)

    // On Jan 1 2026 (no monthly target active for Jan), daily & weekly derive from 2026's effective annual target!
    await backend.login("salesrep", "1234")
    const jan1Active = await backend.invoke("salesTarget:getMyActiveTargets", "2026-01-01")
    expect(jan1Active.annually.TargetAmount).toBe(3650000)
    expect(jan1Active.annually.CarryForwardAmount).toBe(350000)
    expect(jan1Active.daily.TargetAmount).toBe(10000)
    expect(jan1Active.weekly.TargetAmount).toBe(70000)
  })

  it("projects pending inquiry pipeline onto active targets and transitions cleanly to actuals without double-counting once SO is approved", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const today = formatLocalDate(new Date())
    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps[0]

    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 4,
      Category: "all",
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-PRED-01",
      Name: "Forecast Test Customer",
    })
    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "205/55R16",
      Pattern: "Primacy 4",
      PurchasedPrice: 20000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 25000,
      MRP_WithVAT: 29500,
      ActualSellingPrice: 25000,
    })

    // 1. SalesRep logs an open inquiry (2 x 25,000 = 50,000) -> counted in forecast, not actuals
    await backend.login("salesrep", "1234")
    const inq = await backend.invoke("inquiries:create", {
      Date: today,
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: today,
      Notes: "Forecast pipeline inquiry",
      tyres: [{ TyreID: tyre.Id, Price: 25000, Discount: 0, Qty: 2 }],
    })

    const beforeApproval = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(beforeApproval.monthly.ActualAmount).toBe(0)
    expect(beforeApproval.monthly.AmountPercentage).toBe(0)
    expect(beforeApproval.monthly.PendingInquiryCount).toBe(1)
    expect(beforeApproval.monthly.PendingInquiryAmount).toBe(50000)
    expect(beforeApproval.monthly.PendingInquiryQty).toBe(2)
    expect(beforeApproval.monthly.PredictedAmount).toBe(50000)
    expect(beforeApproval.monthly.PredictedPercentage).toBe(50)
    expect(beforeApproval.daily.PendingInquiryAmount).toBe(50000)
    expect(beforeApproval.weekly.PendingInquiryAmount).toBe(50000)

    // 2. Admin links inquiry to a DRAFT SO (IsAdminApproved = 0) -> still stays in forecast
    await backend.login("admin", "1234")
    const draftSo = await backend.invoke("so:create", {
      Date: today,
      Category: "tyre",
      CustomerID: customer.CustomerID,
      SalesRepID: rep.id,
      InquiryID: inq.InquiryID,
      IsAdminApproved: 0,
      IsCompleted: 0,
    })
    await backend.invoke("soTyres:create", {
      SoID: draftSo.SoID,
      TyreID: tyre.Id,
      Price: 25000,
      Discount: 0,
      Qty: 2,
      NeedToOrderQty: 0,
      IsAdminApproved: 0,
    })

    await backend.login("salesrep", "1234")
    const whileDraft = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(whileDraft.monthly.ActualAmount).toBe(0)
    expect(whileDraft.monthly.PendingInquiryAmount).toBe(50000)
    expect(whileDraft.monthly.PredictedAmount).toBe(50000)

    // 3. Admin approves the SO -> moves into ActualAmount and leaves PendingInquiryAmount (no double counting!)
    await backend.login("admin", "1234")
    await backend.invoke("so:update", draftSo.SoID, {
      Date: today,
      IsAdminApproved: 1,
      IsCompleted: 0,
      IsPaymentCompleted: 0,
    })

    await backend.login("salesrep", "1234")
    const afterApproval = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(afterApproval.monthly.ActualAmount).toBe(50000)
    expect(afterApproval.monthly.AmountPercentage).toBe(50)
    expect(afterApproval.monthly.PendingInquiryCount).toBe(0)
    expect(afterApproval.monthly.PendingInquiryAmount).toBe(0)
    expect(afterApproval.monthly.PredictedAmount).toBe(50000)
    expect(afterApproval.monthly.PredictedPercentage).toBe(50)
  })

  it("tracks unified inquiries in pending pipeline and unified SOs in actuals without double-counting", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)

    const today = formatLocalDate(new Date())
    await backend.login("admin", "1234")
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps.find((r: any) => r.username === "salesrep")
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 2 })
    const prod = products.items[0]

    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 10,
      Category: "all",
    })

    // 1. SalesRep creates a unified inquiry (2 units x 15,000 = 30,000)
    await backend.login("salesrep", "1234")
    const inq = await backend.invoke("inquiries:create", {
      Category: "unified",
      CustomerID: customer.CustomerID,
      Notes: "Unified pipeline inquiry",
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 15000, DiscountPercent: 0 }],
    })

    const withUnifiedInq = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(withUnifiedInq.monthly.PendingInquiryCount).toBe(1)
    expect(withUnifiedInq.monthly.PendingInquiryQty).toBe(2)
    expect(withUnifiedInq.monthly.PendingInquiryAmount).toBe(30000)
    expect(withUnifiedInq.monthly.ActualAmount).toBe(0)
    expect(withUnifiedInq.monthly.PredictedAmount).toBe(30000)

    // 2. Admin converts the unified inquiry to a unified SO WITHOUT passing SalesRepID (matching UI flow)
    await backend.login("admin", "1234")
    const convertedSo = await backend.invoke("so:create", {
      Date: today,
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 15000, DiscountPercent: 0 }],
    })
    expect(convertedSo.SalesRepID).toBe(rep.id)

    await backend.login("salesrep", "1234")
    const afterUnifiedSo = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(afterUnifiedSo.monthly.ActualAmount).toBe(30000)
    expect(afterUnifiedSo.monthly.ActualQty).toBe(2)
    expect(afterUnifiedSo.monthly.PendingInquiryCount).toBe(0)
    expect(afterUnifiedSo.monthly.PendingInquiryAmount).toBe(0)
    expect(afterUnifiedSo.monthly.PredictedAmount).toBe(30000)
  })

  it.each([
    { name: "sql.js", getDriver: () => createSqlJsDriver() },
    { name: "better-sqlite3", getDriver: () => Promise.resolve({ native: new Database(":memory:") as any }) },
  ])("splits mixed unified inquiries/SOs across tyre & battery targets and restores pipeline on SO delete ($name)", async ({ getDriver }) => {
    const backend = await bootBackend(await getDriver())
    const today = formatLocalDate(new Date())

    await backend.login("admin", "1234")
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps.find((r: any) => r.username === "salesrep")
    const customer = (await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })).items[0]

    const types = (await backend.invoke("productTypes:list", { page: 1, limit: 50 })).items
    const tyreType = types.find((t: any) => t.Code === "TYRE")
    const batteryType = types.find((t: any) => t.Code === "BATTERY")
    const tyreProd = (await backend.invoke("products:getPaged", { productTypeId: tyreType.Id, page: 1, limit: 1 })).items[0]
    const batProd = (await backend.invoke("products:getPaged", { productTypeId: batteryType.Id, page: 1, limit: 1 })).items[0]

    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 10,
      Category: "tyre",
    })
    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 50000,
      TargetQty: 5,
      Category: "battery",
    })

    // 1. SalesRep creates a mixed unified inquiry (1 Tyre @ 20,000 + 1 Battery @ 15,000)
    await backend.login("salesrep", "1234")
    const inq = await backend.invoke("inquiries:create", {
      Category: "unified",
      CustomerID: customer.CustomerID,
      Notes: "Mixed category target split",
      items: [
        { ProductId: tyreProd.Id, Quantity: 1, UnitPrice: 20000, DiscountPercent: 0 },
        { ProductId: batProd.Id, Quantity: 1, UnitPrice: 15000, DiscountPercent: 0 },
      ],
    })

    const repTargetsInq = await backend.invoke("salesTarget:getMyActiveTargets", today)
    const tyreBefore = repTargetsInq.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "tyre")
    const batBefore = repTargetsInq.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "battery")
    expect(tyreBefore.PendingInquiryAmount).toBe(20000)
    expect(tyreBefore.PendingInquiryQty).toBe(1)
    expect(batBefore.PendingInquiryAmount).toBe(15000)
    expect(batBefore.PendingInquiryQty).toBe(1)

    // 2. Admin converts to unified SO -> each category target gets only its matching line
    await backend.login("admin", "1234")
    const so = await backend.invoke("so:create", {
      Date: today,
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      items: [
        { ProductId: tyreProd.Id, Quantity: 1, UnitPrice: 20000, DiscountPercent: 0 },
        { ProductId: batProd.Id, Quantity: 1, UnitPrice: 15000, DiscountPercent: 0 },
      ],
    })

    await backend.login("salesrep", "1234")
    const repTargetsSo = await backend.invoke("salesTarget:getMyActiveTargets", today)
    const tyreAfter = repTargetsSo.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "tyre")
    const batAfter = repTargetsSo.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "battery")
    expect(tyreAfter.ActualAmount).toBe(20000)
    expect(tyreAfter.ActualQty).toBe(1)
    expect(tyreAfter.PendingInquiryAmount).toBe(0)
    expect(batAfter.ActualAmount).toBe(15000)
    expect(batAfter.ActualQty).toBe(1)
    expect(batAfter.PendingInquiryAmount).toBe(0)

    // 3. Admin deletes the unified SO -> actuals drop to 0 and inquiry returns to pending pipeline
    await backend.login("admin", "1234")
    await backend.invoke("so:delete", so.SoID)

    await backend.login("salesrep", "1234")
    const repTargetsDeleted = await backend.invoke("salesTarget:getMyActiveTargets", today)
    const tyreRestored = repTargetsDeleted.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "tyre")
    const batRestored = repTargetsDeleted.allActive.find((t: any) => t.PeriodType === "monthly" && t.Category === "battery")
    expect(tyreRestored.ActualAmount).toBe(0)
    expect(tyreRestored.PendingInquiryAmount).toBe(20000)
    expect(batRestored.ActualAmount).toBe(0)
    expect(batRestored.PendingInquiryAmount).toBe(15000)
  })

  it("retroactively attributes Admin-owned InquirySO-linked SOs to SalesRep in both targets and performance scorecard", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    const today = formatLocalDate(new Date())

    const adminLogin = await backend.login("admin", "1234")
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const reps = await backend.invoke("salesTarget:getSalesReps")
    const rep = reps.find((r: any) => r.username === "salesrep")
    const customer = (await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })).items[0]
    const prod = (await backend.invoke("products:getPaged", { page: 1, limit: 1 })).items[0]

    await backend.invoke("salesTarget:create", {
      SalesRepID: rep.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 10,
      Category: "all",
    })

    await backend.login("salesrep", "1234")
    const inq = await backend.invoke("inquiries:create", {
      Category: "unified",
      CustomerID: customer.CustomerID,
      Notes: "Retroactive attribution test",
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 25000, DiscountPercent: 0 }],
    })

    await backend.login("admin", "1234")
    const so = await backend.invoke("so:create", {
      Date: today,
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 25000, DiscountPercent: 0 }],
    })

    // Simulate legacy/pre-fix row where SO.SalesRepID was saved as Admin's ID
    driver.db.prepare("UPDATE SO SET SalesRepID = ? WHERE SoID = ?").run(adminLogin.id, so.SoID)

    await backend.login("salesrep", "1234")
    const targets = await backend.invoke("salesTarget:getMyActiveTargets", today)
    expect(targets.monthly.ActualAmount).toBe(50000)
    expect(targets.monthly.ActualQty).toBe(2)
    expect(targets.monthly.PendingInquiryAmount).toBe(0)

    const scorecard = await backend.invoke("salesRepPerformance:getMyScorecard", {
      fromDate: today,
      toDate: today,
    })
    expect(scorecard.kpis.approvedRevenue).toBe(50000)
    expect(scorecard.kpis.unitsSold).toBe(2)
  })
})
