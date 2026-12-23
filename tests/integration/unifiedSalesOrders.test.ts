import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Unified Sales Orders Full Lifecycle ($name)", ({ getTarget }) => {
  it("runs Create -> Allocate -> Cash/Cheque Payment -> Deliver -> Gate Pass -> Invoice", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customers = await backend.invoke("customers:getAll")
    const customer = customers[0]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]

    const typesRes = await backend.invoke("productTypes:list", { page: 1, limit: 50 })
    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")
    const lubType = await backend.invoke("productTypes:create", {
      code: "LUBRICANT",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      attributeSchema: [{ key: "viscosity", label: "Viscosity", type: "text", required: true, searchable: true }],
    })

    const tyreProd = (await backend.invoke("products:getPaged", { productTypeId: tyreType.Id, page: 1, limit: 1 })).items[0]
    const lubProd = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "LUB-SO1",
      name: "Mobil 1 5W-30",
      brand: "Mobil",
      unitPrice: 5000,
      costPrice: 3800,
      maxDiscountPercent: 10,
      attributes: { viscosity: "5W-30" },
    })

    // Stock in both products
    await backend.invoke("productStorage:stockIn", {
      productId: tyreProd.Id,
      locationId: loc.Id,
      quantity: 5,
      batchCode: "TYR-B1",
    })
    await backend.invoke("productStorage:stockIn", {
      productId: lubProd.Id,
      locationId: loc.Id,
      quantity: 4,
      batchCode: "LUB-B1",
    })

    // 1. Create Unified Inquiry first
    const inq = await backend.invoke("inquiries:create", {
      CustomerID: customer.CustomerID,
      Notes: "Mixed SO inquiry",
      lightweightReturn: true,
      items: [
        { ProductId: tyreProd.Id, Quantity: 2, UnitPrice: 10000, DiscountPercent: 0 },
        { ProductId: lubProd.Id, Quantity: 2, UnitPrice: 5000, DiscountPercent: 0 },
      ],
    })

    // 2. Create Unified SO linked to inquiry with partial upfront cash payment (15,000 of 30,000)
    const so = await backend.invoke("so:create", {
      Date: "2026-12-21",
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 15000,
          BalanceToReturn: 0,
        },
      },
      items: [
        { ProductId: tyreProd.Id, Quantity: 2, UnitPrice: 10000, DiscountPercent: 0 },
        { ProductId: lubProd.Id, Quantity: 2, UnitPrice: 5000, DiscountPercent: 0 },
      ],
    })

    expect(so.Category).toBe("unified")
    expect(so.TotalSale).toBe(30000)
    expect(so.IsPaymentCompleted).toBe(0)
    expect(so.RemainingAmount).toBe(15000)
    expect(so.items).toHaveLength(2)
    expect(so.items[0].FulfillmentSource).toBe("STOCK")
    expect(so.items[0].Allocations.length).toBeGreaterThan(0)

    // Verify stock was reserved
    const reservedStock = await backend.invoke("productStorage:getByProductIds", [tyreProd.Id, lubProd.Id])
    expect(reservedStock.find((s: any) => s.ProductId === tyreProd.Id).TotalReserved).toBe(2)
    expect(reservedStock.find((s: any) => s.ProductId === lubProd.Id).TotalReserved).toBe(2)

    // 3. Complete remaining payment via Cheque -> collect cheque -> IsPaymentCompleted = 1
    const payRes = await backend.invoke("so:makeAPayment", so.SoID, {
      ChequePayment: {
        PaymentTypeCode: "chq",
        ChequeNumber: "CHQ-889911",
        ChequeDate: "2026-12-21",
        BankName: "Commercial Bank",
        Amount: 15000,
        Collected: 0,
      },
    })
    const chequePaymentId = payRes.order.Payments.find((p: any) => p.PaymentTypeCode === "chq").PaymentID
    const collectedRes = await backend.invoke("so:completeChequePayment", so.SoID, chequePaymentId)
    expect(collectedRes.isPaymentCompleted).toBe(1)

    // 4. Record Unified Delivery -> stock deducted & Gate Pass automatically issued (since fully paid)
    const tyreItem = so.items.find((i: any) => i.ProductId === tyreProd.Id)
    const lubItem = so.items.find((i: any) => i.ProductId === lubProd.Id)
    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-21",
      Lines: [
        { SOItemId: tyreItem.Id, Qty: 2 },
        { SOItemId: lubItem.Id, Qty: 2 },
      ],
    })
    expect(delivery.GatePass?.Issued).toBe(true)
    expect(delivery.GatePassNo).toBeTruthy()

    const afterDeliveryStock = await backend.invoke("productStorage:getByProductIds", [tyreProd.Id, lubProd.Id])
    expect(afterDeliveryStock.find((s: any) => s.ProductId === tyreProd.Id).TotalQuantity).toBe(3)
    expect(afterDeliveryStock.find((s: any) => s.ProductId === tyreProd.Id).TotalReserved).toBe(0)
    expect(afterDeliveryStock.find((s: any) => s.ProductId === lubProd.Id).TotalQuantity).toBe(2)

    // 5. Generate Invoice from Delivery -> verify InvoiceLine has SOItemId, ProductId, ProductCode
    const invoice = await backend.invoke("invoice:generateFromDelivery", delivery.ID)
    expect(invoice.Total).toBe(30000)
    expect(invoice.Lines).toHaveLength(2)
    expect(invoice.Lines.every((l: any) => l.LineType === "other" && l.ProductId && l.SOItemId)).toBe(true)

    // 6. Verify so:getPaged filters by productTypeId and category='unified'
    const pagedSo = await backend.invoke("so:getPaged", {
      category: "unified",
      productTypeId: lubType.Id,
      page: 1,
      limit: 10,
    })
    expect(pagedSo.totalCount).toBe(1)
    expect(pagedSo.items[0].SoID).toBe(so.SoID)
    expect(pagedSo.categoryCounts.unified).toBe(1)
  })

  it("supports creating a unified SO for a Walk-in Customer with validation", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]

    // Missing both CustomerID and WalkinCustomer must fail
    await expect(
      backend.invoke("so:create", {
        Date: "2026-12-23",
        Category: "unified",
        items: [{ ProductId: prod.Id, Quantity: 1, UnitPrice: 5000, DiscountPercent: 0 }],
      }),
    ).rejects.toThrow(/Customer or walk-in customer details are required/i)

    // Missing required walk-in fields must fail
    await expect(
      backend.invoke("so:create", {
        Date: "2026-12-23",
        Category: "unified",
        CustomerID: null,
        WalkinCustomer: { CustomerName: "", CustomerAddress: "Kandy" },
        items: [{ ProductId: prod.Id, Quantity: 1, UnitPrice: 5000, DiscountPercent: 0 }],
      }),
    ).rejects.toThrow(/Customer name is required/i)

    // Valid Walk-in Customer unified SO succeeds
    const walkinSo = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: null,
      WalkinCustomer: {
        CustomerName: "Kasun Perera",
        CustomerPhone: "0771234567",
        CustomerAddress: "123 Peradeniya Rd, Kandy",
        VehicleNumber: "WP-CAB-1234",
      },
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 5000, DiscountPercent: 0 }],
    })

    expect(walkinSo.SoID).toBeGreaterThan(0)
    const fetched = await backend.invoke("so:getById", walkinSo.SoID)
    expect(fetched.Customer.IsWalkinCustomer).toBe(true)
    expect(fetched.Customer.CustomerName).toBe("Kasun Perera")
    expect(fetched.Customer.CustomerPhone).toBe("0771234567")
    expect(fetched.Customer.VehicleNumber).toBe("WP-CAB-1234")

    const paged = await backend.invoke("so:getPaged", { page: 1, limit: 10 })
    const row = paged.items.find((item: any) => item.SoID === walkinSo.SoID)
    expect(row).toBeDefined()
    expect(row.CustomerName).toBe("Kasun Perera")
    expect(row.IsWalkinCustomer).toBe(1)
    expect(row.WalkinPhone).toBe("0771234567")
  })

  it("supports explicit batch selection, FIFO violation detection, and immediate Take Now delivery", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const typesRes = await backend.invoke("productTypes:list", { activeOnly: true })
    const types = Array.isArray(typesRes) ? typesRes : typesRes.items || []
    const tyreType = types.find((t: any) => t.Code === "TYRE")
    const tyreProducts = await backend.invoke("products:getPaged", {
      productTypeId: tyreType.Id,
      page: 1,
      limit: 1,
    })
    const tyreProd = tyreProducts.items[0]

    // Stock in two batches (older DOT 2425, newer DOT 3025)
    const olderIn = await backend.invoke("productStorage:stockIn", {
      productId: tyreProd.Id,
      locationId: loc.Id,
      quantity: 3,
      dotOrSerial: "2425",
      manufactureDate: "2025-06-01",
    })
    const newerIn = await backend.invoke("productStorage:stockIn", {
      productId: tyreProd.Id,
      locationId: loc.Id,
      quantity: 4,
      dotOrSerial: "3025",
      manufactureDate: "2025-08-01",
    })

    const storageId = olderIn.storage.Id
    const olderBatchId = olderIn.batch.Id
    const newerBatchId = newerIn.batch.Id

    // Create SO explicitly picking the NEWER batch while older batch is still available
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 30000,
          BalanceToReturn: 0,
        },
      },
      items: [
        {
          ProductId: tyreProd.Id,
          Quantity: 2,
          UnitPrice: 15000,
          DiscountPercent: 0,
          Allocations: [
            {
              ProductStorageId: storageId,
              BatchId: newerBatchId,
              AllocatedQty: 2,
            },
          ],
        },
      ],
    })

    expect(so.SoID).toBeGreaterThan(0)
    const soItems = so.items || so.Items || []
    expect(soItems).toHaveLength(1)

    // Immediate Take Now delivery deducts the exact chosen newer batch
    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItems[0].Id, Qty: 2 }],
    })
    expect(delivery.GatePass?.Issued).toBe(true)

    const batchesAfterRes = await backend.invoke("productStorage:listBatches", storageId, {
      activeOnly: true,
      page: 1,
      limit: 50,
    })
    const batchesAfter = Array.isArray(batchesAfterRes) ? batchesAfterRes : batchesAfterRes.items || []
    const olderAfter = batchesAfter.find((b: any) => b.Id === olderBatchId)
    const newerAfter = batchesAfter.find((b: any) => b.Id === newerBatchId)
    expect(olderAfter.Quantity).toBe(3)
    expect(newerAfter.Quantity).toBe(2)

    // Verify FIFO violation was logged
    const violations = await backend.invoke("violations:getAll", { SoID: so.SoID })
    expect(violations.some((v: any) => v.ViolationTypeCode === "fsfo")).toBe(true)
  })

  it("allocates Take Now payment to Delivery #1 invoice so Delivery #2 remains unpaid until paid", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 5,
      dotOrSerial: "1426",
    })

    // 1. Create SO for Qty 2 (no unallocated advance on SO)
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      UpfrontPaymentAmount: 25725,
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 25725, DiscountPercent: 0 }],
    })
    const soItemId = (so.items || so.Items)[0].Id

    // 2. Delivery #1 (Take Now Qty 1) -> generate invoice -> pay Delivery #1 invoice
    const d1 = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    const inv1 = await backend.invoke("invoice:generateFromDelivery", d1.ID)
    expect(inv1.BalanceDue).toBe(25725)

    const inv1Paid = await backend.invoke("invoice:recordPayment", inv1.InvoiceID, {
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 25725,
          BalanceToReturn: 0,
        },
      },
    })
    expect(inv1Paid.Status).toBe("paid")
    expect(inv1Paid.BalanceDue).toBe(0)

    const soAfterD1 = await backend.invoke("so:getById", so.SoID)
    expect(soAfterD1.IsCompleted).toBe(0)

    // 3. Delivery #2 (remaining Qty 1) -> generate invoice -> must have BalanceDue = 25725 & GatePass withheld
    const progressBeforeD2 = await backend.invoke("so:getDeliveryProgress", so.SoID)
    expect(progressBeforeD2.Totals.RemainingCollectable).toBe(1)

    const d2 = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    expect(d2.GatePass?.Issued).toBe(false)
    expect(d2.GatePass?.Shortfall).toBe(25725)

    const soAfterD2Unpaid = await backend.invoke("so:getById", so.SoID)
    expect(soAfterD2Unpaid.IsCompleted).toBe(0)

    const inv2 = await backend.invoke("invoice:generateFromDelivery", d2.ID)
    expect(inv2.Status).not.toBe("paid")
    expect(inv2.BalanceDue).toBe(25725)

    // 4. Pay Delivery #2 invoice -> fully paid, GatePass issued, and SO auto-completed
    const inv2Paid = await backend.invoke("invoice:recordPayment", inv2.InvoiceID, {
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 25725,
          BalanceToReturn: 0,
        },
      },
    })
    expect(inv2Paid.Status).toBe("paid")
    expect(inv2Paid.BalanceDue).toBe(0)

    const soAfterD2Paid = await backend.invoke("so:getById", so.SoID)
    expect(soAfterD2Paid.IsPaymentCompleted).toBe(1)
    expect(soAfterD2Paid.IsCompleted).toBe(1)
  })

  it("auto-completes a pre-paid Sales Order immediately when the final delivery is recorded", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 5,
      dotOrSerial: "1526",
    })

    // 1. Create SO for Qty 2 with full advance payment
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 50000,
          BalanceToReturn: 0,
        },
      },
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 25000, DiscountPercent: 0 }],
    })
    expect(so.IsPaymentCompleted).toBe(1)
    expect(so.IsCompleted).toBe(0)
    const soItemId = (so.items || so.Items)[0].Id

    // 2. Partial delivery (1 of 2) -> still incomplete
    await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(0)

    // 3. Final delivery (2 of 2) -> auto-completes immediately
    await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(1)
  })

  it("handles delivery invoice cheque payment, clearance via so:completeChequePayment, gate pass release, and SO auto-completion", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 5,
      dotOrSerial: "1626",
    })

    // 1. Create SO for Qty 1 (unpaid) and record delivery
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      items: [{ ProductId: prod.Id, Quantity: 1, UnitPrice: 30000, DiscountPercent: 0 }],
    })
    const soItemId = (so.items || so.Items)[0].Id

    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    expect(delivery.GatePass?.Issued).toBe(false)

    // 2. Generate delivery invoice and pay by uncleared Cheque
    const inv = await backend.invoke("invoice:generateFromDelivery", delivery.ID)
    expect(inv.BalanceDue).toBe(30000)

    const invWithCheque = await backend.invoke("invoice:recordPayment", inv.InvoiceID, {
      Payment: {
        ChequePayment: {
          PaymentTypeCode: "chq",
          ChequeNumber: "CHQ-INV-101",
          ChequeDate: "2026-12-30",
          BankName: "Commercial Bank",
          Amount: 30000,
        },
      },
    })
    // Uncleared cheque does not settle invoice or SO yet
    expect(invWithCheque.Status).not.toBe("paid")
    expect(invWithCheque.BalanceDue).toBe(30000)

    const soBeforeClear = await backend.invoke("so:getById", so.SoID)
    expect(soBeforeClear.IsPaymentCompleted).toBe(0)
    expect(soBeforeClear.IsCompleted).toBe(0)

    const chequePayment = soBeforeClear.Payments.find((p: any) => p.PaymentTypeCode === "chq")
    expect(chequePayment).toBeDefined()

    // 3. Collect cheque -> settles SO, releases gate pass, and auto-completes SO
    const cleared = await backend.invoke("so:completeChequePayment", so.SoID, chequePayment.PaymentID)
    expect(cleared.isPaymentCompleted).toBe(1)

    const soAfterClear = await backend.invoke("so:getById", so.SoID)
    expect(soAfterClear.IsPaymentCompleted).toBe(1)
    expect(soAfterClear.IsCompleted).toBe(1)

    const deliveriesAfterClear = await backend.invoke("so:getDeliveries", so.SoID)
    expect(deliveriesAfterClear[0].GatePass?.Issued).toBe(true)
  })

  it("supports partial cash + bank transfer invoice payments, idempotent invoice generation, and invoice cancellation", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customersRes = await backend.invoke("customers:search", { searchTerm: "", limit: 5, offset: 0 })
    const customer = customersRes.items[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]
    const banks = await backend.invoke("bank-details:get-all")
    const bank = banks[0]
    expect(bank).toBeDefined()

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 5,
      dotOrSerial: "1726",
    })

    // 1. Create SO for Qty 2 (unpaid), record Delivery #1 for Qty 1
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 20000, DiscountPercent: 0 }],
    })
    const soItemId = (so.items || so.Items)[0].Id

    const d1 = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })

    // 2. Invoice generation is idempotent
    const inv1 = await backend.invoke("invoice:generateFromDelivery", d1.ID)
    const inv1Again = await backend.invoke("invoice:generateFromDelivery", d1.ID)
    expect(inv1Again.InvoiceID).toBe(inv1.InvoiceID)

    // 3. Partial cash payment (8,000 of 20,000) -> partially_paid, gate pass still withheld
    const inv1Partial = await backend.invoke("invoice:recordPayment", inv1.InvoiceID, {
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 8000,
          BalanceToReturn: 0,
        },
      },
    })
    expect(inv1Partial.Status).toBe("par")
    expect(inv1Partial.AmountPaid).toBe(8000)
    expect(inv1Partial.BalanceDue).toBe(12000)

    const delAfterPartial = await backend.invoke("so:getDeliveries", so.SoID)
    expect(delAfterPartial[0].GatePass?.Issued).toBe(false)

    // 4. Bank transfer for remaining 12,000 -> inv1 paid, GatePass issued, SO still incomplete (1 of 2 delivered)
    const inv1Settled = await backend.invoke("invoice:recordPayment", inv1.InvoiceID, {
      Payment: {
        BankTransferPayment: {
          PaymentTypeCode: "btr",
          BankDetailsID: bank.ID,
          Amount: 12000,
        },
      },
    })
    expect(inv1Settled.Status).toBe("paid")
    expect(inv1Settled.BalanceDue).toBe(0)

    const delAfterSettled = await backend.invoke("so:getDeliveries", so.SoID)
    expect(delAfterSettled[0].GatePass?.Issued).toBe(true)
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(0)

    // 5. Delivery #2 -> generate invoice -> cancel -> cancelled invoice rejects payments
    const d2 = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1 }],
    })
    const inv2 = await backend.invoke("invoice:generateFromDelivery", d2.ID)
    const cancelled = await backend.invoke("invoice:cancel", inv2.InvoiceID, { VoidReason: "Reissue test" })
    expect(cancelled.Status).toBe("can")

    await expect(
      backend.invoke("invoice:recordPayment", inv2.InvoiceID, {
        Payment: {
          CashPayment: {
            PaymentTypeCode: "csh",
            AmountReceived: 20000,
            BalanceToReturn: 0,
          },
        },
      }),
    ).rejects.toThrow(/cancelled invoice/i)
  })
})
