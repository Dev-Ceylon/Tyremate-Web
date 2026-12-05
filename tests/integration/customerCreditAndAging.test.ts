import { beforeEach, describe, expect, it } from "vitest"
import { createRequire } from "node:module"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"
import { buildCustomerStatementPrintData } from "../../src/features/master-data/customers/services/customerStatementPrintService"

const nodeRequire = createRequire(import.meta.url)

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

async function seedInventoryFixture(backend: any) {
  const branch = await backend.invoke("branches:create", {
    BranchCode: "BR-CR-01",
    BranchName: "Credit Test Branch",
  })
  const locationTypes = await backend.invoke("storageLocationTypes:getAll")
  const defaultType =
    locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]

  const tyreLoc = await backend.invoke("storageLocations:create", {
    LocationCode: "LOC-CR-T1",
    LocationName: "Tyre Rack 1",
    BranchId: branch.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 100,
  })
  const batteryLoc = await backend.invoke("batteryLocations:create", {
    LocationCode: "LOC-CR-B1",
    LocationName: "Battery Rack 1",
    BranchId: branch.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 100,
  })
  const supplier = await backend.invoke("suppliers:create", {
    SupplierCode: "SUP-CR-01",
    Name: "Credit Test Supplier",
    Address: "1 Main St",
    City: "Colombo",
  })
  const tyre = await backend.invoke("tyres:create", {
    Brand: "Michelin",
    Size: "205/55R16",
    Pattern: "Primacy",
    PurchasedPrice: 20000,
    ActualSellingPrice: 30000,
    MRP_WithVAT: 30000,
    DiscountOffered: 10,
  })
  await backend.invoke("tyreSuppliers:create", {
    tyreId: tyre.Id,
    supplierId: supplier.SupplierID,
    price: 20000,
  })
  await backend.invoke("storageManagers:create", {
    TyreId: tyre.Id,
    LocationID: tyreLoc.Id,
    Qty: 20,
    DOT: "2426",
  })

  const battery = await backend.invoke("batteries:create", {
    Brand: "Amaron",
    Model: "Pro 65Ah",
    Series: "Pro",
    Voltage: "12V",
    Capacity: "65Ah",
    Technology: "MF",
    Application: "Automotive",
    WarrantyMonths: 24,
    PurchasedPrice: 18000,
    ActualSellingPrice: 25000,
    MRP_WithVAT: 25000,
    DiscountOffered: 10,
  })
  await backend.invoke("batterySuppliers:create", {
    BatteryId: battery.Id,
    SupplierID: supplier.SupplierID,
    Price: 18000,
  })
  await backend.invoke("batteryStorageManagers:create", {
    BatteryId: battery.Id,
    LocationID: batteryLoc.Id,
    Qty: 20,
    BatchCode: "AMR-CR-1",
    MfgDate: "2026-01-01",
    ExpiryDate: "2028-01-01",
  })

  return { tyre, battery }
}

describe("Phase 3 — Real-Time Credit Evaluation Engine & SO / Gate Pass Enforcement", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("enforces Credit Hold on unpaid SOs, permits 100% upfront cash, enforces override RBAC, and logs crdh violation", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyre } = await seedInventoryFixture(backend)

    const heldDealer = await backend.invoke("customers:create", {
      Name: "Held Fleet Dealer",
      CreditLimit: 500000,
      CreditPeriodDays: 30,
      CreditHold: 1,
      CreditHoldReason: "Bounced cheque #992",
    })

    // Evaluate order reports BLOCKED with crdh breach
    const evalBlocked = await backend.invoke("customerCredit:evaluateOrder", {
      customerId: heldDealer.CustomerID,
      orderTotal: 60000,
      upfrontPayment: 0,
    })
    expect(evalBlocked.status).toBe("BLOCKED")
    expect(evalBlocked.breaches.some((b: any) => b.code === "crdh")).toBe(true)

    // 1. Unpaid SO is blocked
    await expect(
      backend.invoke("so:createWithAutoPO", {
        Date: "2026-12-05",
        Category: "tyre",
        CustomerID: heldDealer.CustomerID,
        Lines: [
          {
            TyreID: tyre.Id,
            Price: 30000,
            Discount: 0,
            Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
            NeedToOrderQty: 0,
            TakeNowQty: 0,
          },
        ],
      }),
    ).rejects.toThrow(/Credit Hold/)

    // 2. 100% upfront cash order passes even while on Credit Hold
    const cashSO = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: heldDealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
      Payment: {
        CashPayment: { PaymentTypeCode: "csh", AmountReceived: 30000, BalanceToReturn: 0 },
        ChequePayment: null,
        BankTransferPayment: null,
      },
    })
    expect(cashSO.so.SoID).toBeGreaterThan(0)

    // 3. Create a Cashier user (no violations.approve) and test override rejection
    const roles = await backend.invoke("admin:listRoles")
    const cashierRole = roles.find((r: any) => String(r.roleName).toLowerCase() === "cashier")
    expect(cashierRole).toBeDefined()
    await backend.invoke("admin:createUser", {
      username: "cashier_cr",
      displayName: "Credit Test Cashier",
      password: "Password123!",
      roleIds: [cashierRole.roleId],
    })

    await backend.login("cashier_cr", "Password123!")
    await expect(
      backend.invoke("so:createWithAutoPO", {
        Date: "2026-12-05",
        Category: "tyre",
        CustomerID: heldDealer.CustomerID,
        Lines: [
          {
            TyreID: tyre.Id,
            Price: 30000,
            Discount: 0,
            Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
            NeedToOrderQty: 0,
            TakeNowQty: 0,
          },
        ],
        CreditOverride: { approved: true, reason: "Cashier trying to bypass" },
      }),
    ).rejects.toThrow(/do not have permission to override customer credit controls/i)

    // 4. Switch back to Admin: empty override reason rejected
    await backend.login("admin", "1234")
    await expect(
      backend.invoke("so:createWithAutoPO", {
        Date: "2026-12-05",
        Category: "tyre",
        CustomerID: heldDealer.CustomerID,
        Lines: [
          {
            TyreID: tyre.Id,
            Price: 30000,
            Discount: 0,
            Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
            NeedToOrderQty: 0,
            TakeNowQty: 0,
          },
        ],
        CreditOverride: { approved: true, reason: " " },
      }),
    ).rejects.toThrow(/override reason/i)

    // 5. Admin override with valid reason succeeds and logs crdh SOPolicyViolation
    const overriddenSO = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: heldDealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
      CreditOverride: { approved: true, reason: "Director approved emergency tyre replacement" },
    })
    expect(overriddenSO.so.SoID).toBeGreaterThan(0)

    const violations = await backend.invoke("violations:getBySoId", overriddenSO.so.SoID)
    expect(violations).toHaveLength(1)
    expect(violations[0].ViolationTypeCode).toBe("crdh")
    expect(violations[0].CustomerID).toBe(heldDealer.CustomerID)
    expect(violations[0].TyreID).toBeNull()
    expect(violations[0].IsApproved).toBe(true)
    expect(violations[0].ApproveNote).toBe("Director approved emergency tyre replacement")
  })

  it("blocks credit SOs when customer has overdue invoices (ovdu) and allows full upfront cash or Manager override", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyre } = await seedInventoryFixture(backend)

    const dealer = await backend.invoke("customers:create", {
      Name: "Overdue Dealer Ltd",
      CreditLimit: 1000000,
      CreditPeriodDays: 30,
    })

    // Create an overdue invoice (DueDate = 2026-02-09)
    await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-01-10",
      Lines: [{ LineType: "other", Description: "Old Tyre Order", Qty: 1, UnitPrice: 80000, Discount: 0 }],
      AmountPaid: 0,
    })

    const evalRes = await backend.invoke("customerCredit:evaluateOrder", {
      customerId: dealer.CustomerID,
      orderTotal: 30000,
      upfrontPayment: 0,
    })
    expect(evalRes.status).toBe("BLOCKED")
    expect(evalRes.breaches.some((b: any) => b.code === "ovdu")).toBe(true)
    expect(evalRes.summary.overdueBalance).toBe(80000)
    expect(evalRes.summary.overdueInvoiceCount).toBe(1)

    // Unpaid SO blocked
    await expect(
      backend.invoke("so:createWithAutoPO", {
        Date: "2026-12-05",
        Category: "tyre",
        CustomerID: dealer.CustomerID,
        Lines: [
          {
            TyreID: tyre.Id,
            Price: 30000,
            Discount: 0,
            Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
            NeedToOrderQty: 0,
            TakeNowQty: 0,
          },
        ],
      }),
    ).rejects.toThrow(/overdue/)

    // UpfrontPaymentAmount covering full order total (take-now counter cash workflow) passes
    const counterCashSO = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
          NeedToOrderQty: 0,
          TakeNowQty: 1,
        },
      ],
      UpfrontPaymentAmount: 30000,
    })
    expect(counterCashSO.so.SoID).toBeGreaterThan(0)

    // Admin override succeeds & logs ovdu violation
    const overriddenSO = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
      CreditOverride: { approved: true, reason: "Payment promised Friday" },
    })
    const violations = await backend.invoke("violations:getBySoId", overriddenSO.so.SoID)
    expect(violations).toHaveLength(1)
    expect(violations[0].ViolationTypeCode).toBe("ovdu")
    expect(violations[0].IsApproved).toBe(true)
  })

  it("tracks open uninvoiced SO exposure across Tyre & Battery SOs, offsets store credit, and enforces CreditLimit (crdl)", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyre, battery } = await seedInventoryFixture(backend)

    const dealer = await backend.invoke("customers:create", {
      Name: "Capped Limit Dealer",
      CreditLimit: 200000,
      CreditPeriodDays: 30,
    })

    // 1. Open uninvoiced Tyre SO for 4 x 30,000 = 120,000 -> passes (120k <= 200k)
    const so1 = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 4 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
    })
    expect(so1.so.SoID).toBeGreaterThan(0)

    const snap1 = await backend.invoke("customerCredit:getSnapshot", dealer.CustomerID)
    expect(snap1.UninvoicedSOExposure).toBe(120000)
    expect(snap1.NetExposure).toBe(120000)
    expect(snap1.AvailableCredit).toBe(80000)

    // 2. Battery SO for 4 x 25,000 = 100,000 -> projected 220,000 > 200,000 -> BLOCKED (crdl)
    await expect(
      backend.invoke("so:createWithAutoPO", {
        Date: "2026-12-05",
        Category: "battery",
        CustomerID: dealer.CustomerID,
        Lines: [
          {
            BatteryID: battery.Id,
            Price: 25000,
            Discount: 0,
            Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 4 }],
            NeedToOrderQty: 0,
            TakeNowQty: 0,
          },
        ],
      }),
    ).rejects.toThrow(/Credit limit exceeded/)

    // 3. Grant 50,000 store credit -> NetExposure drops to 70,000 -> 100,000 Battery SO now fits (170k <= 200k)
    backend.db
      .prepare(
        `INSERT INTO CustomerCreditM (CustomerID, TotalIssued, TotalUsed, AvailableAmount)
         VALUES (?, 50000, 0, 50000)`,
      )
      .run(dealer.CustomerID)

    const snap2 = await backend.invoke("customerCredit:getSnapshot", dealer.CustomerID)
    expect(snap2.AvailableStoreCredit).toBe(50000)
    expect(snap2.NetExposure).toBe(70000)
    expect(snap2.AvailableCredit).toBe(130000)

    const so2 = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "battery",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          BatteryID: battery.Id,
          Price: 25000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 4 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
    })
    expect(so2.so.SoID).toBeGreaterThan(0)

    // 4. Third SO for 60,000 (projected 230k > 200k) passes only with Manager/Admin override and logs crdl
    const so3 = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 0,
          TakeNowQty: 0,
        },
      ],
      CreditOverride: { approved: true, reason: "Seasonal peak temporary limit bump" },
    })
    const violations = await backend.invoke("violations:getBySoId", so3.so.SoID)
    expect(violations).toHaveLength(1)
    expect(violations[0].ViolationTypeCode).toBe("crdl")
    expect(violations[0].IsApproved).toBe(true)
  })

  it("blocks Gate Pass payment override when customer is placed on Credit Hold unless explicitly overridden by approver", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyre } = await seedInventoryFixture(backend)

    const dealer = await backend.invoke("customers:create", {
      Name: "Dispatch Hold Dealer",
      CreditLimit: 500000,
      CreditPeriodDays: 30,
      CreditHold: 0,
    })

    // Create SO with TakeNowQty = 2 (no payment -> delivery has unpaid shortfall, gate pass withheld)
    const created = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-05",
      Category: "tyre",
      CustomerID: dealer.CustomerID,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 30000,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 0,
          TakeNowQty: 2,
        },
      ],
    })
    expect(created.delivery?.ID).toBeGreaterThan(0)

    // Place dealer on Credit Hold before gate pass is issued
    await backend.invoke("customers:update", dealer.CustomerID, {
      CustomerCode: dealer.CustomerCode,
      Name: dealer.Name,
      CreditLimit: 500000,
      CreditPeriodDays: 30,
      CreditHold: 1,
      CreditHoldReason: "Account frozen pending audit",
    })

    // Gate pass payment override without creditOverride must be blocked
    await expect(
      backend.invoke("so:issueDeliveryGatePass", created.so.SoID, created.delivery.ID, {
        overridePaymentIncomplete: true,
      }),
    ).rejects.toThrow(/Credit Hold/)

    // With Manager/Admin creditOverride + reason, gate pass issues and logs crdh violation
    const issued = await backend.invoke(
      "so:issueDeliveryGatePass",
      created.so.SoID,
      created.delivery.ID,
      {
        overridePaymentIncomplete: true,
        creditOverride: { approved: true, reason: "MD authorized dispatch release" },
      },
    )
    expect(issued.GatePass?.Issued).toBe(true)

    const violations = await backend.invoke("violations:getBySoId", created.so.SoID)
    expect(violations).toHaveLength(1)
    expect(violations[0].ViolationTypeCode).toBe("crdh")
    expect(violations[0].IsApproved).toBe(true)
    expect(violations[0].ApproveNote).toBe("MD authorized dispatch release")
  })
})

describe("Phase 4 — AR Aging Report (Current / 1-30 / 31-60 / 61-90 / 90+ Days)", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("classifies invoices accurately across all 5 aging bucket boundaries, excludes paid/cancelled/future invoices, and reconciles walk-ins & store credit", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const asOfDate = "2026-12-05"

    const dealerA = await backend.invoke("customers:create", {
      Name: "Colombo Fleet Holdings",
      Phone: "0771112222",
      CreditLimit: 300000,
      CreditPeriodDays: 30,
      CreditHold: 1,
      CreditHoldReason: "90+ days delinquent",
    })
    const dealerB = await backend.invoke("customers:create", {
      Name: "Galle Auto Centre",
      Phone: "0773334444",
      CreditLimit: 500000,
      CreditPeriodDays: 30,
    })

    const makeInv = (
      customer: any | null,
      invoiceDate: string,
      dueDate: string | null,
      total: number,
      amountPaid = 0,
      customerName = "Walk-in Fleet",
    ) =>
      backend.invoke("invoice:createDirect", {
        CustomerID: customer ? customer.CustomerID : null,
        CustomerName: customer ? customer.Name : customerName,
        InvoiceDate: invoiceDate,
        DueDate: dueDate,
        Lines: [{ LineType: "other", Description: "Tyres", Qty: 1, UnitPrice: total, Discount: 0 }],
        AmountPaid: amountPaid,
      })

    // Dealer A: spans every bucket boundary relative to 2026-12-05
    // Current: 0d overdue (DueDate = 2026-12-05) -> 10,000
    await makeInv(dealerA, "2026-11-05", "2026-12-05", 10000, 0)
    // 1-30d: 1d overdue (2026-12-04) -> 20,000 AND 30d overdue (2026-11-05) -> 25,000 (partial 5k paid -> 20,000)
    await makeInv(dealerA, "2026-11-04", "2026-12-04", 20000, 0)
    await makeInv(dealerA, "2026-10-06", "2026-11-05", 25000, 5000)
    // 31-60d: 31d overdue (2026-11-04) -> 30,000 AND 60d overdue (2026-10-06) -> 35,000
    await makeInv(dealerA, "2026-10-05", "2026-11-04", 30000, 0)
    await makeInv(dealerA, "2026-09-06", "2026-10-06", 35000, 0)
    // 61-90d: 61d overdue (2026-10-05) -> 40,000 AND 90d overdue (2026-09-06) -> 45,000
    await makeInv(dealerA, "2026-09-05", "2026-10-05", 40000, 0)
    await makeInv(dealerA, "2026-08-07", "2026-09-06", 45000, 0)
    // 90+d: 91d overdue (2026-09-05) -> 150,000
    await makeInv(dealerA, "2026-08-06", "2026-09-05", 150000, 0)

    // Excluded invoices for Dealer A:
    // 1) Fully paid invoice
    await makeInv(dealerA, "2026-09-01", "2026-10-01", 99000, 99000)
    // 2) Cancelled invoice
    const toCancel = await makeInv(dealerA, "2026-09-01", "2026-10-01", 77000, 0)
    await backend.invoke("invoice:cancel", toCancel.InvoiceID, { VoidReason: "Duplicate billing" })
    // 3) Future-dated invoice after asOfDate
    await makeInv(dealerA, "2026-12-10", "2027-01-09", 88000, 0)

    // Grant 20,000 store credit to Dealer A
    backend.db
      .prepare(
        `INSERT INTO CustomerCreditM (CustomerID, TotalIssued, TotalUsed, AvailableAmount)
         VALUES (?, 20000, 0, 20000)`,
      )
      .run(dealerA.CustomerID)

    // Dealer B: only Current (not yet due, DueDate = 2026-12-25) -> 50,000
    await makeInv(dealerB, "2026-11-25", "2026-12-25", 50000, 0)

    // Walk-in unpaid invoice (DueDate NULL -> falls back to InvoiceDate 2026-11-20 -> 15d overdue -> 1-30d) -> 12,000
    await makeInv(null, "2026-11-20", null, 12000, 0, "Express Walkin")

    const report = await backend.invoke("reports:getArAging", { asOfDate })

    // Dealer A totals:
    // Current: 10,000 | 1-30: 40,000 | 31-60: 65,000 | 61-90: 85,000 | 90+: 150,000
    // Overdue: 340,000 | Receivable: 350,000 | StoreCredit: 20,000 | Net: 330,000 (> 300,000 limit => IsOverLimit: true)
    const rowA = report.customers.find((c: any) => c.CustomerID === dealerA.CustomerID)
    expect(rowA).toBeDefined()
    expect(rowA.Current).toBe(10000)
    expect(rowA.Days1To30).toBe(40000)
    expect(rowA.Days31To60).toBe(65000)
    expect(rowA.Days61To90).toBe(85000)
    expect(rowA.Days90Plus).toBe(150000)
    expect(rowA.TotalOverdue).toBe(340000)
    expect(rowA.TotalReceivable).toBe(350000)
    expect(rowA.AvailableStoreCredit).toBe(20000)
    expect(rowA.NetBalance).toBe(330000)
    expect(rowA.IsOverLimit).toBe(true)
    expect(rowA.MaxDaysPastDue).toBe(91)
    expect(rowA.InvoiceCount).toBe(8)

    // Dealer B totals: Current 50,000, Overdue 0
    const rowB = report.customers.find((c: any) => c.CustomerID === dealerB.CustomerID)
    expect(rowB.Current).toBe(50000)
    expect(rowB.TotalOverdue).toBe(0)
    expect(rowB.TotalReceivable).toBe(50000)

    // Walk-in row reconciled cleanly
    const rowWalkin = report.customers.find((c: any) => c.IsWalkin)
    expect(rowWalkin).toBeDefined()
    expect(rowWalkin.Days1To30).toBe(12000)
    expect(rowWalkin.TotalReceivable).toBe(12000)

    // Grand summary math: bucket sum === totalReceivable (412,000)
    const s = report.summary
    expect(s.buckets.current.amount).toBe(60000)
    expect(s.buckets.days1To30.amount).toBe(52000)
    expect(s.buckets.days31To60.amount).toBe(65000)
    expect(s.buckets.days61To90.amount).toBe(85000)
    expect(s.buckets.days90Plus.amount).toBe(150000)
    expect(
      s.buckets.current.amount +
        s.buckets.days1To30.amount +
        s.buckets.days31To60.amount +
        s.buckets.days61To90.amount +
        s.buckets.days90Plus.amount,
    ).toBe(s.totalReceivable)
    expect(s.totalReceivable).toBe(412000)
    expect(s.totalOverdue).toBe(352000)
    expect(s.creditHoldCustomerCount).toBe(1)
    expect(s.overLimitCustomerCount).toBe(1)

    // Interactive filters
    const onlyOverdueRes = await backend.invoke("reports:getArAging", {
      asOfDate,
      onlyOverdue: true,
    })
    expect(onlyOverdueRes.customers.map((c: any) => c.CustomerName)).not.toContain("Galle Auto Centre")
    expect(onlyOverdueRes.filteredSummary.totalReceivable).toBe(362000)
    expect(onlyOverdueRes.summary.totalReceivable).toBe(412000)

    const holdOnlyRes = await backend.invoke("reports:getArAging", {
      asOfDate,
      onlyCreditHold: true,
    })
    expect(holdOnlyRes.customers).toHaveLength(1)
    expect(holdOnlyRes.customers[0].CustomerID).toBe(dealerA.CustomerID)

    const bucket90Res = await backend.invoke("reports:getArAging", {
      asOfDate,
      bucket: "90_plus",
    })
    expect(bucket90Res.customers).toHaveLength(1)
    expect(bucket90Res.customers[0].CustomerID).toBe(dealerA.CustomerID)

    // CSV Export (Summary + Detailed)
    const summaryCsv = await backend.invoke("reports:exportArAgingToCsv", {
      asOfDate,
      type: "summary",
    })
    expect(summaryCsv.filename).toBe("ar-aging-summary-2026-12-05.csv")
    expect(summaryCsv.csvContent).toContain("Customer Code,Customer Name")
    expect(summaryCsv.csvContent).toContain("Colombo Fleet Holdings")
    expect(summaryCsv.csvContent).toContain("412000.00")

    const detailedCsv = await backend.invoke("reports:exportArAgingToCsv", {
      asOfDate,
      type: "detailed",
      bucket: "90_plus",
    })
    expect(detailedCsv.filename).toBe("ar-aging-detailed-2026-12-05.csv")
    expect(detailedCsv.csvContent).toContain("90+ Days")
    expect(detailedCsv.csvContent).toContain("150000.00")
    expect(detailedCsv.csvContent).not.toContain("Galle Auto Centre")
  })
})

describe("Phase 5 — Printable Customer Account Statement", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("computes opening balance, chronological running balance (invoices, payments, credit notes, pending cheques), aging footer, and CSV export", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const dealer = await backend.invoke("customers:create", {
      Name: "Southern Tyre Mart",
      CreditLimit: 500000,
      CreditPeriodDays: 30,
    })

    // 1. Pre-period invoice on 2026-10-01 (Total 100,000, Paid 40,000 inline -> Net 60,000 opening balance)
    await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-10-01",
      DueDate: "2026-10-31",
      Lines: [{ LineType: "other", Description: "Prior Batch", Qty: 1, UnitPrice: 100000, Discount: 0 }],
      AmountPaid: 40000,
    })

    // 2. Period invoice on 2026-11-10 (Total 80,000, Due 2026-12-10 -> Current as of 2026-12-05)
    const invPeriod1 = await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-11-10",
      DueDate: "2026-12-10",
      Lines: [{ LineType: "other", Description: "Nov Batch", Qty: 2, UnitPrice: 40000, Discount: 0 }],
      AmountPaid: 0,
    })

    // Record a settled cash payment of 30,000 against invPeriod1 (dated today = 2026-12-05 or within period)
    await backend.invoke("invoice:recordPayment", invPeriod1.InvoiceID, {
      Payment: {
        CashPayment: { PaymentTypeCode: "csh", AmountReceived: 30000, BalanceToReturn: 0 },
        ChequePayment: null,
        BankTransferPayment: null,
      },
    })
    // Set payment link timestamp to 2026-11-15 so date assertions are deterministic regardless of wall clock
    backend.db
      .prepare("UPDATE InvoicePaymentLink SET CreatedDateTime = '2026-11-15 10:00:00' WHERE InvoiceID = ?")
      .run(invPeriod1.InvoiceID)

    // Record an uncleared cheque of 20,000 against invPeriod1 -> must show in pendingCheques, NOT reduce closingBalance
    await backend.invoke("invoice:recordPayment", invPeriod1.InvoiceID, {
      Payment: {
        CashPayment: null,
        ChequePayment: {
          PaymentTypeCode: "chq",
          ChequeNumber: "CHQ-8812",
          ChequeDate: "2026-12-20",
          BankName: "Commercial Bank",
          Amount: 20000,
        },
        BankTransferPayment: null,
      },
    })
    backend.db
      .prepare(
        `UPDATE InvoicePaymentLink
         SET CreatedDateTime = '2026-11-20 11:00:00'
         WHERE InvoiceID = ? AND PaymentID IN (SELECT PaymentID FROM ChequePayments)`,
      )
      .run(invPeriod1.InvoiceID)

    // 3. Period invoice on 2026-11-18 (Total 25,000) + full Credit Note on 2026-11-22 (Credit 25,000)
    const invCredited = await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-11-18",
      DueDate: "2026-12-18",
      Lines: [{ LineType: "other", Description: "Defective Rim", Qty: 1, UnitPrice: 25000, Discount: 0 }],
      AmountPaid: 0,
    })
    await backend.invoke("invoice:createCreditNote", invCredited.InvoiceID, {
      InvoiceDate: "2026-11-22",
      Notes: "Returned damaged",
    })

    // 4. Cancelled invoice in period must be excluded completely
    const invCancelled = await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-11-25",
      DueDate: "2026-12-25",
      Lines: [{ LineType: "other", Description: "Duplicate", Qty: 1, UnitPrice: 99000, Discount: 0 }],
      AmountPaid: 0,
    })
    await backend.invoke("invoice:cancel", invCancelled.InvoiceID, { VoidReason: "Duplicate" })

    // Fetch statement for 2026-11-01 to 2026-12-05
    const stmt = await backend.invoke("customerCredit:getStatement", {
      customerId: dealer.CustomerID,
      fromDate: "2026-11-01",
      toDate: "2026-12-05",
    })

    // Opening balance = 100,000 - 40,000 = 60,000
    expect(stmt.summary.openingBalance).toBe(60000)
    // Period Debits = 80,000 + 25,000 = 105,000
    expect(stmt.summary.totalDebits).toBe(105000)
    // Period Credits = 30,000 (cash) + 25,000 (credit note) = 55,000
    expect(stmt.summary.totalCredits).toBe(55000)
    // Closing Balance = 60,000 + 105,000 - 55,000 = 110,000
    expect(stmt.summary.closingBalance).toBe(110000)

    // Verify chronological running balances step-by-step:
    // 1) 2026-11-10 Invoice +80,000 => 140,000
    // 2) 2026-11-15 Cash Payment -30,000 => 110,000
    // 3) 2026-11-18 Invoice +25,000 => 135,000
    // 4) 2026-11-22 Credit Note -25,000 => 110,000
    expect(stmt.transactions).toHaveLength(4)
    expect(stmt.transactions.map((t: any) => t.RunningBalance)).toEqual([140000, 110000, 135000, 110000])
    expect(stmt.transactions[1].Type).toBe("PAYMENT")
    expect(stmt.transactions[3].Type).toBe("CREDIT_NOTE")

    // Uncleared cheque reported separately
    expect(stmt.pendingCheques).toHaveLength(1)
    expect(stmt.pendingCheques[0].ChequeNumber).toBe("CHQ-8812")
    expect(stmt.summary.pendingChequeTotal).toBe(20000)

    // Aging footer as of 2026-12-05:
    // Prior invoice (Due 2026-10-31 -> 35d overdue -> 31-60d): 60,000
    // Nov invoice (Due 2026-12-10 -> Current): 50,000 (80,000 - 30,000 cash; uncleared cheque not deducted)
    // Credited invoice (Due 2026-12-18 -> Current): 25,000 (invoice balance open while credit note is separate row)
    expect(stmt.aging.days31To60).toBe(60000)
    expect(stmt.aging.current).toBe(75000)

    // CSV export verification
    const csv = await backend.invoke("customerCredit:exportStatementCsv", {
      customerId: dealer.CustomerID,
      fromDate: "2026-11-01",
      toDate: "2026-12-05",
    })
    expect(csv.filename).toContain("2026-11-01-to-2026-12-05.csv")
    expect(csv.csvContent).toContain("Opening Balance Brought Forward")
    expect(csv.csvContent).toContain("60000.00")
    expect(csv.csvContent).toContain("Closing Balance")
    expect(csv.csvContent).toContain("110000.00")

    // Invalid date range rejected
    await expect(
      backend.invoke("customerCredit:getStatement", {
        customerId: dealer.CustomerID,
        fromDate: "2026-12-10",
        toDate: "2026-12-01",
      }),
    ).rejects.toThrow(/From date cannot be after To date/)
  })

  it("renders bundled customer-statement.html print template cleanly with zero unresolved tokens", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const dealer = await backend.invoke("customers:create", {
      Name: "Kegalle Fleet Services",
      CreditLimit: 250000,
      CreditPeriodDays: 30,
      CreditHold: 1,
      CreditHoldReason: "Overdue verification",
    })

    await backend.invoke("invoice:createDirect", {
      CustomerID: dealer.CustomerID,
      CustomerName: dealer.Name,
      InvoiceDate: "2026-11-15",
      DueDate: "2026-12-15",
      Lines: [{ LineType: "other", Description: "Fleet Tyres", Qty: 2, UnitPrice: 35000, Discount: 0 }],
      AmountPaid: 10000,
    })

    const statement = await backend.invoke("customerCredit:getStatement", {
      customerId: dealer.CustomerID,
      fromDate: "2026-11-01",
      toDate: "2026-12-05",
    })

    const printData = buildCustomerStatementPrintData(statement)
    const printTemplateService = nodeRequire("../../backend/apps/electron/services/PrintTemplateService")
    const renderedHtml: string = printTemplateService.render("customer-statement.html", printData)

    expect(renderedHtml).toContain("Customer Statement of Account")
    expect(renderedHtml).toContain("Kegalle Fleet Services")
    expect(renderedHtml).toContain(dealer.CustomerCode)
    expect(renderedHtml).toContain("CREDIT HOLD")
    expect(renderedHtml).toContain("60,000.00")
    expect(renderedHtml).not.toMatch(/{{|}}/)
  })
})
