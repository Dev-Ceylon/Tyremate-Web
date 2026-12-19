import { beforeEach, describe, expect, it, vi } from "vitest"
import { createRequire } from "node:module"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

const nodeRequire = createRequire(import.meta.url)

async function createTyreSoWithStock(backend: any) {
  const branch = await backend.invoke("branches:create", {
    BranchCode: "BR-QB-01",
    BranchName: "Query Budget Branch",
  })
  const locationTypes = await backend.invoke("storageLocationTypes:getAll")
  const defaultType = locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]
  const location = await backend.invoke("storageLocations:create", {
    LocationCode: "LOC-QB-01",
    LocationName: "QB Bay",
    BranchId: branch.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 100,
  })

  const customer = await backend.invoke("customers:create", {
    CustomerCode: "CUST-QB-01",
    Name: "Query Budget Customer",
    Phone: "+94770000000",
    Address: "Colombo",
  })
  const tyre = await backend.invoke("tyres:create", {
    Brand: "Michelin",
    Size: "205/55R16",
    Pattern: "Primacy",
    PurchasedPrice: 10000,
    MRP_WithVAT: 15000,
    ActualSellingPrice: 15000,
  })

  await backend.invoke("storageManagers:create", {
    TyreId: tyre.Id,
    Qty: 5,
    LocationID: location.Id,
    DOT: "0126",
  })

  const soResult = await backend.invoke("so:createWithAutoPO", {
    Date: "2026-12-14",
    Category: "tyre",
    CustomerID: customer.CustomerID,
    IsAdminApproved: 1,
    IsCompleted: 0,
    Lines: [
      {
        TyreID: tyre.Id,
        Price: 15000,
        MRP_WithVAT: 15000,
        Discount: 0,
        NeedToOrderQty: 0,
        Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2, TakeNowQty: 2 }],
      },
    ],
  })

  return { soId: soResult.so.SoID, soResult, tyreId: tyre.Id }
}

describe("SO write query budget / side effects", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("makeAPayment returns order, matches fresh read, and avoids allocate side effect in write snapshots", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    const { soId } = await createTyreSoWithStock(backend)

    const poService = nodeRequire("../../backend/packages/services/poService")
    const allocateSpy = vi.spyOn(poService, "allocateArrivedStockToSo")

    const result = await backend.invoke("so:makeAPayment", soId, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 30000,
        BalanceToReturn: 0,
      },
    })

    expect(result.success).toBe(true)
    expect(result.order).toBeDefined()
    expect(result.order.SoID).toBe(soId)
    expect(result.order.Payments.length).toBeGreaterThan(0)
    expect(result.order.IsPaymentCompleted).toBe(result.isPaymentCompleted)

    const fresh = await backend.invoke("so:getById", soId)
    expect(result.order.SoID).toBe(fresh.SoID)
    expect(result.order.RemainingAmount).toBe(fresh.RemainingAmount)
    expect(result.order.IsPaymentCompleted).toBe(fresh.IsPaymentCompleted)
    expect(result.order.Payments.length).toBe(fresh.Payments.length)

    // write-path snapshots must not trigger arrived-stock allocation
    expect(allocateSpy).not.toHaveBeenCalled()
    // explicit getById should still run (no linked PO in this fixture, so allocation still not expected)
    await backend.invoke("so:getById", soId)
    expect(allocateSpy).not.toHaveBeenCalled()
  })

  it("releases gate pass after full payment for a previously unpaid delivery", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    const { soId } = await createTyreSoWithStock(backend)

    // createWithAutoPO take-now creates a delivery; when unpaid it should have no gate pass
    const before = await backend.invoke("so:getDeliveries", soId)
    expect(before.length).toBeGreaterThan(0)
    // At least one delivery should be pending gate pass before full payment (or may be null)
    const hadUnissued = before.some((d: any) => !d.GatePassNo)

    await backend.invoke("so:makeAPayment", soId, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 30000,
        BalanceToReturn: 0,
      },
    })

    const deliveries = await backend.invoke("so:getDeliveries", soId)
    expect(deliveries.length).toBeGreaterThan(0)
    // After full payment, gate pass should be issuable/issued for pending deliveries
    if (hadUnissued) {
      expect(deliveries.some((d: any) => d.GatePassNo)).toBe(true)
    } else {
      // If already issued by business rules, that's also acceptable; just ensure deliveries exist.
      expect(deliveries.length).toBe(before.length)
    }
  })

  it("batches inquiry discount lookups and preserves missing-product error", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-QB-02",
      Name: "Inquiry Batch Customer",
      Phone: "+94770000001",
    })

    const tyre1 = await backend.invoke("tyres:create", { Brand: "B1", Size: "1", Pattern: "P1", DiscountOffered: 10, ActualSellingPrice: 1000 })
    const tyre2 = await backend.invoke("tyres:create", { Brand: "B2", Size: "2", Pattern: "P2", DiscountOffered: 10, ActualSellingPrice: 1000 })
    const tyre3 = await backend.invoke("tyres:create", { Brand: "B3", Size: "3", Pattern: "P3", DiscountOffered: 10, ActualSellingPrice: 1000 })

    const tyreRepo = nodeRequire("../../backend/packages/repositories/tyreRepository")
    const getTyreByIdSpy = vi.spyOn(tyreRepo, "getTyreById")
    const getTyresByIdsSpy = vi.spyOn(tyreRepo, "getTyresByIds")

    const created = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-20",
      tyres: [
        { TyreID: tyre1.Id, Price: 1000, Discount: 5, Qty: 1 },
        { TyreID: tyre2.Id, Price: 1000, Discount: 5, Qty: 1 },
        { TyreID: tyre3.Id, Price: 1000, Discount: 5, Qty: 1 },
      ],
    })
    expect(created.InquiryID).toBeDefined()
    expect(getTyresByIdsSpy).toHaveBeenCalled()
    // batched path should not call single-row lookup for each line
    expect(getTyreByIdSpy).not.toHaveBeenCalled()

    await expect(
      backend.invoke("inquiries:create", {
        Category: "tyre",
        CustomerID: customer.CustomerID,
        ReminderDate: "2026-12-21",
        tyres: [{ TyreID: 999999, Price: 1000, Discount: 5, Qty: 1 }],
      }),
    ).rejects.toThrow("Tyre not found on line 1")
  })
})
