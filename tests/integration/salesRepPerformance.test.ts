import { createRequire } from "node:module"
import path from "node:path"
import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

const require = createRequire(import.meta.url)
const root = path.resolve(__dirname, "../..")

function loadPerformanceService() {
  return require(path.join(root, "backend/packages/services/salesRepPerformanceService.js"))
}

function getContextFromUser(user: any) {
  return {
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      roles: user.roles || [],
      permissions: user.permissions || [],
    },
  }
}

async function seedAnalyticsScenario(backend: Awaited<ReturnType<typeof bootBackend>>) {
  const admin = await backend.login("admin", "1234")
  const adminCtx = getContextFromUser(admin)

  // Fetch seeded salesrep and create a second sales rep + manager + cashier
  const reps = await backend.invoke("salesTarget:getSalesReps")
  const rep1 = reps.find((r: any) => r.username === "salesrep")
  expect(rep1).toBeDefined()

  const rep2 = await backend.invoke("admin:createUser", {
    username: "rep_beta",
    password: "password123",
    displayName: "Beta Sales Rep",
    roleIds: [4],
  })

  const manager = await backend.invoke("admin:createUser", {
    username: "mgr_user",
    password: "password123",
    displayName: "Branch Manager",
    roleIds: [2],
  })

  const cashier = await backend.invoke("admin:createUser", {
    username: "cashier_user",
    password: "password123",
    displayName: "Front Cashier",
    roleIds: [3],
  })

  // Seed catalog fixtures via real IPC handlers
  const customer = await backend.invoke("customers:create", {
    CustomerCode: "PERF-CUS-01",
    Name: "Apex Fleet Services",
    Phone: "+94771234567",
    Address: "Colombo",
  })
  const customerId = customer.CustomerID

  const locationId = null

  const tyre = await backend.invoke("tyres:create", {
    Brand: "Michelin",
    Size: "205/55R16",
    Pattern: "Primacy 4",
  })
  const tyreId = tyre.Id ?? tyre.TyreID

  const battery = await backend.invoke("batteries:create", {
    Brand: "Exide",
    Model: "EX-65AH",
    Capacity: "65Ah",
    Voltage: "12V",
  })
  const batteryId = battery.Id ?? battery.BatteryID

  // Assign a monthly target for rep1 covering 2026-06-01 to 2026-06-30 (Rs. 300,000 -> Rs. 10,000/day)
  await backend.invoke("salesTarget:create", {
    SalesRepID: rep1.id,
    PeriodType: "monthly",
    StartDate: "2026-06-01",
    EndDate: "2026-06-30",
    TargetAmount: 300000,
    TargetQty: 10,
    Category: "all",
    Notes: "June Target",
  })

  // 1) Prior-period approved SO for rep1 on 2026-05-15 (Rs. 100,000 net, 2 tyres @ 50,000)
  const priorSoRes = backend.db
    .prepare(
      `INSERT INTO SO (Date, Category, SalesRepID, IsAdminApproved, IsCompleted, IsPaymentCompleted)
       VALUES ('2026-05-15', 'tyre', ?, 1, 1, 1)`
    )
    .run(rep1.id)
  const priorSoId = Number(priorSoRes.lastInsertRowid)
  backend.db.prepare(`INSERT INTO SoCustomer (SoID, CustomerID) VALUES (?, ?)`).run(priorSoId, customerId)
  backend.db
    .prepare(`INSERT INTO SOTyres (SoID, TyreID, Qty, Price, Discount) VALUES (?, ?, 2, 50000, 0)`)
    .run(priorSoId, tyreId)
  const priorPayId = Number(
    backend.db.prepare(`INSERT INTO Payments DEFAULT VALUES`).run().lastInsertRowid
  )
  backend.db.prepare(`INSERT INTO SOPayments (SoID, PaymentID) VALUES (?, ?)`).run(priorSoId, priorPayId)
  backend.db
    .prepare(`INSERT INTO CashPayments (PaymentID, AmountReceived, BalanceToReturn) VALUES (?, 100000, 0)`)
    .run(priorPayId)

  // 2) Current-period approved SO #1 (converted from Inquiry #1) on 2026-06-10:
  //    4 tyres @ 40,000 with 10% discount -> Gross 160,000, Discount 16,000, Net 144,000
  const inq1Res = backend.db
    .prepare(
      `INSERT INTO Inquiry (Date, Category, CustomerID, SalesRepID, IsCompleted, Notes)
       VALUES ('2026-06-09', 'tyre', ?, ?, 0, 'Fleet tyre inquiry')`
    )
    .run(customerId, rep1.id)
  const inq1Id = Number(inq1Res.lastInsertRowid)
  backend.db
    .prepare(`INSERT INTO InquiryTyres (InquiryID, TyreID, Qty, Price, Discount) VALUES (?, ?, 4, 40000, 10)`)
    .run(inq1Id, tyreId)

  const so1Res = backend.db
    .prepare(
      `INSERT INTO SO (Date, Category, SalesRepID, IsAdminApproved, IsCompleted, IsPaymentCompleted)
       VALUES ('2026-06-10', 'tyre', ?, 1, 0, 0)`
    )
    .run(rep1.id)
  const so1Id = Number(so1Res.lastInsertRowid)
  backend.db.prepare(`INSERT INTO SoCustomer (SoID, CustomerID) VALUES (?, ?)`).run(so1Id, customerId)
  backend.db
    .prepare(`INSERT INTO SOTyres (SoID, TyreID, Qty, Price, Discount) VALUES (?, ?, 4, 40000, 10)`)
    .run(so1Id, tyreId)
  backend.db.prepare(`UPDATE Inquiry SET ConvertedSOID = ? WHERE InquiryID = ?`).run(so1Id, inq1Id)
  backend.db.prepare(`INSERT INTO InquirySO (InquiryID, SOID) VALUES (?, ?)`).run(inq1Id, so1Id)

  // Payment on SO #1: Rs. 100,000 Cash + Rs. 20,000 Pending Cheque -> Settled 100,000, Outstanding 44,000
  const pay1CashId = Number(
    backend.db.prepare(`INSERT INTO Payments DEFAULT VALUES`).run().lastInsertRowid
  )
  backend.db.prepare(`INSERT INTO SOPayments (SoID, PaymentID) VALUES (?, ?)`).run(so1Id, pay1CashId)
  backend.db
    .prepare(`INSERT INTO CashPayments (PaymentID, AmountReceived, BalanceToReturn) VALUES (?, 100000, 0)`)
    .run(pay1CashId)

  const pay1ChqId = Number(
    backend.db.prepare(`INSERT INTO Payments DEFAULT VALUES`).run().lastInsertRowid
  )
  backend.db.prepare(`INSERT INTO SOPayments (SoID, PaymentID) VALUES (?, ?)`).run(so1Id, pay1ChqId)
  backend.db
    .prepare(
      `INSERT INTO ChequePayments (PaymentID, ChequeNumber, ChequeDate, BankName, Amount, Collected) VALUES (?, 'CHQ-9001', '2026-06-25', 'Commercial Bank', 20000, 0)`
    )
    .run(pay1ChqId)

  // Delivery on SO #1 completed on 2026-06-10
  const del1Res = backend.db
    .prepare(
      `INSERT INTO SODelivery (SoID, DeliveryDate, IsCompleted, CompletedAt, CompletedBy, CompletedByName, GatePassNo)
       VALUES (?, '2026-06-10', 1, '2026-06-10 15:00:00', ?, 'Sales Rep', 'GP-1001')`
    )
    .run(so1Id, rep1.id)
  const del1Id = Number(del1Res.lastInsertRowid)
  backend.db
    .prepare(
      `INSERT INTO SODeliveryLine (SODeliveryID, Qty, Amount)
       VALUES (?, 4, 144000)`
    )
    .run(del1Id)

  // Policy violation on SO #1 (pending, OVMX = over-max discount)
  backend.db
    .prepare(
      `INSERT INTO SOPolicyViolation (SoID, InquiryID, ViolationTypeCode, Qty, Price, MaxDiscountAllowed, AppliedDiscount, DiscountExcess, IsApproved, CreatedDateTime)
       VALUES (?, ?, 'OVMX', 4, 40000, 5, 10, 5, 0, '2026-06-10 10:00:00')`
    )
    .run(so1Id, inq1Id)

  // 3) Current-period approved SO #2 (battery) on 2026-06-12:
  //    2 batteries @ 30,000, discount 0 -> Net 60,000, fully paid via BankTransfer
  const so2Res = backend.db
    .prepare(
      `INSERT INTO SO (Date, Category, SalesRepID, IsAdminApproved, IsCompleted, IsPaymentCompleted)
       VALUES ('2026-06-12', 'battery', ?, 1, 1, 1)`
    )
    .run(rep1.id)
  const so2Id = Number(so2Res.lastInsertRowid)
  backend.db.prepare(`INSERT INTO SoCustomer (SoID, CustomerID) VALUES (?, ?)`).run(so2Id, customerId)
  backend.db
    .prepare(`INSERT INTO SOBatteries (SoID, BatteryID, Qty, Price, Discount) VALUES (?, ?, 2, 30000, 0)`)
    .run(so2Id, batteryId)
  const pay2BankId = Number(
    backend.db.prepare(`INSERT INTO Payments DEFAULT VALUES`).run().lastInsertRowid
  )
  backend.db.prepare(`INSERT INTO SOPayments (SoID, PaymentID) VALUES (?, ?)`).run(so2Id, pay2BankId)
  const bankDetailId = Number(
    backend.db
      .prepare(`INSERT INTO BankDetails (BankName, AccountNumber, AccountName, Branch) VALUES ('BOC', '12345678', 'TyreMate', 'Colombo')`)
      .run().lastInsertRowid
  )
  backend.db
    .prepare(`INSERT INTO BankTransferPayments (PaymentID, BankDetailsID, Amount) VALUES (?, ?, 60000)`)
    .run(pay2BankId, bankDetailId)

  // 4) Open unconverted inquiry #2 on 2026-06-14 (3 batteries @ 30,000 -> Rs. 90,000 open pipeline)
  const inq2Res = backend.db
    .prepare(
      `INSERT INTO Inquiry (Date, Category, CustomerID, SalesRepID, IsCompleted, Notes)
       VALUES ('2026-06-14', 'battery', ?, ?, 0, 'Pending battery quote')`
    )
    .run(customerId, rep1.id)
  const inq2Id = Number(inq2Res.lastInsertRowid)
  backend.db
    .prepare(`INSERT INTO InquiryBatteries (InquiryID, BatteryID, Qty, Price, Discount) VALUES (?, ?, 3, 30000, 0)`)
    .run(inq2Id, batteryId)

  return {
    admin,
    adminCtx,
    rep1,
    rep2,
    manager,
    cashier,
    customerId,
    so1Id,
    so2Id,
    inq1Id,
    inq2Id,
  }
}

describe("Sales Rep Performance Analytics — Phase 1 (Backend Engine & Admin Guard)", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("computes composite performance scores and verdicts accurately across edge cases", async () => {
    const driver = await createSqlJsDriver()
    await bootBackend(driver)
    const service = loadPerformanceService()

    // 1. No activity at all
    const empty = service.computePerformanceScore({
      approvedRevenue: 0,
      targetAmount: 0,
      approvedOrders: 0,
      totalInquiries: 0,
      convertedInquiries: 0,
      settledCollections: 0,
      discountViolations: 0,
    })
    expect(empty.score).toBe(0)
    expect(empty.verdict).toBe("no_activity")

    // 2. High performer (exceeding)
    const high = service.computePerformanceScore({
      approvedRevenue: 120000,
      targetAmount: 100000,
      approvedOrders: 10,
      totalInquiries: 10,
      convertedInquiries: 9,
      settledCollections: 115000,
      discountViolations: 0,
    })
    expect(high.score).toBeGreaterThanOrEqual(90)
    expect(high.verdict).toBe("exceeding")
    expect(high.pillars.every((p: any) => p.score !== null)).toBe(true)

    // 3. Dynamic weight normalization when no target and no inquiries exist
    const noTargetNoInq = service.computePerformanceScore({
      approvedRevenue: 50000,
      targetAmount: 0,
      approvedOrders: 2,
      totalInquiries: 0,
      convertedInquiries: 0,
      settledCollections: 50000,
      discountViolations: 0,
    })
    const quotaPillar = noTargetNoInq.pillars.find((p: any) => p.key === "quota")
    const convPillar = noTargetNoInq.pillars.find((p: any) => p.key === "conversion")
    const collPillar = noTargetNoInq.pillars.find((p: any) => p.key === "collection")
    const discPillar = noTargetNoInq.pillars.find((p: any) => p.key === "discipline")
    expect(quotaPillar.score).toBeNull()
    expect(convPillar.score).toBeNull()
    expect(collPillar.score).toBe(100)
    expect(discPillar.score).toBe(100)
    expect(noTargetNoInq.score).toBe(100)
    expect(noTargetNoInq.verdict).toBe("exceeding")

    // 4. Heavy policy violations pull down discipline score
    const violator = service.computePerformanceScore({
      approvedRevenue: 40000,
      targetAmount: 100000,
      approvedOrders: 2,
      totalInquiries: 10,
      convertedInquiries: 1,
      settledCollections: 10000,
      discountViolations: 7,
    })
    expect(violator.disciplineScore).toBe(0)
    expect(violator.score).toBeLessThan(45)
    expect(violator.verdict).toBe("behind")
  })

  it("enforces strict Admin and Super Admin only access (rejects Manager, Cashier, SalesRep, and unauthenticated)", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    const { rep1, manager, cashier } = await seedAnalyticsScenario(backend)
    const service = loadPerformanceService()

    // Unauthenticated
    expect(() => service.assertAdminOrSuperAdmin(null)).toThrow(/Authentication required/i)
    expect(() => service.assertAdminOrSuperAdmin({})).toThrow(/Authentication required/i)

    // SalesRep -> Forbidden
    const repLogin = await backend.login("salesrep", "1234")
    const repCtx = getContextFromUser(repLogin)
    expect(() => service.assertAdminOrSuperAdmin(repCtx)).toThrow(/Admin and Super Admin/i)
    expect(() => service.getLeaderboard({ fromDate: "2026-06-01", toDate: "2026-06-30" }, repCtx)).toThrow(
      /Admin and Super Admin/i
    )

    // Manager -> Forbidden
    const mgrLogin = await backend.login("mgr_user", "password123")
    const mgrCtx = getContextFromUser(mgrLogin)
    expect(() => service.assertAdminOrSuperAdmin(mgrCtx)).toThrow(/Admin and Super Admin/i)
    expect(() =>
      service.getRepScorecard(rep1.id, { fromDate: "2026-06-01", toDate: "2026-06-30" }, mgrCtx)
    ).toThrow(/Admin and Super Admin/i)

    // Cashier -> Forbidden
    const cashierLogin = await backend.login("cashier_user", "password123")
    const cashierCtx = getContextFromUser(cashierLogin)
    expect(() => service.assertAdminOrSuperAdmin(cashierCtx)).toThrow(/Admin and Super Admin/i)
    expect(() => service.getRepCalendar(rep1.id, { year: 2026, month: 6 }, cashierCtx)).toThrow(
      /Admin and Super Admin/i
    )
    expect(manager.id).toBeDefined()
    expect(cashier.id).toBeDefined()

    // Admin -> Allowed
    const adminLogin = await backend.login("admin", "1234")
    expect(() => service.assertAdminOrSuperAdmin(getContextFromUser(adminLogin))).not.toThrow()

    // Super Admin -> Allowed
    const superLogin = await backend.login("superadmin", "1234")
    const superCtx = getContextFromUser(superLogin)
    expect(() => service.assertAdminOrSuperAdmin(superCtx)).not.toThrow()
    const board = service.getLeaderboard(
      { fromDate: "2026-06-01", toDate: "2026-06-30" },
      superCtx
    )
    expect(board.reps.length).toBeGreaterThanOrEqual(2)
  })

  it("computes leaderboard, scorecard, calendar, day activity, and drill-downs accurately on sql.js", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    const { adminCtx, rep1, rep2, so1Id, so2Id, inq1Id, inq2Id } = await seedAnalyticsScenario(backend)
    const service = loadPerformanceService()

    // 1. Leaderboard for June 2026
    const leaderboard = service.getLeaderboard(
      { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all" },
      adminCtx
    )
    expect(leaderboard.summary.activeRepCount).toBeGreaterThanOrEqual(2)
    expect(leaderboard.summary.teamRevenue).toBe(204000) // 144,000 + 60,000
    expect(leaderboard.summary.teamPipeline).toBe(90000) // only unconverted inq2
    expect(leaderboard.summary.topPerformer?.repId).toBe(rep1.id)

    const rep1Row = leaderboard.reps.find((r: any) => r.repId === rep1.id)
    const rep2Row = leaderboard.reps.find((r: any) => r.repId === rep2.id)
    expect(rep1Row).toBeDefined()
    expect(rep2Row).toBeDefined()
    expect(rep1Row.approvedRevenue).toBe(204000)
    expect(rep1Row.targetAmount).toBe(300000)
    expect(rep1Row.attainmentPct).toBe(68)
    expect(rep1Row.pendingInquiryAmount).toBe(90000)
    expect(rep1Row.predictedRevenue).toBe(294000)
    expect(rep1Row.totalInquiries).toBe(2)
    expect(rep1Row.convertedInquiries).toBe(1)
    expect(rep1Row.conversionRate).toBe(50)
    expect(rep1Row.settledCollections).toBe(160000) // 100,000 cash + 60,000 bank
    expect(rep1Row.outstandingReceivables).toBe(44000)
    expect(rep1Row.discountViolations).toBe(1)
    expect(rep2Row.verdict).toBe("no_activity")

    // 2. Individual Scorecard (with prior-period comparison & time series)
    const scorecard = service.getRepScorecard(
      rep1.id,
      { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all", interval: "day" },
      adminCtx
    )
    expect(scorecard.rep.repId).toBe(rep1.id)
    expect(scorecard.kpis.approvedRevenue).toBe(204000)
    expect(scorecard.kpis.grossRevenue).toBe(220000)
    expect(scorecard.kpis.totalDiscount).toBe(16000)
    expect(scorecard.kpis.unitsSold).toBe(6)
    expect(scorecard.kpis.approvedOrders).toBe(2)
    expect(scorecard.kpis.completedOrders).toBe(1)
    expect(scorecard.kpis.avgOrderValue).toBe(102000)
    expect(scorecard.kpis.previousRevenue).toBe(100000) // May 15 order in prior 30-day window
    expect(scorecard.kpis.revenueGrowthPct).toBe(104) // (204000 - 100000) / 100000 * 100
    expect(scorecard.kpis.pendingInquiryCount).toBe(1)
    expect(scorecard.kpis.pendingInquiryAmount).toBe(90000)
    expect(scorecard.kpis.totalDeliveries).toBe(1)
    expect(scorecard.kpis.completedDeliveries).toBe(1)
    expect(scorecard.kpis.totalViolations).toBe(1)
    expect(scorecard.kpis.pendingViolations).toBe(1)
    expect(scorecard.categorySplit.tyreRevenue).toBe(144000)
    expect(scorecard.categorySplit.batteryRevenue).toBe(60000)
    expect(scorecard.paymentSplit.cash).toBe(100000)
    expect(scorecard.paymentSplit.bankTransfer).toBe(60000)
    expect(scorecard.paymentSplit.chequePending).toBe(20000)
    expect(scorecard.timeSeries.length).toBe(30)
    expect(scorecard.historicalQuotas.length).toBeGreaterThanOrEqual(1)

    // Verify week and month granularities also execute cleanly
    const weeklyScorecard = service.getRepScorecard(
      rep1.id,
      { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all", interval: "week" },
      adminCtx
    )
    expect(weeklyScorecard.timeSeries.length).toBeGreaterThanOrEqual(4)
    const monthlyScorecard = service.getRepScorecard(
      rep1.id,
      { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all", interval: "month" },
      adminCtx
    )
    expect(monthlyScorecard.timeSeries).toHaveLength(1)
    expect(monthlyScorecard.timeSeries[0].actualRevenue).toBe(204000)

    // 3. Calendar Heatmap for June 2026
    const calendar = service.getRepCalendar(
      rep1.id,
      { year: 2026, month: 6, category: "all" },
      adminCtx
    )
    expect(calendar.days).toHaveLength(30)
    const june10 = calendar.days.find((d: any) => d.date === "2026-06-10")
    const june12 = calendar.days.find((d: any) => d.date === "2026-06-12")
    const june14 = calendar.days.find((d: any) => d.date === "2026-06-14")
    expect(june10.approvedRevenue).toBe(144000)
    expect(june10.dailyTarget).toBe(10000)
    expect(june10.heatLevel).toBe("quota_met")
    expect(june10.completedDeliveries).toBe(1)
    expect(june12.approvedRevenue).toBe(60000)
    expect(june12.heatLevel).toBe("quota_met")
    expect(june14.inquiryCount).toBe(1)
    expect(june14.approvedRevenue).toBe(0)
    expect(june14.heatLevel).toBe("inquiries")
    expect(calendar.summary.activeSellingDays).toBe(2)
    expect(calendar.summary.quotaMetDays).toBe(2)
    expect(calendar.summary.bestDay.date).toBe("2026-06-10")

    // 4. Single-day activity detail
    const dayActivity = service.getRepDayActivity(rep1.id, { date: "2026-06-10" }, adminCtx)
    expect(dayActivity.orders.some((o: any) => o.SoID === so1Id)).toBe(true)
    expect(dayActivity.deliveries.length).toBe(1)
    expect(dayActivity.deliveries[0].GatePassNo).toBe("GP-1001")

    const inqDayActivity = service.getRepDayActivity(rep1.id, { date: "2026-06-14" }, adminCtx)
    expect(inqDayActivity.inquiries.some((i: any) => i.InquiryID === inq2Id)).toBe(true)

    // 5. Drill-downs
    const drilldown = service.getRepDrilldown(
      rep1.id,
      { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all" },
      adminCtx
    )
    expect(drilldown.topCustomers.length).toBe(1)
    expect(drilldown.topCustomers[0].CustomerName).toBe("Apex Fleet Services")
    expect(drilldown.topCustomers[0].revenue).toBe(204000)
    expect(drilldown.recentOrders.map((o: any) => o.SoID)).toEqual([so2Id, so1Id])
    expect(drilldown.recentInquiries.map((i: any) => i.InquiryID)).toEqual([inq2Id, inq1Id])
    expect(drilldown.policyDeviations.length).toBe(1)
    expect(drilldown.policyDeviations[0].ViolationTypeCode).toBe("OVMX")
  })

  it("maintains identical analytics parity on native better-sqlite3 (Electron desktop engine)", async () => {
    const Database = require("better-sqlite3")
    const nativeDb = new Database(":memory:")
    try {
      const backend = await bootBackend({ native: nativeDb })
      const { adminCtx, rep1 } = await seedAnalyticsScenario(backend)
      const service = loadPerformanceService()

      const leaderboard = service.getLeaderboard(
        { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all" },
        adminCtx
      )
      expect(leaderboard.summary.teamRevenue).toBe(204000)
      expect(leaderboard.summary.teamPipeline).toBe(90000)

      const scorecard = service.getRepScorecard(
        rep1.id,
        { fromDate: "2026-06-01", toDate: "2026-06-30", category: "all", interval: "day" },
        adminCtx
      )
      expect(scorecard.kpis.approvedRevenue).toBe(204000)
      expect(scorecard.kpis.previousRevenue).toBe(100000)
      expect(scorecard.kpis.revenueGrowthPct).toBe(104)
      expect(scorecard.kpis.pendingInquiryAmount).toBe(90000)
      expect(scorecard.kpis.settledCollections).toBe(160000)
      expect(scorecard.kpis.outstandingReceivables).toBe(44000)

      const calendar = service.getRepCalendar(
        rep1.id,
        { year: 2026, month: 6, category: "all" },
        adminCtx
      )
      expect(calendar.days).toHaveLength(30)
      expect(calendar.summary.activeSellingDays).toBe(2)
      expect(calendar.summary.quotaMetDays).toBe(2)
    } finally {
      nativeDb.close()
    }
  })

  it("exposes all 5 IPC channels with strict Admin & Super Admin enforcement and optional filter defaults", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    const { rep1, so1Id } = await seedAnalyticsScenario(backend)

    // Admin invokes all 5 IPC channels (including 0-arg getLeaderboard)
    await backend.login("admin", "1234")
    const defaultBoard = await backend.invoke("salesRepPerformance:getLeaderboard")
    expect(defaultBoard.reps.length).toBeGreaterThanOrEqual(2)

    const juneBoard = await backend.invoke("salesRepPerformance:getLeaderboard", {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
      category: "all",
    })
    expect(juneBoard.summary.teamRevenue).toBe(204000)

    const scorecard = await backend.invoke("salesRepPerformance:getRepScorecard", rep1.id, {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
      interval: "day",
    })
    expect(scorecard.kpis.approvedRevenue).toBe(204000)

    const calendar = await backend.invoke("salesRepPerformance:getRepCalendar", rep1.id, {
      year: 2026,
      month: 6,
    })
    expect(calendar.days).toHaveLength(30)

    const dayActivity = await backend.invoke("salesRepPerformance:getRepDayActivity", rep1.id, {
      date: "2026-06-10",
    })
    expect(dayActivity.orders.some((o: any) => o.SoID === so1Id)).toBe(true)

    const drilldown = await backend.invoke("salesRepPerformance:getRepDrilldown", rep1.id, {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
    })
    expect(drilldown.topCustomers[0].CustomerName).toBe("Apex Fleet Services")

    const exportedCsv = await backend.invoke("salesRepPerformance:exportLeaderboardCsv", {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
      category: "all",
    })
    expect(exportedCsv.filename).toBe("sales-rep-performance-2026-06-01-to-2026-06-30.csv")
    expect(exportedCsv.csvContent).toContain("Approved Revenue (LKR)")
    expect(exportedCsv.csvContent).toContain("204000.00")

    const savedCsv = await backend.invoke("salesRepPerformance:saveLeaderboardCsv", {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
      category: "all",
    })
    expect(savedCsv.success).toBe(true)
    expect(savedCsv.filename).toBe("sales-rep-performance-2026-06-01-to-2026-06-30.csv")

    // Super Admin also allowed via IPC
    await backend.login("superadmin", "1234")
    const superBoard = await backend.invoke("salesRepPerformance:getLeaderboard", {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
    })
    expect(superBoard.summary.teamRevenue).toBe(204000)

    // Manager, Cashier, and SalesRep are strictly rejected over IPC
    await backend.login("mgr_user", "password123")
    await expect(
      backend.invoke("salesRepPerformance:getLeaderboard", { fromDate: "2026-06-01", toDate: "2026-06-30" })
    ).rejects.toThrow(/Admin and Super Admin/i)
    await expect(
      backend.invoke("salesRepPerformance:exportLeaderboardCsv", { fromDate: "2026-06-01", toDate: "2026-06-30" })
    ).rejects.toThrow(/Admin and Super Admin/i)

    await backend.login("cashier_user", "password123")
    await expect(
      backend.invoke("salesRepPerformance:getRepScorecard", rep1.id, { fromDate: "2026-06-01", toDate: "2026-06-30" })
    ).rejects.toThrow(/Admin and Super Admin/i)

    await backend.login("salesrep", "1234")
    await expect(
      backend.invoke("salesRepPerformance:getRepCalendar", rep1.id, { year: 2026, month: 6 })
    ).rejects.toThrow(/Admin and Super Admin/i)
    await expect(
      backend.invoke("salesRepPerformance:getRepDayActivity", rep1.id, { date: "2026-06-10" })
    ).rejects.toThrow(/Admin and Super Admin/i)
    await expect(
      backend.invoke("salesRepPerformance:getRepDrilldown", rep1.id, { fromDate: "2026-06-01", toDate: "2026-06-30" })
    ).rejects.toThrow(/Admin and Super Admin/i)
  })

  it("enforces strict self-isolation for My Performance (getMyScorecard/Calendar/DayActivity/Drilldown) on sql.js and better-sqlite3", async () => {
    const runCheck = async (driver: any) => {
      resetBackendModules()
      const backend = await bootBackend(driver)
      const { rep1, rep2, so1Id } = await seedAnalyticsScenario(backend)
      const service = loadPerformanceService()

      // Unauthenticated -> Unauthorized
      expect(() => service.assertEligibleSalesRepSelf(null)).toThrow(/Authentication required/i)

      // Admin & Super Admin -> directed to team dashboard (Forbidden)
      const adminLogin = await backend.login("admin", "1234")
      expect(() => service.assertEligibleSalesRepSelf(getContextFromUser(adminLogin))).toThrow(
        /Administrators should use the team Sales Rep Performance dashboard/i
      )
      const superLogin = await backend.login("superadmin", "1234")
      expect(() => service.assertEligibleSalesRepSelf(getContextFromUser(superLogin))).toThrow(
        /Administrators should use the team Sales Rep Performance dashboard/i
      )

      // Manager & Cashier -> Forbidden
      const mgrLogin = await backend.login("mgr_user", "password123")
      expect(() => service.getMyScorecard({ fromDate: "2026-06-01", toDate: "2026-06-30" }, getContextFromUser(mgrLogin))).toThrow(
        /do not have permission/i
      )
      const cashierLogin = await backend.login("cashier_user", "password123")
      expect(() => service.getMyCalendar({ year: 2026, month: 6 }, getContextFromUser(cashierLogin))).toThrow(
        /do not have permission/i
      )

      // SalesRep 1 (salesrep) -> sees own full metrics; injected repId is strictly ignored
      const rep1Login = await backend.login("salesrep", "1234")
      const rep1Ctx = getContextFromUser(rep1Login)
      const myScorecard = service.getMyScorecard(
        { repId: rep2.id, fromDate: "2026-06-01", toDate: "2026-06-30", interval: "day" },
        rep1Ctx
      )
      expect(myScorecard.rep.repId).toBe(rep1.id)
      expect(myScorecard.kpis.approvedRevenue).toBe(204000)
      expect(myScorecard.kpis.pendingInquiryAmount).toBe(90000)

      const myCalendar = service.getMyCalendar({ year: 2026, month: 6 }, rep1Ctx)
      expect(myCalendar.repId).toBe(rep1.id)
      expect(myCalendar.summary.activeSellingDays).toBe(2)

      const myDay = service.getMyDayActivity({ date: "2026-06-10" }, rep1Ctx)
      expect(myDay.repId).toBe(rep1.id)
      expect(myDay.orders.some((o: any) => o.SoID === so1Id)).toBe(true)

      const myDrilldown = service.getMyDrilldown(
        { fromDate: "2026-06-01", toDate: "2026-06-30" },
        rep1Ctx
      )
      expect(myDrilldown.repId).toBe(rep1.id)
      expect(myDrilldown.topCustomers[0].CustomerName).toBe("Apex Fleet Services")

      // SalesRep 2 (rep_beta) -> strictly isolated (never sees rep1's Rs. 204,000 even if rep1.id is passed)
      const rep2Login = await backend.login("rep_beta", "password123")
      const rep2Ctx = getContextFromUser(rep2Login)
      const rep2Scorecard = service.getMyScorecard(
        { repId: rep1.id, fromDate: "2026-06-01", toDate: "2026-06-30" },
        rep2Ctx
      )
      expect(rep2Scorecard.rep.repId).toBe(rep2.id)
      expect(rep2Scorecard.kpis.approvedRevenue).toBe(0)
      expect(rep2Scorecard.kpis.approvedOrders).toBe(0)
      expect(rep2Scorecard.kpis.pendingInquiryAmount).toBe(0)
    }

    // 1. sql.js (Web Worker engine)
    await runCheck(await createSqlJsDriver())

    // 2. native better-sqlite3 (Electron desktop engine)
    const Database = require("better-sqlite3")
    const nativeDb = new Database(":memory:")
    try {
      await runCheck({ native: nativeDb })
    } finally {
      nativeDb.close()
    }
  })

  it("exposes all 4 My Performance IPC channels with strict SalesRep self-isolation", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    const { rep1, rep2, so1Id } = await seedAnalyticsScenario(backend)

    // SalesRep 1 invokes all 4 channels (including 0-arg getMyScorecard and filtered calls)
    await backend.login("salesrep", "1234")
    const defaultSc = await backend.invoke("salesRepPerformance:getMyScorecard")
    expect(defaultSc.rep.repId).toBe(rep1.id)

    const juneSc = await backend.invoke("salesRepPerformance:getMyScorecard", {
      repId: rep2.id,
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
      interval: "day",
    })
    expect(juneSc.rep.repId).toBe(rep1.id)
    expect(juneSc.kpis.approvedRevenue).toBe(204000)

    const juneCal = await backend.invoke("salesRepPerformance:getMyCalendar", {
      year: 2026,
      month: 6,
    })
    expect(juneCal.repId).toBe(rep1.id)
    expect(juneCal.summary.activeSellingDays).toBe(2)

    const dayAct = await backend.invoke("salesRepPerformance:getMyDayActivity", {
      date: "2026-06-10",
    })
    expect(dayAct.orders.some((o: any) => o.SoID === so1Id)).toBe(true)

    const drill = await backend.invoke("salesRepPerformance:getMyDrilldown", {
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
    })
    expect(drill.topCustomers[0].CustomerName).toBe("Apex Fleet Services")

    // SalesRep 2 is strictly isolated
    await backend.login("rep_beta", "password123")
    const rep2Sc = await backend.invoke("salesRepPerformance:getMyScorecard", {
      repId: rep1.id,
      fromDate: "2026-06-01",
      toDate: "2026-06-30",
    })
    expect(rep2Sc.rep.repId).toBe(rep2.id)
    expect(rep2Sc.kpis.approvedRevenue).toBe(0)

    // Admin, Manager, and Cashier are rejected over IPC
    await backend.login("admin", "1234")
    await expect(backend.invoke("salesRepPerformance:getMyScorecard")).rejects.toThrow(
      /team Sales Rep Performance dashboard/i
    )

    await backend.login("mgr_user", "password123")
    await expect(backend.invoke("salesRepPerformance:getMyScorecard")).rejects.toThrow(
      /do not have permission/i
    )

    await backend.login("cashier_user", "password123")
    await expect(backend.invoke("salesRepPerformance:getMyCalendar")).rejects.toThrow(
      /do not have permission/i
    )
  })
})
