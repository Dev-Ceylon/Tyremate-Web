import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Unified Inquiries ($name)", ({ getTarget }) => {
  it("creates mixed-product inquiries, batches discount violations, computes stock availability, paginates by productTypeId, and returns conversion lines", async () => {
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
    const batteryType = typesRes.items.find((t: any) => t.Code === "BATTERY")

    const lubType = await backend.invoke("productTypes:create", {
      code: "LUBRICANT",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      attributeSchema: [{ key: "viscosity", label: "Viscosity", type: "text", required: true, searchable: true }],
    })

    const lubProd = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "LUB-Q1",
      name: "Castrol Edge 5W-30",
      brand: "Castrol",
      unitPrice: 6000,
      costPrice: 4500,
      maxDiscountPercent: 5,
      attributes: { viscosity: "5W-30" },
    })

    const tyreProd = (await backend.invoke("products:getPaged", { productTypeId: tyreType.Id, page: 1, limit: 1 })).items[0]
    const batProd = (await backend.invoke("products:getPaged", { productTypeId: batteryType.Id, page: 1, limit: 1 })).items[0]

    // Stock in 2 units of lubProd so ordering 5 gives AvailableQuantity=2, NeedToOrderQty=3
    await backend.invoke("productStorage:stockIn", {
      productId: lubProd.Id,
      locationId: loc.Id,
      quantity: 2,
    })

    // Create a single unified inquiry mixing TYRE + BATTERY + LUBRICANT, with over-max discount on lubProd (12% > 5%)
    const createdSummary = await backend.invoke("inquiries:create", {
      CustomerID: customer.CustomerID,
      Notes: "Mixed fleet quote",
      lightweightReturn: true,
      items: [
        { ProductId: tyreProd.Id, Quantity: 2, UnitPrice: 15000, DiscountPercent: 0 },
        { ProductId: batProd.Id, Quantity: 1, UnitPrice: 12000, DiscountPercent: 0 },
        { ProductId: lubProd.Id, Quantity: 5, UnitPrice: 6000, DiscountPercent: 12, Notes: "Special fleet rate" },
      ],
    })

    expect(createdSummary.InquiryID).toBeGreaterThan(0)
    expect(createdSummary.Category).toBe("unified")
    expect(createdSummary.ItemCount).toBe(3)
    expect(createdSummary.ViolationCount).toBe(1)

    // Verify hydrated details
    const detail = await backend.invoke("inquiries:getById", createdSummary.InquiryID)
    expect(detail.items).toHaveLength(3)
    const lubLine = detail.items.find((i: any) => i.ProductId === lubProd.Id)
    expect(lubLine.Quantity).toBe(5)
    expect(lubLine.AvailableQuantity).toBe(2)
    expect(lubLine.NeedToOrderQty).toBe(3)
    expect(lubLine.LineTotal).toBe(26400) // 5 * 6000 * 0.88
    expect(lubLine.AttributesSnapshot.viscosity).toBe("5W-30")

    // Verify batched discount violation logged with ProductId
    const violations = backend.db
      .prepare("SELECT * FROM SOPolicyViolation WHERE InquiryID = ? AND ProductId = ?")
      .all(createdSummary.InquiryID, lubProd.Id)
    expect(violations).toHaveLength(1)
    expect(violations[0].AppliedDiscount).toBe(12)
    expect(violations[0].MaxDiscountAllowed).toBe(5)

    // Verify inquiries:getPaged filters by productTypeId and search
    const pagedByLub = await backend.invoke("inquiries:getPaged", {
      productTypeId: lubType.Id,
      search: "castrol",
      page: 1,
      limit: 10,
    })
    expect(pagedByLub.totalCount).toBe(1)
    expect(pagedByLub.items[0].InquiryID).toBe(createdSummary.InquiryID)
    expect(pagedByLub.categoryCounts.unified).toBe(1)

    // Verify SO & PO conversion helpers return normalized InquiryItems
    const soLines = await backend.invoke("inquirySo:getConversionLines", createdSummary.InquiryID)
    expect(soLines).toHaveLength(3)
    const poLines = await backend.invoke("inquiryPo:getConversionLines", createdSummary.InquiryID)
    expect(poLines).toHaveLength(3)
    expect(poLines.find((l: any) => l.ProductId === lubProd.Id).NeedToOrderQty).toBe(3)

    // 7. Convert inquiry to unified SO, record delivery -> delivery must stay IsCompleted=0 until sales rep completes it
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: createdSummary.InquiryID,
      Payment: {
        CashPayment: {
          PaymentTypeCode: "csh",
          AmountReceived: 6000,
          BalanceToReturn: 0,
        },
      },
      items: [
        {
          ProductId: lubProd.Id,
          Quantity: 1,
          UnitPrice: 6000,
          DiscountPercent: 0,
        },
      ],
    })
    const soItemId = (so.items || so.Items)[0].Id

    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 1, LocationId: loc.Id }],
    })
    expect(delivery.IsCompleted).toBe(0)

    const progressPending = await backend.invoke("so:getDeliveryProgress", so.SoID)
    expect(progressPending.Totals.PendingDeliveryQty).toBe(1)
    expect(progressPending.Totals.DeliveredQty).toBe(0)
    expect(progressPending.IsFullyDelivered).toBe(false)
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(0)

    const completed = await backend.invoke("inquiries:completeDelivery", createdSummary.InquiryID, delivery.ID)
    expect(completed.delivery.IsCompleted).toBe(1)
    expect(completed.autoCompleted).toBe(true)
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(1)
    expect((await backend.invoke("inquiries:getById", createdSummary.InquiryID)).IsCompleted).toBe(1)
  })

  it("supports Walk-in Customer unified inquiries, ReminderDate local date, and input validation", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const prod = (await backend.invoke("products:getPaged", { page: 1, limit: 1 })).items[0]

    // Invalid discount (> 100) must fail
    await expect(
      backend.invoke("inquiries:create", {
        Category: "unified",
        CustomerID: null,
        WalkinCustomer: { CustomerName: "Nimal", CustomerPhone: "0771112222", CustomerAddress: "Kandy" },
        items: [{ ProductId: prod.Id, Quantity: 1, UnitPrice: 5000, DiscountPercent: 120 }],
      }),
    ).rejects.toThrow(/DiscountPercent must be between 0 and 100/i)

    // Invalid ProductId must fail
    await expect(
      backend.invoke("inquiries:create", {
        Category: "unified",
        CustomerID: null,
        WalkinCustomer: { CustomerName: "Nimal", CustomerPhone: "0771112222", CustomerAddress: "Kandy" },
        items: [{ ProductId: 999999, Quantity: 1, UnitPrice: 5000, DiscountPercent: 0 }],
      }),
    ).rejects.toThrow(/not found/i)

    // Missing walk-in name must fail
    await expect(
      backend.invoke("inquiries:create", {
        Category: "unified",
        CustomerID: null,
        WalkinCustomer: { CustomerName: "", CustomerPhone: "0771112222", CustomerAddress: "Kandy" },
        items: [{ ProductId: prod.Id, Quantity: 1, UnitPrice: 5000, DiscountPercent: 0 }],
      }),
    ).rejects.toThrow(/Customer name is required/i)

    // Valid Walk-in unified inquiry with ReminderDate
    const now = new Date()
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    const created = await backend.invoke("inquiries:create", {
      Category: "unified",
      CustomerID: null,
      ReminderDate: "2026-12-30",
      Notes: "Walk-in quote",
      WalkinCustomer: {
        CustomerName: "Ruwan Silva",
        CustomerPhone: "0772223333",
        CustomerAddress: "45 Temple Rd, Kandy",
        VehicleNumber: "CP-CAA-9988",
      },
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 8000, DiscountPercent: 0 }],
    })

    const detail = await backend.invoke("inquiries:getById", created.InquiryID)
    expect(detail.Date).toBe(localToday)
    expect(detail.RequestedDate).toBe("2026-12-30")
    expect(detail.Customer.IsWalkinCustomer).toBe(true)
    expect(detail.Customer.CustomerName).toBe("Ruwan Silva")
    expect(detail.Customer.CustomerPhone).toBe("0772223333")
    expect(detail.Customer.VehicleNumber).toBe("CP-CAA-9988")

    const paged = await backend.invoke("inquiries:getPaged", { category: "unified", page: 1, limit: 10 })
    const row = paged.items.find((r: any) => r.InquiryID === created.InquiryID)
    expect(row).toBeDefined()
    expect(row.Customer.IsWalkinCustomer).toBe(true)
    expect(row.Customer.CustomerName).toBe("Ruwan Silva")
  })

  it("allows SalesRep stock visibility during inquiry creation and syncs inquiry advance payment to unified SO", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login("admin", "1234")
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const customers = await backend.invoke("customers:getAll")
    const customer = customers[0]
    const prod = (await backend.invoke("products:getPaged", { page: 1, limit: 1 })).items[0]

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 4,
      dotOrSerial: "1826",
    })

    // Switch to SalesRep (who does not hold inventory.view)
    await backend.login("salesrep", "1234")
    const searchRes = await backend.invoke("products:search", { query: prod.Code, limit: 10 })
    const searchedProd = searchRes.find((p: any) => p.Id === prod.Id)
    expect(searchedProd).toBeDefined()
    expect(searchedProd.AvailableQuantity).toBe(4)

    const stockRes = await backend.invoke("productStorage:getByProductIds", [prod.Id])
    expect(stockRes[0].AvailableQuantity).toBe(4)

    const inq = await backend.invoke("inquiries:create", {
      Category: "unified",
      CustomerID: customer.CustomerID,
      Notes: "SalesRep advance unified inquiry",
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 12000, DiscountPercent: 0 }],
    })

    // SalesRep records full advance payment (24,000) on the inquiry before SO conversion
    await backend.invoke("inquiries:makePayment", inq.InquiryID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 24000,
        BalanceToReturn: 0,
      },
    })

    // Admin converts to unified SO (without passing SalesRepID) and records delivery
    await backend.login("admin", "1234")
    const so = await backend.invoke("so:create", {
      Date: "2026-12-23",
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      items: [{ ProductId: prod.Id, Quantity: 2, UnitPrice: 12000, DiscountPercent: 0 }],
    })
    expect(so.SalesRepID).toBeGreaterThan(0)
    expect(so.IsPaymentCompleted).toBe(1)

    const soItemId = (so.items || so.Items)[0].Id
    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-23",
      Lines: [{ SOItemId: soItemId, Qty: 2, LocationId: loc.Id }],
    })
    expect(delivery.IsCompleted).toBe(0)
    expect(delivery.GatePass?.Issued).toBe(true)

    // SalesRep completes delivery -> auto-completes both SO and Inquiry
    await backend.login("salesrep", "1234")
    const completed = await backend.invoke("inquiries:completeDelivery", inq.InquiryID, delivery.ID)
    expect(completed.delivery.IsCompleted).toBe(1)
    expect(completed.autoCompleted).toBe(true)
    expect((await backend.invoke("inquiries:getById", inq.InquiryID)).IsCompleted).toBe(1)

    await backend.login("admin", "1234")
    expect((await backend.invoke("so:getById", so.SoID)).IsCompleted).toBe(1)
  })
})
