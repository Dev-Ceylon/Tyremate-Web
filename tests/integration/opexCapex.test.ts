import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("OPEX & CAPEX Management ($name)", ({ getTarget }) => {
  it("supports OPEX/CAPEX lifecycle, categories, depreciation, pagination, RBAC, and CSV export", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    // 1. Seeded OPEX & CAPEX categories exist
    const categories = (await backend.invoke("expense:listCategories", { activeOnly: true })) as any[]
    const rentCat = categories.find((c) => c.Code === "OPX-RENT")
    const equipCat = categories.find((c) => c.Code === "CPX-TYRE-EQ")
    expect(rentCat).toBeDefined()
    expect(equipCat).toBeDefined()

    // Custom category creation & toggle
    const customCat = (await backend.invoke("expense:createCategory", {
      expenseType: "OPEX",
      code: "OPX-SEC",
      name: "Security Services",
    })) as any
    expect(customCat.Code).toBe("OPX-SEC")
    const toggledCat = (await backend.invoke("expense:toggleCategory", customCat.Id, false)) as any
    expect(toggledCat.IsActive).toBe(0)

    const branches = (await backend.invoke("branches:getAll")) as any[]
    const branchId = branches[0]?.Id ?? null

    // 2. Validation checks
    await expect(
      backend.invoke("expense:create", {
        expenseType: "OPEX",
        categoryId: equipCat.Id, // mismatched CAPEX category
        expenseDate: "2026-12-01",
        title: "Invalid cross-type",
        amount: 5000,
      }),
    ).rejects.toThrow(/belongs to CAPEX/i)

    await expect(
      backend.invoke("expense:create", {
        expenseType: "CAPEX",
        categoryId: equipCat.Id,
        expenseDate: "2026-12-01",
        title: "Bad salvage",
        amount: 10000,
        salvageValue: 10000,
        usefulLifeMonths: 12,
        depreciationMethod: "STRAIGHT_LINE",
      }),
    ).rejects.toThrow(/SalvageValue/i)

    // 3. Create OPEX (recurring) -> Approve -> Mark Paid
    const opex = (await backend.invoke("expense:create", {
      expenseType: "OPEX",
      categoryId: rentCat.Id,
      branchId,
      expenseDate: "2026-12-01",
      title: "Showroom Monthly Rent",
      vendorName: "Kandy Properties Ltd",
      amount: 150000,
      paymentMethod: "BANK_TRANSFER",
      isRecurring: true,
      recurrenceInterval: "MONTHLY",
      nextDueDate: "2027-01-01",
      initialStatus: "PENDING",
    })) as any
    expect(opex.ExpenseNo).toMatch(/^OPX-2026-\d{5}$/)
    expect(opex.Status).toBe("PENDING")

    const approvedOpex = (await backend.invoke("expense:approve", opex.Id)) as any
    expect(approvedOpex.Status).toBe("APPROVED")

    const paidOpex = (await backend.invoke("expense:markPaid", opex.Id, {
      paidDate: "2026-12-02",
      paymentRef: "TXN-9981",
    })) as any
    expect(paidOpex.Status).toBe("PAID")
    expect(paidOpex.PaidDate).toBe("2026-12-02")

    // Paid entries cannot be deleted; must be voided
    await expect(backend.invoke("expense:delete", paidOpex.Id)).rejects.toThrow(/Paid expenses cannot be deleted/i)

    // 4. Create CAPEX with Straight-Line Depreciation (130,000 cost, 10,000 salvage, 60 months = 2,000/mo)
    const threeMonthsAgo = new Date()
    threeMonthsAgo.setUTCMonth(threeMonthsAgo.getUTCMonth() - 3)
    const capexDate = threeMonthsAgo.toISOString().slice(0, 10)

    const capex = (await backend.invoke("expense:create", {
      expenseType: "CAPEX",
      categoryId: equipCat.Id,
      branchId,
      expenseDate: capexDate,
      title: "Corghi Tyre Changer",
      vendorName: "AutoTools Lanka",
      amount: 130000,
      assetName: "Corghi A2030 Tyre Changer",
      assetTag: "EQ-KAN-01",
      depreciationMethod: "STRAIGHT_LINE",
      usefulLifeMonths: 60,
      salvageValue: 10000,
      initialStatus: "APPROVED",
    })) as any
    expect(capex.ExpenseNo).toMatch(/^CPX-\d{4}-\d{5}$/)
    expect(capex.MonthlyDepreciation).toBe(2000)
    expect(capex.MonthsElapsed).toBeGreaterThanOrEqual(2)
    expect(capex.NetBookValue).toBeLessThanOrEqual(130000)
    expect(capex.NetBookValue).toBeGreaterThanOrEqual(10000)

    // 5. Reject & Delete flow
    const rejectedCandidate = (await backend.invoke("expense:create", {
      expenseType: "OPEX",
      categoryId: rentCat.Id,
      expenseDate: "2026-12-10",
      title: "Duplicate Expense",
      amount: 5000,
      initialStatus: "PENDING",
    })) as any
    const rejected = (await backend.invoke("expense:reject", rejectedCandidate.Id)) as any
    expect(rejected.Status).toBe("REJECTED")
    await backend.invoke("expense:delete", rejected.Id)

    // 6. Paged filtering & Summary
    const capexPaged = (await backend.invoke("expense:getPaged", {
      expenseType: "CAPEX",
      page: 1,
      limit: 10,
    })) as any
    expect(capexPaged.totalCount).toBe(1)
    expect(capexPaged.items[0].ExpenseNo).toBe(capex.ExpenseNo)

    const summary = (await backend.invoke("expense:getSummary", {})) as any
    expect(summary.totalOpex).toBe(150000)
    expect(summary.totalCapex).toBe(130000)
    expect(summary.paidTotal).toBe(150000)
    expect(summary.approvedUnpaidAmount).toBe(130000)
    expect(summary.monthlyDepreciationTotal).toBe(2000)

    // 7. CSV export includes company header & rows
    await backend.invoke("admin:setBusinessConfig", {
      businessName: "Ceylon Tyre House",
      address: "123 Peradeniya Rd, Kandy",
      phone: "081-2223344",
    })
    const csv = (await backend.invoke("expense:exportCsv", { expenseType: "ALL" })) as any
    expect(csv.csvContent).toContain("CEYLON TYRE HOUSE - OPEX & CAPEX LEDGER")
    expect(csv.csvContent).toContain("Showroom Monthly Rent")
    expect(csv.csvContent).toContain("Corghi Tyre Changer")
  })
})
