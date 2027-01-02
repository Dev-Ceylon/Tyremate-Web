import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("POS Register ($name)", ({ getTarget }) => {
  it("supports feature flag gating, barcode lookup, held carts, split-tender checkout, and receipt template", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const allLocs = await backend.invoke("storageLocations:getAll")
    const loc = allLocs[0]
    const loc2 = allLocs[1]

    const catType = await backend.invoke("productTypes:create", {
      code: "POS_ACC",
      name: "Accessories",
      defaultUnit: "Pcs",
      trackStock: true,
      trackBatch: false,
      supportsDag: false,
      attributeSchema: [],
    })

    const prod = await backend.invoke("products:create", {
      productTypeId: catType.Id,
      code: "ACC-01",
      name: "Air Freshener",
      brand: "Little Trees",
      unitPrice: 1200,
      costPrice: 700,
      maxDiscountPercent: 10,
      attributes: {},
    })

    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc.Id,
      quantity: 10,
      unitCost: 700,
    })
    await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: loc2.Id,
      quantity: 5,
      unitCost: 700,
    })

    // 1. Assign & lookup barcode + verify index usage and multi-location stock
    await backend.invoke("pos:setBarcode", prod.Id, "8901234567890")
    const scanned = await backend.invoke("pos:lookupBarcode", "8901234567890", loc.Id)
    expect(scanned.Id).toBe(prod.Id)
    expect(scanned.AvailableQuantity).toBe(10)
    expect(scanned.TotalAvailableQuantity).toBe(15)

    const allLocCatalog = await backend.invoke("pos:getCatalog", {
      search: "Air Freshener",
      locationId: null,
    })
    const catalogProd = allLocCatalog.items.find((i: any) => i.Id === prod.Id)
    expect(catalogProd.AvailableQuantity).toBe(15)
    expect(catalogProd.OnHandQuantity).toBe(15)
    expect(catalogProd.TotalAvailableQuantity).toBe(15)

    const planRows = backend.db
      .prepare("EXPLAIN QUERY PLAN SELECT Id FROM ProductM WHERE Barcode IS NOT NULL AND Barcode != '' AND Barcode = ?")
      .all("8901234567890") as Array<{ detail?: string }>
    expect(planRows.some((r) => String(r.detail || "").includes("idx_product_barcode"))).toBe(true)

    // 2. Hold & list cart
    const held = await backend.invoke("pos:saveHeldCart", {
      locationId: loc.Id,
      label: "Counter 1 Hold",
      items: [
        {
          productId: prod.Id,
          code: prod.Code,
          barcode: "8901234567890",
          name: prod.Name,
          unit: "Pcs",
          unitPrice: 1200,
          maxDiscountPercent: 10,
          quantity: 2,
          discountPercent: 0,
          availableQuantity: 10,
        },
      ],
    })
    expect(held.Id).toBeGreaterThan(0)
    const heldList = await backend.invoke("pos:listHeldCarts", {})
    expect(heldList.length).toBe(1)

    // 3. Split-tender checkout (Card 1000 + Cash 2000 on 2400 total => Change 600)
    const checkout = await backend.invoke("pos:checkout", {
      locationId: loc.Id,
      heldCartId: held.Id,
      date: "2027-01-02",
      items: [{ productId: prod.Id, quantity: 2, unitPrice: 1200, discountPercent: 0 }],
      tenders: [
        { paymentTypeCode: "card", amountTendered: 1000, reference: "AUTH-991" },
        { paymentTypeCode: "csh", amountTendered: 2000 },
      ],
    })

    expect(checkout.netTotal).toBe(2400)
    expect(checkout.changeDue).toBe(600)
    expect(checkout.tenders).toHaveLength(2)
    expect(checkout.so.IsPaymentCompleted).toBe(1)

    // Held cart was cleared & stock reduced to 8
    expect(await backend.invoke("pos:listHeldCarts", {})).toHaveLength(0)
    const afterProd = await backend.invoke("pos:lookupBarcode", "8901234567890", loc.Id)
    expect(afterProd.AvailableQuantity).toBe(8)

    // 4. Receipt template save/load
    const savedTpl = await backend.invoke("pos:saveReceiptTemplate", {
      PaperWidthMm: 58,
      HeaderTitle: "TyreMate Express",
      SubHeader: "Kandy Branch",
      FooterText: "No cash refunds",
      ShowLogo: true,
      ShowTaxBreakdown: false,
      ShowBarcode: true,
      ShowCashier: true,
      ShowCustomer: true,
    })
    expect(savedTpl.PaperWidthMm).toBe(58)
    expect(savedTpl.HeaderTitle).toBe("TyreMate Express")

    // 5. Feature flag toggle disables pos:* IPC channels
    await backend.login("superadmin", "1234")
    await backend.invoke("featureFlags:setFlag", "pos_register", false)
    await expect(backend.invoke("pos:getCatalog", {})).rejects.toThrow(/disabled/i)
    await backend.invoke("featureFlags:setFlag", "pos_register", true)
    const catalogAfter = await backend.invoke("pos:getCatalog", {})
    expect(catalogAfter.items.length).toBeGreaterThan(0)
  })
})
