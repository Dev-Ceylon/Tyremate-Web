import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("Customer Credit Profiles & Automatic Invoice Due Dates", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("creates, updates, and validates customer credit terms including CreditHoldReason cleanup", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    // Negative credit limit rejected
    await expect(
      backend.invoke("customers:create", {
        Name: "Invalid Limit Dealer",
        CreditLimit: -5000,
      }),
    ).rejects.toThrow(/Credit limit must be a non-negative number/)

    // Out-of-range credit period rejected
    await expect(
      backend.invoke("customers:create", {
        Name: "Invalid Days Dealer",
        CreditPeriodDays: 400,
      }),
    ).rejects.toThrow(/Credit period \(days\) must be a whole number between 0 and 365/)

    // Create with valid credit terms + credit hold
    const created = await backend.invoke("customers:create", {
      Name: "Kandy Tyre House",
      CreditLimit: 1000000,
      CreditPeriodDays: 30,
      CreditHold: 1,
      CreditHoldReason: "Pending cheque clearance",
    })
    expect(created.CreditLimit).toBe(1000000)
    expect(created.CreditPeriodDays).toBe(30)
    expect(created.CreditHold).toBe(1)
    expect(created.CreditHoldReason).toBe("Pending cheque clearance")

    // Releasing credit hold automatically clears CreditHoldReason
    const updated = await backend.invoke("customers:update", created.CustomerID, {
      CustomerCode: created.CustomerCode,
      Name: created.Name,
      CreditLimit: 1500000,
      CreditPeriodDays: 45,
      CreditHold: 0,
      CreditHoldReason: "Should be cleared",
    })
    expect(updated.CreditLimit).toBe(1500000)
    expect(updated.CreditPeriodDays).toBe(45)
    expect(updated.CreditHold).toBe(0)
    expect(updated.CreditHoldReason).toBeNull()
  })

  it("auto-computes Invoice.DueDate from customer CreditPeriodDays and surfaces live Outstanding & Overdue balances", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    // 1. Customer with 30-day credit terms
    const creditDealer = await backend.invoke("customers:create", {
      Name: "Hill Country Tyres",
      CreditLimit: 500000,
      CreditPeriodDays: 30,
    })

    // Direct invoice dated 2026-01-10 -> DueDate must auto-compute to 2026-02-09 (overdue relative to today)
    const overdueInv = await backend.invoke("invoice:createDirect", {
      CustomerID: creditDealer.CustomerID,
      CustomerName: creditDealer.Name,
      InvoiceDate: "2026-01-10",
      Lines: [{ LineType: "other", Description: "Tyre Batch", Qty: 2, UnitPrice: 50000, Discount: 0 }],
      AmountPaid: 20000,
    })
    expect(overdueInv.DueDate).toBe("2026-02-09")
    expect(overdueInv.BalanceDue).toBe(80000)
    expect(overdueInv.IsOverdue).toBe(1)

    // Explicit DueDate is always respected
    const explicitInv = await backend.invoke("invoice:createDirect", {
      CustomerID: creditDealer.CustomerID,
      CustomerName: creditDealer.Name,
      InvoiceDate: "2026-12-01",
      DueDate: "2027-01-15",
      Lines: [{ LineType: "other", Description: "Battery Pack", Qty: 1, UnitPrice: 30000, Discount: 0 }],
      AmountPaid: 0,
    })
    expect(explicitInv.DueDate).toBe("2027-01-15")
    expect(explicitInv.IsOverdue).toBe(0)

    // 2. Customer with CreditLimit set and 0 credit days -> DueDate defaults to InvoiceDate
    const zeroDayDealer = await backend.invoke("customers:create", {
      Name: "Same Day Credit Dealer",
      CreditLimit: 100000,
      CreditPeriodDays: 0,
    })
    const sameDayInv = await backend.invoke("invoice:createDirect", {
      CustomerID: zeroDayDealer.CustomerID,
      CustomerName: zeroDayDealer.Name,
      InvoiceDate: "2026-12-01",
      Lines: [{ LineType: "other", Description: "Tube", Qty: 1, UnitPrice: 5000, Discount: 0 }],
      AmountPaid: 0,
    })
    expect(sameDayInv.DueDate).toBe("2026-12-01")

    // 3. Legacy / non-credit customer -> DueDate stays null
    const cashCustomer = await backend.invoke("customers:create", {
      Name: "Cash Customer",
    })
    const cashInv = await backend.invoke("invoice:createDirect", {
      CustomerID: cashCustomer.CustomerID,
      CustomerName: cashCustomer.Name,
      InvoiceDate: "2026-12-01",
      Lines: [{ LineType: "other", Description: "Service", Qty: 1, UnitPrice: 3000, Discount: 0 }],
      AmountPaid: 3000,
    })
    expect(cashInv.DueDate).toBeNull()

    // 4. Verify customers:getAll surfaces live OutstandingBalance & OverdueBalance
    const allCustomers = await backend.invoke("customers:getAll")
    const listedDealer = allCustomers.find((c: any) => c.CustomerID === creditDealer.CustomerID)
    expect(listedDealer.CreditLimit).toBe(500000)
    expect(listedDealer.CreditPeriodDays).toBe(30)
    expect(listedDealer.OutstandingBalance).toBe(110000) // 80,000 + 30,000
    expect(listedDealer.OverdueBalance).toBe(80000) // only 2026-02-09 invoice is overdue
  })
})
