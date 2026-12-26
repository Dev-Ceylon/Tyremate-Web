import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Batched Query IPCs ($name)", ({ getTarget }) => {
  it("matches single-row results for so:getDeliveryProgressBatch and productStorage:listBatchesByStorageIds", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: false })

    const customers = (await backend.invoke("customers:getAll")) as any[]
    const locations = (await backend.invoke("storageLocations:getAll")) as any[]
    const typesRes = (await backend.invoke("productTypes:list", { page: 1, limit: 50 })) as any
    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")

    const prod = (await backend.invoke("products:create", {
      productTypeId: tyreType.Id,
      code: "BAT-BATCH-1",
      name: "Batch Test Tyre",
      brand: "TestBrand",
      sellingPrice: 12000,
      costPrice: 9000,
      attributes: { size: "195/65 R15" },
    })) as any

    const s1 = (await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: locations[0].Id,
      quantity: 5,
      dotOrSerial: "1126",
    })) as any

    const s2 = (await backend.invoke("productStorage:stockIn", {
      productId: prod.Id,
      locationId: locations[1].Id,
      quantity: 4,
      dotOrSerial: "2226",
    })) as any

    // Verify productStorage:listBatchesByStorageIds matches listBatches
    const storageIds = [s1.storage.Id, s2.storage.Id]
    const batchMap = (await backend.invoke("productStorage:listBatchesByStorageIds", storageIds, {
      includeEmpty: false,
      limit: 100,
    })) as Record<number, any[]>

    const single1 = (await backend.invoke("productStorage:listBatches", s1.storage.Id, {
      includeEmpty: false,
      page: 1,
      limit: 100,
    })) as any
    const single2 = (await backend.invoke("productStorage:listBatches", s2.storage.Id, {
      includeEmpty: false,
      page: 1,
      limit: 100,
    })) as any

    expect(batchMap[s1.storage.Id]).toEqual(single1.items)
    expect(batchMap[s2.storage.Id]).toEqual(single2.items)
    expect(await backend.invoke("productStorage:listBatchesByStorageIds", [])).toEqual({})

    // Create two unified Sales Orders (one with allocation, one to-order)
    const so1 = (await backend.invoke("so:create", {
      Category: "unified",
      CustomerID: customers[0].CustomerID,
      Date: "2026-12-25",
      items: [
        {
          ProductId: prod.Id,
          Quantity: 2,
          UnitPrice: 12000,
          DiscountPercent: 0,
          Allocations: [{ ProductStorageId: s1.storage.Id, BatchId: s1.batch?.Id ?? null, AllocatedQty: 2 }],
        },
      ],
    })) as any

    const so2 = (await backend.invoke("so:create", {
      Category: "unified",
      CustomerID: customers[0].CustomerID,
      Date: "2026-12-25",
      items: [
        {
          ProductId: prod.Id,
          Quantity: 3,
          UnitPrice: 12000,
          DiscountPercent: 0,
          Allocations: [],
        },
      ],
    })) as any

    const progressMap = (await backend.invoke("so:getDeliveryProgressBatch", [so1.SoID, so2.SoID, 999999])) as Record<
      number,
      any
    >

    const p1 = await backend.invoke("so:getDeliveryProgress", so1.SoID)
    const p2 = await backend.invoke("so:getDeliveryProgress", so2.SoID)

    expect(progressMap[so1.SoID]).toEqual(p1)
    expect(progressMap[so2.SoID]).toEqual(p2)
    expect(progressMap[999999]).toBeNull()
    expect(await backend.invoke("so:getDeliveryProgressBatch", [])).toEqual({})
  })
})
