import { describe, expect, it } from "vitest"
import { createRequire } from "module"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

const require = createRequire(import.meta.url)

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Unified Storage & Stock Operations ($name)", ({ getTarget }) => {
  it("handles location type restriction, FEFO/FIFO batch deduction, reserve/release, adjustments, transfers, and lifecycle monitors", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const typesRes = await backend.invoke("productTypes:list", { page: 1, limit: 50 })
    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")
    const batteryType = typesRes.items.find((t: any) => t.Code === "BATTERY")

    const lubType = await backend.invoke("productTypes:create", {
      code: "LUBRICANT",
      name: "Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      trackExpiry: true,
      attributeSchema: [
        { key: "viscosity", label: "Viscosity", type: "text", required: true, searchable: true },
      ],
    })

    const lubProduct = await backend.invoke("products:create", {
      productTypeId: lubType.Id,
      code: "LUB-500",
      name: "Engine Oil 5W-30",
      brand: "Castrol",
      unitPrice: 5500,
      costPrice: 4200,
      reorderLevel: 5,
      attributes: { viscosity: "5W-30" },
    })

    const batProduct = await backend.invoke("products:create", {
      productTypeId: batteryType.Id,
      code: "BAT-900",
      name: "Test Battery 12V",
      brand: "Amaron",
      unitPrice: 18000,
      costPrice: 14000,
      reorderLevel: 2,
      attributes: { voltage: "12V", capacity: "45Ah" },
    })

    const branches = await backend.invoke("branches:getAll")
    const locations = await backend.invoke("storageLocations:getAll")
    const locA = locations.find((l: any) => l.BranchId === branches[0].Id)
    const locB = locations.find((l: any) => l.BranchId !== branches[0].Id)
    const locTypes = await backend.invoke("storageLocationTypes:getAll")

    // 1. AllowedProductTypeId restriction
    const tyreOnlyLoc = await backend.invoke("storageLocations:create", {
      LocationCode: "TYR-ONLY-1",
      LocationName: "Tyre Only Bay",
      BranchId: branches[0].Id,
      LocationTypeId: locTypes[0].Id,
      Capacity: 50,
      AllowedProductTypeId: tyreType.Id,
    })

    await expect(
      backend.invoke("productStorage:stockIn", {
        productId: lubProduct.Id,
        locationId: tyreOnlyLoc.Id,
        quantity: 5,
      }),
    ).rejects.toThrow(/only accepts product type/)

    // 2. Stock-In two batches with different expiry dates
    const in1 = await backend.invoke("productStorage:stockIn", {
      productId: lubProduct.Id,
      locationId: locA.Id,
      quantity: 4,
      batchCode: "BATCH-LATE",
      expiryDate: "2027-06-01",
      unitCost: 4200,
    })
    const in2 = await backend.invoke("productStorage:stockIn", {
      productId: lubProduct.Id,
      locationId: locA.Id,
      quantity: 6,
      batchCode: "BATCH-EARLY",
      expiryDate: "2027-01-10",
      unitCost: 4100,
    })
    expect(in1.storage.Quantity).toBe(4)
    expect(in2.storage.Quantity).toBe(10)

    // 3. Reserve & Release
    const reserved = await backend.invoke("productStorage:reserve", {
      productId: lubProduct.Id,
      locationId: locA.Id,
      quantity: 3,
    })
    expect(reserved.ReservedQuantity).toBe(3)
    expect(reserved.AvailableQuantity).toBe(7)

    await expect(
      backend.invoke("productStorage:stockOut", {
        productId: lubProduct.Id,
        locationId: locA.Id,
        quantity: 8,
      }),
    ).rejects.toThrow(/Insufficient available stock/)

    const released = await backend.invoke("productStorage:releaseReservation", {
      productId: lubProduct.Id,
      locationId: locA.Id,
      quantity: 3,
    })
    expect(released.ReservedQuantity).toBe(0)

    // 4. FEFO Stock-Out deducts earliest-expiring batch first (BATCH-EARLY has 6, then 1 from BATCH-LATE)
    const outRes = await backend.invoke("productStorage:stockOut", {
      productId: lubProduct.Id,
      locationId: locA.Id,
      quantity: 7,
      strategy: "FEFO",
    })
    expect(outRes.storage.Quantity).toBe(3)
    expect(outRes.deductions).toHaveLength(2)
    expect(outRes.deductions[0].batchCode).toBe("BATCH-EARLY")
    expect(outRes.deductions[0].deductedQty).toBe(6)
    expect(outRes.deductions[1].batchCode).toBe("BATCH-LATE")
    expect(outRes.deductions[1].deductedQty).toBe(1)

    // 5. Batched getByProductIds
    const summaries = await backend.invoke("productStorage:getByProductIds", [lubProduct.Id, batProduct.Id])
    expect(summaries).toHaveLength(2)
    expect(summaries.find((s: any) => s.ProductId === lubProduct.Id).TotalQuantity).toBe(3)
    expect(summaries.find((s: any) => s.ProductId === batProduct.Id).TotalQuantity).toBe(0)

    // 6. Unified Stock Adjustment (autoApprove positive adjustment)
    const adj = await backend.invoke("stockAdjustment:createUnified", {
      LocationID: locA.Id,
      ProductTypeId: lubType.Id,
      ReasonCode: "STOCK_TAKE",
      Notes: "Found extra units during audit",
      autoApprove: true,
      Lines: [
        {
          ProductId: lubProduct.Id,
          AdjustmentQty: 5,
          BatchCode: "BATCH-ADJ",
          ExpiryDate: "2027-02-01",
        },
      ],
    })
    expect(adj.Status).toBe("APPROVED")
    const afterAdj = await backend.invoke("productStorage:getByProductIds", [lubProduct.Id])
    expect(afterAdj[0].TotalQuantity).toBe(8)

    // 7. Unified Stock Transfer (dispatch from locA -> receive at locB)
    const transfer = await backend.invoke("stockTransfer:createUnified", {
      FromLocationID: locA.Id,
      ToLocationID: locB.Id,
      ProductTypeId: lubType.Id,
      Notes: "Transfer to branch B",
      dispatchImmediately: true,
      Lines: [
        {
          ProductId: lubProduct.Id,
          RequestedQty: 3,
          BatchCode: "BATCH-XFER",
          ExpiryDate: "2027-02-01",
        },
      ],
    })
    expect(transfer.Status).toBe("IN_TRANSIT")
    const receivedTransfer = await backend.invoke("stockTransfer:receive", transfer.ID, {})
    expect(receivedTransfer.Status).toBe("RECEIVED")

    const afterXfer = await backend.invoke("productStorage:getByProductIds", [lubProduct.Id])
    expect(afterXfer[0].TotalQuantity).toBe(8)
    expect(afterXfer[0].Locations).toHaveLength(2)

    // 8. Unified Stock Snapshot Paginated
    const snapshot = await backend.invoke("stockSnapshots:getUnifiedPaged", {
      page: 1,
      limit: 10,
      productTypeId: lubType.Id,
      search: "castrol",
    })
    expect(snapshot.total).toBe(1)
    expect(snapshot.items[0].OnHandQty).toBe(8)

    // 9. Unified Lifecycle Monitor (expiry + recharge)
    await backend.invoke("productStorage:stockIn", {
      productId: batProduct.Id,
      locationId: locA.Id,
      quantity: 2,
      batchCode: "BAT-EXP-SOON",
      expiryDate: "2026-12-30",
      lastRechargedDate: "2026-11-01",
    })

    const lifecycleMonitor = require("../../backend/packages/services/notifications/productLifecycleMonitorService")
    const syncRes = lifecycleMonitor.syncProductLifecycleReminders({
      today: "2026-12-21",
      expiryLeadDays: 30,
      rechargeIntervalDays: 30,
    })
    expect(syncRes.createdExpiry).toBeGreaterThanOrEqual(1)
    expect(syncRes.createdRecharge).toBeGreaterThanOrEqual(1)
  })
})
