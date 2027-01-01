import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Phase 6 — Returns, DAG, Reports & Real-Time Sync ($name)", ({ getTarget }) => {
  it("handles unified Sales Return -> Inspection -> Restock to ProductStorage + CreditNote", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customer = (await backend.invoke("customers:getAll"))[0]
    const loc = (await backend.invoke("storageLocations:getAll"))[0]

    const lubType = await backend.invoke("productTypes:create", {
      code: "LUB_P6_RET",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      trackExpiry: true,
      supportsDag: false,
      attributeSchema: [],
    })

    const lubProd = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "LUB-RET1",
      name: "Shell Helix 5W-30",
      brand: "Shell",
      model: "Helix",
      unitPrice: 4000,
      costPrice: 2800,
      maxDiscountPercent: 10,
      attributes: {},
    })

    await backend.invoke("productStorage:stockIn", {
      productId: lubProd.Id,
      locationId: loc.Id,
      quantity: 10,
      batchCode: "RET-BATCH-1",
      expiryDate: "2028-01-01",
      unitCost: 2800,
    })

    const so = await backend.invoke("so:create", {
      Date: "2026-12-21",
      Category: "unified",
      CustomerID: customer.CustomerID,
      Payment: {
        CashPayment: { PaymentTypeCode: "csh", AmountReceived: 16000, BalanceToReturn: 0 },
      },
      items: [{ ProductId: lubProd.Id, Quantity: 4, UnitPrice: 4000, DiscountPercent: 0 }],
    })

    await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: "2026-12-21",
      Lines: [{ SOItemId: so.items[0].Id, Qty: 4 }],
    })

    // Stock should now be 6
    let stockAfterDel = await backend.invoke("productStorage:getPaged", { productTypeId: lubType.Id, page: 1, limit: 10 })
    expect(stockAfterDel.items[0].Quantity).toBe(6)

    // Create unified Sales Return for 2 units
    const sr = await backend.invoke("salesReturn:createRequest", {
      SoID: so.SoID,
      ReturnType: "UNUSED",
      RequestedBy: "Tester",
      lines: [{ SOItemId: so.items[0].Id, ReturnedQty: 2, ReturnReason: "Customer over-ordered" }],
    })
    expect(sr.SalesReturnID).toBeGreaterThan(0)
    const srDetails = await backend.invoke("salesReturn:getDetails", sr.SalesReturnID)
    expect(srDetails.lines).toHaveLength(1)
    expect(srDetails.lines[0].ProductId).toBe(lubProd.Id)

    // Inspect & Approve -> auto-generates Credit Note
    const inspected = await backend.invoke("salesReturn:inspectAndApprove", {
      SalesReturnID: sr.SalesReturnID,
      InspectedBy: "QA",
      ApprovedBy: "Manager",
      lines: [
        {
          SalesReturnLineID: srDetails.lines[0].SalesReturnLineID,
          Condition: "NEW_UNUSED",
          Disposition: "RESTOCK_SALEABLE",
          approved: true,
        },
      ],
    })
    expect(inspected.StatusCode).toBe("APPROVED")

    // Transfer back to saleable storage
    await backend.invoke("salesReturn:transferToSaleable", {
      SalesReturnID: sr.SalesReturnID,
      ReleasedBy: "Warehouse",
    })

    stockAfterDel = await backend.invoke("productStorage:getPaged", { productTypeId: lubType.Id, page: 1, limit: 10 })
    expect(stockAfterDel.items[0].Quantity).toBe(8)
  })

  it("enforces SupportsDag = 1 on DAG creation and verifies unified Reports & RealtimeSync triggers", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customer = (await backend.invoke("customers:getAll"))[0]
    const contractor = (await backend.invoke("contractors:getAll"))[0]
    const loc = (await backend.invoke("storageLocations:getAll"))[0]

    const typesRes = await backend.invoke("productTypes:list", { page: 1, limit: 50 })
    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")
    const tyreProd = (await backend.invoke("products:getPaged", { productTypeId: tyreType.Id, page: 1, limit: 1 })).items[0]

    const nonDagType = await backend.invoke("productTypes:create", {
      code: "WIPER_NO_DAG",
      name: "Wiper Blade",
      defaultUnit: "Pcs",
      trackStock: true,
      trackBatch: false,
      supportsDag: false,
      attributeSchema: [],
    })
    const wiperProd = await backend.invoke("products:create", {
      productTypeId: nonDagType.Id,
      code: "WPR-01",
      name: "Bosch Wiper 20in",
      brand: "Bosch",
      unitPrice: 2500,
      costPrice: 1200,
      maxDiscountPercent: 5,
      attributes: {},
    })

    // 1. DAG rejects product with SupportsDag = 0
    await expect(
      backend.invoke("dag:createWithTyres", {
        CustomerID: customer.CustomerID,
        ContractorID: contractor.ContractorID,
        Date: "2026-12-21",
        Tyres: [
          {
            ProductId: wiperProd.Id,
            StorageLocationID: loc.Id,
            Qty: 1,
            Serials: [{ SerialNumber: "SN-NO-DAG", DAGCost: 1000 }],
          },
        ],
      }),
    ).rejects.toThrow(/does not support DAG/i)

    // 2. DAG succeeds for TYRE product with SupportsDag = 1
    const dagRes = await backend.invoke("dag:createWithTyres", {
      CustomerID: customer.CustomerID,
      ContractorID: contractor.ContractorID,
      Date: "2026-12-21",
      Tyres: [
        {
          ProductId: tyreProd.Id,
          StorageLocationID: loc.Id,
          Qty: 1,
          Serials: [{ SerialNumber: "SN-TYRE-DAG-1", DAGCost: 4500 }],
        },
      ],
    })
    expect(dagRes.dag.ID).toBeGreaterThan(0)
    expect(dagRes.tyres[0].ProductId).toBe(tyreProd.Id)

    // 3. RealtimeSyncState triggers fire for InquiryItems, SOItems, POItems
    const readSyncMap = () => {
      const rows = backend.db.prepare("SELECT EntityKey, Version FROM RealtimeSyncState").all() as Array<{ EntityKey: string; Version: number }>
      return Object.fromEntries(rows.map((r) => [r.EntityKey, r.Version]))
    }
    const syncBefore = readSyncMap()
    const inqVerBefore = syncBefore.inquiry ?? 0
    const soVerBefore = syncBefore.so ?? 0
    const poVerBefore = syncBefore.po ?? 0

    await backend.invoke("productStorage:stockIn", {
      productId: wiperProd.Id,
      locationId: loc.Id,
      quantity: 10,
      expiryDate: "2027-12-31",
      unitCost: 1200,
    })

    await backend.invoke("inquiries:create", {
      CustomerID: customer.CustomerID,
      lightweightReturn: true,
      items: [{ ProductId: wiperProd.Id, Quantity: 2, UnitPrice: 2500, DiscountPercent: 0 }],
    })

    await backend.invoke("so:create", {
      Date: "2026-12-21",
      Category: "unified",
      CustomerID: customer.CustomerID,
      items: [{ ProductId: wiperProd.Id, Quantity: 2, UnitPrice: 2500, DiscountPercent: 0 }],
    })

    await backend.invoke("po:createUnified", {
      Date: "2026-12-21",
      Items: [{ ProductId: wiperProd.Id, Qty: 5, UnitPrice: 1200, DiscountPercent: 0 }],
    })

    const syncAfter = readSyncMap()
    expect(syncAfter.inquiry).toBeGreaterThan(inqVerBefore)
    expect(syncAfter.so).toBeGreaterThan(soVerBefore)
    expect(syncAfter.po).toBeGreaterThan(poVerBefore)

    // 4. Unified Reports with productTypeId filter
    const salesOverview = await backend.invoke("reports:getOverview", {
      preset: "custom",
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      productTypeId: nonDagType.Id,
    })
    expect(salesOverview.summary.channels.unified.netAmount).toBe(5000)
    expect(salesOverview.topProducts.products).toHaveLength(1)
    expect(salesOverview.topProducts.products[0].productCode).toBe("WPR-01")

    const poOverview = await backend.invoke("reports:getPoOverview", {
      preset: "custom",
      fromDate: "2026-12-01",
      toDate: "2026-12-31",
      productTypeId: nonDagType.Id,
    })
    expect(poOverview.summary.netSpend).toBe(6000)
    expect(poOverview.topProducts).toHaveLength(1)

    const valuation = await backend.invoke("reports:getUnifiedStockValuationAndExpiry", {
      productTypeId: nonDagType.Id,
      limit: 10,
    })
    expect(valuation.summary.totalUnits).toBe(10)
    expect(valuation.summary.totalCostValue).toBe(12000)
  })
})
