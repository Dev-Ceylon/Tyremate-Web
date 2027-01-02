import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Unified SO Automated PO ($name)", ({ getTarget }) => {
  it("creates an automated Pending PO when Inquiry or Pre-Sale converts with zero or partial stock, and skips when stock is sufficient or skipAutoPo is set", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customer = (await backend.invoke("customers:getAll"))[0]
    const loc = (await backend.invoke("storageLocations:getAll"))[0]

    const catType = await backend.invoke("productTypes:create", {
      code: "AUTOPO_TYPE",
      name: "Filters",
      defaultUnit: "Pcs",
      trackStock: true,
      trackBatch: false,
      supportsDag: false,
      attributeSchema: [],
    })

    const zeroStockProd = await backend.invoke("products:create", {
      productTypeId: catType.Id,
      code: "FLT-ZERO",
      name: "Oil Filter Zero Stock",
      brand: "Bosch",
      unitPrice: 2000,
      costPrice: 1200,
      maxDiscountPercent: 10,
      attributes: {},
    })

    const partialStockProd = await backend.invoke("products:create", {
      productTypeId: catType.Id,
      code: "FLT-PART",
      name: "Air Filter Partial Stock",
      brand: "Bosch",
      unitPrice: 3000,
      costPrice: 1800,
      maxDiscountPercent: 10,
      attributes: {},
    })

    const fullStockProd = await backend.invoke("products:create", {
      productTypeId: catType.Id,
      code: "FLT-FULL",
      name: "Fuel Filter Full Stock",
      brand: "Bosch",
      unitPrice: 1500,
      costPrice: 900,
      maxDiscountPercent: 10,
      attributes: {},
    })

    await backend.invoke("productStorage:stockIn", {
      productId: partialStockProd.Id,
      locationId: loc.Id,
      quantity: 2,
      unitCost: 1800,
    })
    await backend.invoke("productStorage:stockIn", {
      productId: fullStockProd.Id,
      locationId: loc.Id,
      quantity: 10,
      unitCost: 900,
    })

    // 1. Inquiry -> Unified SO with 0 stock -> Auto-PO for full Qty (4)
    const inq = await backend.invoke("inquiries:create", {
      CustomerID: customer.CustomerID,
      items: [{ ProductId: zeroStockProd.Id, Quantity: 4, UnitPrice: 2000, DiscountPercent: 0 }],
    })
    const inqSo = await backend.invoke("so:create", {
      Date: "2027-01-02",
      Category: "unified",
      CustomerID: customer.CustomerID,
      InquiryID: inq.InquiryID,
      items: [{ ProductId: zeroStockProd.Id, Quantity: 4, UnitPrice: 2000, DiscountPercent: 0 }],
    })
    expect(inqSo.AutoPO).toBeTruthy()
    expect(inqSo.AutoPO.Category).toBe("unified")
    expect(inqSo.AutoPO.SoID).toBe(inqSo.SoID)
    expect(inqSo.AutoPOItems).toHaveLength(1)
    expect(inqSo.AutoPOItems[0].ProductId).toBe(zeroStockProd.Id)
    expect(inqSo.AutoPOItems[0].Qty).toBe(4)
    expect(inqSo.AutoPOItems[0].UnitPrice).toBe(1200)

    const linkedPos = await backend.invoke("inquiryPo:getByInquiryId", inq.InquiryID)
    expect(linkedPos.some((p: any) => p.ID === inqSo.AutoPO.ID)).toBe(true)

    // 2. Pre-Sale -> Unified SO with partial stock (2 in stock, 5 requested => Auto-PO for 3)
    const preSale = await backend.invoke("preSales:create", {
      CustomerID: customer.CustomerID,
      Date: "2027-01-02",
      items: [{ ProductId: partialStockProd.Id, Quantity: 5, UnitPrice: 3000, DiscountPercent: 0 }],
    })
    const preSaleSo = await backend.invoke("so:create", {
      Date: "2027-01-02",
      Category: "unified",
      CustomerID: customer.CustomerID,
      PreSaleID: preSale.PreSaleID,
      items: [{ ProductId: partialStockProd.Id, Quantity: 5, UnitPrice: 3000, DiscountPercent: 0 }],
    })
    expect(preSaleSo.AutoPO).toBeTruthy()
    expect(preSaleSo.AutoPOItems).toHaveLength(1)
    expect(preSaleSo.AutoPOItems[0].ProductId).toBe(partialStockProd.Id)
    expect(preSaleSo.AutoPOItems[0].Qty).toBe(3)

    // 3. Sufficient stock -> No Auto-PO
    const fullSo = await backend.invoke("so:create", {
      Date: "2027-01-02",
      Category: "unified",
      CustomerID: customer.CustomerID,
      items: [{ ProductId: fullStockProd.Id, Quantity: 3, UnitPrice: 1500, DiscountPercent: 0 }],
    })
    expect(fullSo.AutoPO).toBeNull()
    expect(fullSo.AutoPOItems).toEqual([])

    // 4. POS checkout with 0 stock -> skipAutoPo: true (no PO created)
    const posBeforeCount = (await backend.invoke("po:getAll")).length
    await backend.invoke("pos:checkout", {
      date: "2027-01-02",
      items: [{ productId: zeroStockProd.Id, quantity: 1, unitPrice: 2000, discountPercent: 0 }],
      tenders: [{ paymentTypeCode: "csh", amountTendered: 2000 }],
    })
    const posAfterCount = (await backend.invoke("po:getAll")).length
    expect(posAfterCount).toBe(posBeforeCount)
  })
})
