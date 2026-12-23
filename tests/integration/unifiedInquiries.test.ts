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
})
