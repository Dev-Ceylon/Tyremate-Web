import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Unified Purchase Orders, GRN & Supplier Payables ($name)", ({ getTarget }) => {
  it("runs PO -> Approve -> GRN -> Stock Batch -> SO Backorder Allocation -> Supplier Payables", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customers = await backend.invoke("customers:getAll")
    const customer = customers[0]
    const suppliers = await backend.invoke("suppliers:getAll")
    const supplier = suppliers[0]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]

    // 1. Custom Product Type with TrackBatch & TrackExpiry
    const lubType = await backend.invoke("productTypes:create", {
      code: "LUBRICANT_PO",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      trackExpiry: true,
      attributeSchema: [{ key: "viscosity", label: "Viscosity", type: "text", required: true, searchable: true }],
    })

    const lubProd = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "LUB-PO1",
      name: "Castrol Edge 5W-40",
      brand: "Castrol",
      model: "Edge",
      unitPrice: 6000,
      costPrice: 4000,
      maxDiscountPercent: 10,
      attributes: { viscosity: "5W-40" },
    })

    // 2. Create a Unified Sales Order needing 5 units via PO (not yet in stock)
    const so = await backend.invoke("so:create", {
      Date: "2026-12-21",
      Category: "unified",
      CustomerID: customer.CustomerID,
      items: [
        {
          ProductId: lubProd.Id,
          Quantity: 5,
          UnitPrice: 6000,
          DiscountPercent: 0,
        },
      ],
    })
    expect(so.SoID).toBeGreaterThan(0)

    // 3. Create Unified PO linked to the SO
    const po = await backend.invoke("po:createUnified", {
      SoID: so.SoID,
      Date: "2026-12-21",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: lubProd.Id,
          Qty: 5,
          UnitPrice: 4200,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [
            {
              SupplierId: supplier.SupplierID,
              Qty: 5,
              UnitCost: 4200,
              ExpectedDeliveryDate: "2026-12-25",
            },
          ],
        },
      ],
    })
    expect(po.ID).toBeGreaterThan(0)
    expect(po.Category).toBe("unified")
    expect(po.Items).toHaveLength(1)
    expect(po.isStoragesAllocated).toBe(true)

    const poItemSupplierId = po.Items[0].Suppliers[0].Id

    // 4. Approve supplier allocation -> transitions PO & item to ARRIVING
    await backend.invoke("po:updateItemSupplierApproval", poItemSupplierId, true)

    const pendingPaged = await backend.invoke("goodsReceipts:getPendingPaged", {
      POID: po.ID,
      ProductTypeId: lubType.Id,
      page: 1,
      limit: 10,
    })
    expect(pendingPaged.items).toHaveLength(1)
    expect(pendingPaged.items[0].POItemSupplierId).toBe(poItemSupplierId)
    expect(pendingPaged.items[0].TrackBatch).toBe(1)
    expect(pendingPaged.items[0].TrackExpiry).toBe(1)

    // 5. Post GRN with BatchCode, ManufactureDate, ExpiryDate
    const grn = await backend.invoke("goodsReceipts:post", {
      POID: po.ID,
      POItemSupplierId: poItemSupplierId,
      Category: "unified",
      ReceiptDate: "2026-12-21",
      DeliveryNoteNumber: "DN-UNIFIED-001",
      DispatchedQty: 5,
      DamagedQty: 0,
      Batches: [
        {
          BatchCode: "LOT-2026-A",
          DotOrSerial: "LOT-2026-A",
          ManufactureDate: "2026-06-01",
          ExpiryDate: "2028-06-01",
          ReceivedQty: 5,
          AcceptedQty: 5,
        },
      ],
    })
    expect(grn.ID).toBeGreaterThan(0)
    expect(grn.AcceptedQty).toBe(5)

    // 6. Verify Stock + Batch + Reservation for linked SO + ProductSupplier.LastCostPrice
    const stockPaged = await backend.invoke("productStorage:getPaged", {
      productTypeId: lubType.Id,
      page: 1,
      limit: 10,
    })
    expect(stockPaged.items).toHaveLength(1)
    expect(stockPaged.items[0].Quantity).toBe(5)
    expect(stockPaged.items[0].ReservedQuantity).toBe(5)

    const batches = await backend.invoke("productStorage:listBatches", stockPaged.items[0].Id, { page: 1, limit: 10 })
    expect(batches.items).toHaveLength(1)
    expect(batches.items[0].BatchCode).toBe("LOT-2026-A")
    expect(batches.items[0].ManufactureDate).toBe("2026-06-01")
    expect(batches.items[0].ExpiryDate).toBe("2028-06-01")
    expect(batches.items[0].UnitCost).toBe(4200)

    const supplierLinks = await backend.invoke("productSuppliers:listByProduct", lubProd.Id, { page: 1, limit: 10 })
    expect(supplierLinks.items).toHaveLength(1)
    expect(supplierLinks.items[0].LastCostPrice).toBe(4200)

    const updatedSo = await backend.invoke("so:getById", so.SoID)
    expect(updatedSo.items[0].Allocations).toHaveLength(1)
    expect(updatedSo.items[0].Allocations[0].AllocatedQty).toBe(5)

    const updatedPo = await backend.invoke("po:getById", po.ID)
    expect(updatedPo.StatusCode).toBe("cmp")

    // 7. Verify Supplier Payables (Unbilled GRN -> Create Bill)
    const unbilled = await backend.invoke("supplierPayables:getUnbilledGrns", { poId: po.ID })
    expect(unbilled).toHaveLength(1)
    expect(unbilled[0].EstimatedAmount).toBe(21000)

    const bill = await backend.invoke("supplierPayables:createBillFromGrn", {
      GoodsReceiptID: grn.ID,
      SupplierInvoiceNumber: "SINV-5001",
      BillDate: "2026-12-21",
    })
    expect(bill.ID).toBeGreaterThan(0)
    expect(bill.TotalAmount).toBe(21000)
    expect(bill.Lines).toHaveLength(1)
    expect(bill.Lines[0].Description).toContain("Castrol Edge 5W-40")
  })

  it("supports non-batch product types (TrackBatch = 0) and paginated PO list", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supplier = suppliers[0]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]

    const valveType = await backend.invoke("productTypes:create", {
      code: "VALVE_NO_BATCH",
      name: "Valve Stem",
      defaultUnit: "Pcs",
      trackStock: true,
      trackBatch: false,
      trackExpiry: false,
      attributeSchema: [],
    })

    const valveProd = await backend.invoke("products:create", {
      productTypeId: valveType.Id,
      code: "VLV-01",
      name: "Brass Valve Stem",
      brand: "Generic",
      unitPrice: 350,
      costPrice: 180,
      maxDiscountPercent: 5,
      attributes: {},
    })

    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-21",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: valveProd.Id,
          Qty: 20,
          UnitPrice: 180,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [{ SupplierId: supplier.SupplierID, Qty: 20 }],
        },
      ],
    })

    const supplierAllocId = po.Items[0].Suppliers[0].Id
    await backend.invoke("po:updateItemSupplierApproval", supplierAllocId, true)

    const grn = await backend.invoke("goodsReceipts:post", {
      POID: po.ID,
      POItemSupplierId: supplierAllocId,
      Category: "unified",
      ReceiptDate: "2026-12-21",
      DispatchedQty: 20,
      ReceivedQty: 20,
      AcceptedQty: 20,
      DamagedQty: 0,
    })
    expect(grn.AcceptedQty).toBe(20)

    const pagedPos = await backend.invoke("po:getPaged", {
      category: "unified",
      productTypeId: valveType.Id,
      page: 1,
      limit: 10,
    })
    expect(pagedPos.items).toHaveLength(1)
    expect(pagedPos.items[0].ID).toBe(po.ID)
  })

  it("allows creating a unified PO with duplicate ProductId rows", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supplier = suppliers[0]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc1 = locations[0]
    const loc2 = locations[1] ?? locations[0]

    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]
    expect(prod).toBeDefined()

    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: false,
      Items: [
        {
          ProductId: prod.Id,
          Qty: 5,
          UnitPrice: 1000,
          DiscountPercent: 0,
          LocationId: loc1.Id,
          Suppliers: [{ SupplierId: supplier.SupplierID, Qty: 5 }],
        },
        {
          ProductId: prod.Id,
          Qty: 3,
          UnitPrice: 1200,
          DiscountPercent: 5,
          LocationId: loc2.Id,
          Suppliers: [{ SupplierId: supplier.SupplierID, Qty: 3 }],
        },
      ],
    })

    expect(po.ID).toBeGreaterThan(0)
    expect(po.Items).toHaveLength(2)
    expect(po.Items[0].ProductId).toBe(prod.Id)
    expect(po.Items[1].ProductId).toBe(prod.Id)
    expect(po.Items[0].Qty).toBe(5)
    expect(po.Items[1].Qty).toBe(3)
  })

  it("reassigns a rejected supplier allocation to a new supplier or the same supplier", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supA = suppliers[0]
    const supB = suppliers[1]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 2 })
    const prod1 = products.items[0]
    const prod2 = products.items[1]

    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: prod1.Id,
          Qty: 6,
          UnitPrice: 1000,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [{ SupplierId: supA.SupplierID, Qty: 6 }],
        },
        {
          ProductId: prod2.Id,
          Qty: 4,
          UnitPrice: 2000,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [{ SupplierId: supA.SupplierID, Qty: 4 }],
        },
      ],
    })

    const alloc1Id = po.Items[0].Suppliers[0].Id
    const alloc2Id = po.Items[1].Suppliers[0].Id

    // Cannot reassign before rejection
    await expect(
      backend.invoke("po:reassignItemSupplier", alloc1Id, {
        SupplierId: supB.SupplierID,
        Qty: 6,
        UnitCost: 950,
      }),
    ).rejects.toThrow(/Only rejected supplier allocations/i)

    // Reject both supplier allocations
    await backend.invoke("po:updateItemSupplierApproval", alloc1Id, false)
    await backend.invoke("po:updateItemSupplierApproval", alloc2Id, false)

    // Line 1: Reassign to a DIFFERENT supplier (supB)
    const afterNewSup = await backend.invoke("po:reassignItemSupplier", alloc1Id, {
      SupplierId: supB.SupplierID,
      Qty: 6,
      UnitCost: 950,
      ExpectedDeliveryDate: "2026-12-28",
    })
    const line1Suppliers = afterNewSup.Items[0].Suppliers
    expect(line1Suppliers).toHaveLength(2)
    expect(line1Suppliers[0].IsApproved).toBe(0)
    expect(line1Suppliers[1].SupplierId).toBe(supB.SupplierID)
    expect(line1Suppliers[1].IsApproved).toBeNull()
    expect(line1Suppliers[1].UnitCost).toBe(950)
    expect(afterNewSup.Items[0].UnitPrice).toBe(950)

    // Cannot reassign a second time when active qty already covers line qty
    await expect(
      backend.invoke("po:reassignItemSupplier", alloc1Id, {
        SupplierId: supB.SupplierID,
        Qty: 1,
        UnitCost: 950,
      }),
    ).rejects.toThrow(/exceeds the line item quantity/i)

    // Line 2: Reassign to the EXACT SAME supplier (supA) with updated cost
    const afterSameSup = await backend.invoke("po:reassignItemSupplier", alloc2Id, {
      SupplierId: supA.SupplierID,
      Qty: 4,
      UnitCost: 1900,
      ExpectedDeliveryDate: "2026-12-29",
    })
    const line2Suppliers = afterSameSup.Items[1].Suppliers
    expect(line2Suppliers).toHaveLength(2)
    expect(line2Suppliers[0].IsApproved).toBe(0)
    expect(line2Suppliers[1].SupplierId).toBe(supA.SupplierID)
    expect(line2Suppliers[1].IsApproved).toBeNull()
    expect(line2Suppliers[1].UnitCost).toBe(1900)

    // Approve both reassigned allocations -> PO moves to arriving
    await backend.invoke("po:updateItemSupplierApproval", line1Suppliers[1].Id, true)
    await backend.invoke("po:updateItemSupplierApproval", line2Suppliers[1].Id, true)
    const updatedPo = await backend.invoke("po:getById", po.ID)
    expect(updatedPo.StatusCode).toBe("arr")
  })

  it("enforces setting delivery date only after supplier approval", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supplier = suppliers[0]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 1 })
    const prod = products.items[0]

    // 1. Even if ExpectedDeliveryDate is sent on create, pending allocation starts with null
    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: prod.Id,
          Qty: 5,
          UnitPrice: 1000,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [
            {
              SupplierId: supplier.SupplierID,
              Qty: 5,
              ExpectedDeliveryDate: "2026-12-25",
            },
          ],
        },
      ],
    })

    const allocId = po.Items[0].Suppliers[0].Id
    expect(po.Items[0].Suppliers[0].ExpectedDeliveryDate).toBeNull()

    // 2. Setting delivery date while pending must fail
    await expect(
      backend.invoke("po:updateItemSupplierDeliveryDates", allocId, {
        ExpectedDeliveryDate: "2026-12-30",
      }),
    ).rejects.toThrow(/after the supplier has approved/i)

    // 3. Approve supplier -> setting delivery date succeeds
    await backend.invoke("po:updateItemSupplierApproval", allocId, true)
    const updatedAlloc = await backend.invoke("po:updateItemSupplierDeliveryDates", allocId, {
      ExpectedDeliveryDate: "2026-12-30",
    })
    expect(updatedAlloc.ExpectedDeliveryDate).toBe("2026-12-30")
  })

  it("supports updating and deleting a unified PO with lifecycle locks", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supA = suppliers[0]
    const supB = suppliers[1]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]
    const products = await backend.invoke("products:getPaged", { page: 1, limit: 2 })
    const prod1 = products.items[0]
    const prod2 = products.items[1]

    // Create Pending PO without location
    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: false,
      Items: [
        {
          ProductId: prod1.Id,
          Qty: 5,
          UnitPrice: 1000,
          DiscountPercent: 0,
          Suppliers: [{ SupplierId: supA.SupplierID, Qty: 5 }],
        },
      ],
    })

    // Update PO while Pending: change qty/price/supplier/add second line + location
    const updated = await backend.invoke("po:updateUnified", po.ID, {
      Date: "2026-12-23",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: prod2.Id,
          Qty: 8,
          UnitPrice: 1500,
          DiscountPercent: 10,
          LocationId: loc.Id,
          Suppliers: [{ SupplierId: supB.SupplierID, Qty: 8 }],
        },
      ],
    })
    expect(updated.Items).toHaveLength(1)
    expect(updated.Items[0].ProductId).toBe(prod2.Id)
    expect(updated.Items[0].Qty).toBe(8)
    expect(updated.Items[0].AllocatedLocationId).toBe(loc.Id)
    expect(updated.Items[0].Suppliers[0].SupplierId).toBe(supB.SupplierID)

    // Delete PO while Pending succeeds
    await backend.invoke("po:delete", po.ID)
    await expect(backend.invoke("po:getById", po.ID)).rejects.toThrow(/PO not found/i)

    // Create another PO, approve supplier -> moves to 'arr', then delete must fail
    const po2 = await backend.invoke("po:createUnified", {
      Date: "2026-12-23",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: prod1.Id,
          Qty: 3,
          UnitPrice: 900,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [{ SupplierId: supA.SupplierID, Qty: 3 }],
        },
      ],
    })
    await backend.invoke("po:updateItemSupplierApproval", po2.Items[0].Suppliers[0].Id, true)
    await expect(backend.invoke("po:delete", po2.ID)).rejects.toThrow()
  })

  it("allocates item locations after approval and enforces product-type compatibility", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supplier = suppliers[0]
    const typesRes = await backend.invoke("productTypes:list", { activeOnly: true })
    const types = Array.isArray(typesRes) ? typesRes : typesRes.items || []
    const batteryType = types.find((t: any) => t.Code === "BATTERY")
    const tyreType = types.find((t: any) => t.Code === "TYRE")
    expect(batteryType).toBeDefined()
    expect(tyreType).toBeDefined()

    const existingLocs = await backend.invoke("storageLocations:getAll")
    const branchId = existingLocs[0].BranchId

    const tyreOnlyLoc = await backend.invoke("storageLocations:create", {
      LocationCode: "TYRE-ONLY-TEST",
      LocationName: "Tyre Only Bay",
      BranchId: branchId,
      LocationTypeId: 1,
      Capacity: 100,
      AllowedProductTypeId: tyreType.Id,
    })
    const batteryLoc = await backend.invoke("storageLocations:create", {
      LocationCode: "BAT-ONLY-TEST",
      LocationName: "Battery Bay",
      BranchId: branchId,
      LocationTypeId: 1,
      Capacity: 100,
      AllowedProductTypeId: batteryType.Id,
    })

    const batteryProducts = await backend.invoke("products:getPaged", {
      productTypeId: batteryType.Id,
      page: 1,
      limit: 1,
    })
    const batteryProd = batteryProducts.items[0]

    // Create PO without location, then approve supplier (-> status 'arr')
    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: batteryProd.Id,
          Qty: 4,
          UnitPrice: 20000,
          DiscountPercent: 0,
          Suppliers: [{ SupplierId: supplier.SupplierID, Qty: 4 }],
        },
      ],
    })
    const itemId = po.Items[0].Id
    await backend.invoke("po:updateItemSupplierApproval", po.Items[0].Suppliers[0].Id, true)

    // Wrong product-type location must fail
    await expect(
      backend.invoke("po:allocateItemLocations", [
        { POId: po.ID, POItemId: itemId, LocationId: tyreOnlyLoc.Id },
      ]),
    ).rejects.toThrow(/does not accept product type/i)

    // Valid location succeeds even after approval ('arr')
    await backend.invoke("po:allocateItemLocations", [
      { POId: po.ID, POItemId: itemId, LocationId: batteryLoc.Id },
    ])
    const refreshed = await backend.invoke("po:getById", po.ID)
    expect(refreshed.Items[0].AllocatedLocationId).toBe(batteryLoc.Id)
    expect(refreshed.Items[0].StatusCode).toBe("arr")

    // Pending GRN with Category: "battery" must include this unified battery PO item
    const pendingBatteryGrns = await backend.invoke("goodsReceipts:getPending", {
      Category: "battery",
      POID: po.ID,
    })
    expect(pendingBatteryGrns).toHaveLength(1)
    expect(pendingBatteryGrns[0].ProductTypeCode).toBe("BATTERY")
  })

  it("handles multi-supplier split and partial GRN completion", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const suppliers = await backend.invoke("suppliers:getAll")
    const supA = suppliers[0]
    const supB = suppliers[1]
    const locations = await backend.invoke("storageLocations:getAll")
    const loc = locations[0]

    const valveType = await backend.invoke("productTypes:create", {
      code: "SPLIT_PART",
      name: "Split Part",
      defaultUnit: "Pcs",
      trackStock: true,
      trackBatch: false,
      trackExpiry: false,
      attributeSchema: [],
    })
    const prod = await backend.invoke("products:create", {
      productTypeId: valveType.Id,
      code: "SPL-01",
      name: "Split Valve",
      brand: "Generic",
      unitPrice: 500,
      costPrice: 250,
      maxDiscountPercent: 5,
      attributes: {},
    })

    const po = await backend.invoke("po:createUnified", {
      Date: "2026-12-22",
      IsAdminApproved: true,
      Items: [
        {
          ProductId: prod.Id,
          Qty: 10,
          UnitPrice: 250,
          DiscountPercent: 0,
          LocationId: loc.Id,
          Suppliers: [
            { SupplierId: supA.SupplierID, Qty: 6 },
            { SupplierId: supB.SupplierID, Qty: 4 },
          ],
        },
      ],
    })

    const allocA = po.Items[0].Suppliers[0].Id
    const allocB = po.Items[0].Suppliers[1].Id
    await backend.invoke("po:updateItemSupplierApproval", allocA, true)
    await backend.invoke("po:updateItemSupplierApproval", allocB, true)

    // Receive Supplier A (6/6) -> PO should still be 'arr' because Supplier B (4) is pending
    await backend.invoke("goodsReceipts:post", {
      POID: po.ID,
      POItemSupplierId: allocA,
      Category: "unified",
      ReceiptDate: "2026-12-22",
      DispatchedQty: 6,
      ReceivedQty: 6,
      AcceptedQty: 6,
      DamagedQty: 0,
    })

    const midPo = await backend.invoke("po:getById", po.ID)
    expect(midPo.StatusCode).toBe("arr")
    const remainingPending = await backend.invoke("goodsReceipts:getPending", { POID: po.ID })
    expect(remainingPending).toHaveLength(1)
    expect(remainingPending[0].POItemSupplierId).toBe(allocB)
    expect(remainingPending[0].PendingQty).toBe(4)

    // Receive Supplier B (4/4) -> PO moves to 'cmp'
    await backend.invoke("goodsReceipts:post", {
      POID: po.ID,
      POItemSupplierId: allocB,
      Category: "unified",
      ReceiptDate: "2026-12-22",
      DispatchedQty: 4,
      ReceivedQty: 4,
      AcceptedQty: 4,
      DamagedQty: 0,
    })

    const finalPo = await backend.invoke("po:getById", po.ID)
    expect(finalPo.StatusCode).toBe("cmp")
  })
})
