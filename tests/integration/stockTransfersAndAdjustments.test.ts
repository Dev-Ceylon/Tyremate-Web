import { beforeEach, describe, expect, it } from "vitest"
import { createRequire } from "node:module"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"
import { buildStockTransferPrintData } from "../../src/features/stock-transfer/services/stockTransferPrintService"

const nodeRequire = createRequire(import.meta.url)

describe("Phase 1 — Stock Transfer & Adjustment Schema, Constants & Repositories", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("seeds transfer & adjustment storage sources, generates sequential document numbers, and supports Tyre & Battery repository CRUD", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    // 1. Verify StorageSourceM seeds & resolved runtime IDs
    const {
      STORAGE_SOURCE_CODES,
      STORAGE_SOURCE_IDS,
      getStorageSourceIdByCode,
    } = nodeRequire("../../backend/packages/constants/storageSourceConstants")

    expect(STORAGE_SOURCE_CODES.TRANSFER).toBe("transfer")
    expect(STORAGE_SOURCE_CODES.ADJUSTMENT).toBe("adjustment")
    expect(STORAGE_SOURCE_IDS.TRANSFER).toBeGreaterThan(0)
    expect(STORAGE_SOURCE_IDS.ADJUSTMENT).toBeGreaterThan(0)
    expect(getStorageSourceIdByCode("transfer")).toBe(STORAGE_SOURCE_IDS.TRANSFER)
    expect(getStorageSourceIdByCode("adjustment")).toBe(STORAGE_SOURCE_IDS.ADJUSTMENT)

    // 2. Verify atomic document counters
    const counterRepo = nodeRequire("../../backend/packages/repositories/stockDocumentCounterRepository")
    expect(counterRepo.nextDocumentNumber("STN", 2026)).toBe("STN-2026-00001")
    expect(counterRepo.nextDocumentNumber("STN", 2026)).toBe("STN-2026-00002")
    expect(counterRepo.nextDocumentNumber("ADJ", 2026)).toBe("ADJ-2026-00001")
    expect(counterRepo.nextDocumentNumber("STN", 2027)).toBe("STN-2027-00001")

    // 3. Seed Branches, Tyre & Battery Locations, Tyre & Battery master rows
    const branchHO = await backend.invoke("branches:create", {
      BranchCode: "BR-ST-HO",
      BranchName: "Head Office Warehouse",
    })
    const branchColombo = await backend.invoke("branches:create", {
      BranchCode: "BR-ST-CMB",
      BranchName: "Colombo Branch",
    })

    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType =
      locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]

    const tyreLocHO = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-ST-T-HO",
      LocationName: "HO Tyre Rack",
      BranchId: branchHO.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 200,
    })
    const tyreLocCMB = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-ST-T-CMB",
      LocationName: "Colombo Tyre Rack",
      BranchId: branchColombo.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 100,
    })

    const batteryLocHO = await backend.invoke("batteryLocations:create", {
      LocationCode: "LOC-ST-B-HO",
      LocationName: "HO Battery Rack",
      BranchId: branchHO.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 150,
    })
    const batteryLocCMB = await backend.invoke("batteryLocations:create", {
      LocationCode: "LOC-ST-B-CMB",
      LocationName: "Colombo Battery Rack",
      BranchId: branchColombo.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 80,
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "205/55R16",
      Pattern: "Primacy 4",
      PurchasedPrice: 22000,
      ActualSellingPrice: 30000,
      MRP_WithVAT: 30000,
      DiscountOffered: 10,
    })
    const battery = await backend.invoke("batteries:create", {
      Brand: "Amaron",
      Model: "Flo 45Ah",
      Series: "Flo",
      Voltage: "12V",
      Capacity: "45Ah",
      Technology: "MF",
      Application: "Automotive",
      WarrantyMonths: 24,
      PurchasedPrice: 15000,
      ActualSellingPrice: 21000,
      MRP_WithVAT: 21000,
      DiscountOffered: 10,
    })

    // 4. StockTransferRepository: create Tyre transfer & Battery transfer and verify joins + summary
    const transferRepo = nodeRequire("../../backend/packages/repositories/stockTransferRepository")
    const tyreTransferId = transferRepo.createTransfer({
      TransferNo: "STN-2026-00010",
      Category: "tyre",
      FromBranchID: branchHO.Id,
      ToBranchID: branchColombo.Id,
      FromLocationID: tyreLocHO.Id,
      ToLocationID: tyreLocCMB.Id,
      Status: "DRAFT",
      TransferDate: "2026-12-06",
      VehicleNo: "WP-CAB-4421",
      DriverName: "Kamal",
      Notes: "Weekly Colombo replenishment",
      CreatedBy: "admin",
    })
    const tyreLineId = transferRepo.createTransferLine({
      TransferID: tyreTransferId,
      TyreID: tyre.Id,
      DOT: "2426",
      RequestedQty: 10,
      DispatchedQty: 0,
      UnitCost: 22000,
    })

    transferRepo.markTransferDispatched(tyreTransferId, {
      dispatchedBy: "admin",
      dispatchedAt: "2026-12-06 10:00:00",
    })
    transferRepo.updateTransferLineDispatched(tyreLineId, 10)

    const fetchedTyreTransfer = transferRepo.getTransferById(tyreTransferId)
    expect(fetchedTyreTransfer.TransferNo).toBe("STN-2026-00010")
    expect(fetchedTyreTransfer.Status).toBe("IN_TRANSIT")
    expect(fetchedTyreTransfer.FromBranchName).toBe("Head Office Warehouse")
    expect(fetchedTyreTransfer.ToBranchName).toBe("Colombo Branch")
    expect(fetchedTyreTransfer.FromLocationName).toBe("HO Tyre Rack")
    expect(fetchedTyreTransfer.ToLocationName).toBe("Colombo Tyre Rack")
    expect(fetchedTyreTransfer.Lines).toHaveLength(1)
    expect(fetchedTyreTransfer.Lines[0].TyreBrand).toBe("Michelin")
    expect(fetchedTyreTransfer.Lines[0].DOT).toBe("2426")

    const batTransferId = transferRepo.createTransfer({
      TransferNo: "STN-2026-00011",
      Category: "battery",
      FromBranchID: branchHO.Id,
      ToBranchID: branchColombo.Id,
      FromLocationID: batteryLocHO.Id,
      ToLocationID: batteryLocCMB.Id,
      Status: "DRAFT",
      TransferDate: "2026-12-06",
      CreatedBy: "admin",
    })
    transferRepo.createTransferLine({
      TransferID: batTransferId,
      BatteryID: battery.Id,
      BatchCode: "AMR-2026-B9",
      MfgDate: "2026-01-10",
      ExpiryDate: "2028-01-10",
      RequestedQty: 6,
      UnitCost: 15000,
    })

    const fetchedBatTransfer = transferRepo.getTransferById(batTransferId)
    expect(fetchedBatTransfer.FromLocationName).toBe("HO Battery Rack")
    expect(fetchedBatTransfer.ToLocationName).toBe("Colombo Battery Rack")
    expect(fetchedBatTransfer.Lines[0].BatteryBrand).toBe("Amaron")
    expect(fetchedBatTransfer.Lines[0].BatchCode).toBe("AMR-2026-B9")

    const transferSummary = transferRepo.getTransferSummary()
    expect(transferSummary.totalCount).toBe(2)
    expect(transferSummary.inTransitCount).toBe(1)
    expect(transferSummary.draftCount).toBe(1)
    expect(transferSummary.inTransitUnits).toBe(10)
    expect(transferSummary.inTransitValue).toBe(220000)

    // 5. StockAdjustmentRepository: create shrinkage & surplus adjustments and verify valuation summary
    const adjRepo = nodeRequire("../../backend/packages/repositories/stockAdjustmentRepository")
    const damageAdjId = adjRepo.createAdjustment({
      AdjustmentNo: "ADJ-2026-00010",
      Category: "tyre",
      BranchID: branchHO.Id,
      LocationID: tyreLocHO.Id,
      ReasonCode: "DAMAGED",
      Status: "APPROVED",
      AdjustmentDate: "2026-12-06",
      Notes: "Forklift puncture on 2 tyres",
      TotalValueImpact: -44000,
      RequestedBy: "admin",
      ApprovedBy: "admin",
      ApprovedAt: "2026-12-06 11:00:00",
    })
    adjRepo.createAdjustmentLine({
      AdjustmentID: damageAdjId,
      TyreID: tyre.Id,
      DOT: "2426",
      SystemQtyBefore: 20,
      AdjustmentQty: -2,
      SystemQtyAfter: 18,
      UnitCost: 22000,
      LineValueImpact: -44000,
    })

    const foundAdjId = adjRepo.createAdjustment({
      AdjustmentNo: "ADJ-2026-00011",
      Category: "battery",
      BranchID: branchColombo.Id,
      LocationID: batteryLocCMB.Id,
      ReasonCode: "FOUND",
      Status: "APPROVED",
      AdjustmentDate: "2026-12-06",
      Notes: "Cycle count found 1 extra battery",
      TotalValueImpact: 15000,
      RequestedBy: "admin",
      ApprovedBy: "admin",
      ApprovedAt: "2026-12-06 11:30:00",
    })
    adjRepo.createAdjustmentLine({
      AdjustmentID: foundAdjId,
      BatteryID: battery.Id,
      BatchCode: "AMR-2026-B9",
      SystemQtyBefore: 5,
      AdjustmentQty: 1,
      SystemQtyAfter: 6,
      UnitCost: 15000,
      LineValueImpact: 15000,
    })

    const fetchedAdj = adjRepo.getAdjustmentById(damageAdjId)
    expect(fetchedAdj.LocationName).toBe("HO Tyre Rack")
    expect(fetchedAdj.Lines[0].TyreBrand).toBe("Michelin")

    const adjSummary = adjRepo.getAdjustmentSummary()
    expect(adjSummary.approvedCount).toBe(2)
    expect(adjSummary.approvedShrinkageValue).toBe(44000)
    expect(adjSummary.approvedGainValue).toBe(15000)
    expect(adjSummary.netApprovedImpact).toBe(-29000)
    expect(adjSummary.byReason).toHaveLength(2)

    // 6. CHECK constraints reject zero-delta adjustment line & invalid reason code
    expect(() =>
      adjRepo.createAdjustmentLine({
        AdjustmentID: damageAdjId,
        TyreID: tyre.Id,
        SystemQtyBefore: 10,
        AdjustmentQty: 0,
        SystemQtyAfter: 10,
        UnitCost: 22000,
        LineValueImpact: 0,
      }),
    ).toThrow(/CHECK constraint/i)

    expect(() =>
      adjRepo.createAdjustment({
        AdjustmentNo: "ADJ-2026-99999",
        Category: "tyre",
        BranchID: branchHO.Id,
        LocationID: tyreLocHO.Id,
        ReasonCode: "INVALID_REASON",
        Status: "PENDING",
        AdjustmentDate: "2026-12-06",
        Notes: "Invalid test",
      }),
    ).toThrow(/CHECK constraint/i)
  })
})

async function seedTransferBranchesAndStock(backend: any) {
  const branchHO = await backend.invoke("branches:create", {
    BranchCode: "BR-TR-HO",
    BranchName: "Kandy Head Office",
  })
  const branchCMB = await backend.invoke("branches:create", {
    BranchCode: "BR-TR-CMB",
    BranchName: "Colombo Branch",
  })

  const locationTypes = await backend.invoke("storageLocationTypes:getAll")
  const defaultType =
    locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]

  const tyreLocHO = await backend.invoke("storageLocations:create", {
    LocationCode: "KAN-TYRE-01",
    LocationName: "Kandy Main Tyre Warehouse",
    BranchId: branchHO.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 200,
  })
  const tyreLocCMB = await backend.invoke("storageLocations:create", {
    LocationCode: "CMB-TYRE-01",
    LocationName: "Colombo Showroom Tyre Rack",
    BranchId: branchCMB.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 150,
  })

  const batteryLocHO = await backend.invoke("batteryLocations:create", {
    LocationCode: "KAN-BAT-01",
    LocationName: "Kandy Main Battery Store",
    BranchId: branchHO.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 150,
  })
  const batteryLocCMB = await backend.invoke("batteryLocations:create", {
    LocationCode: "CMB-BAT-01",
    LocationName: "Colombo Battery Store",
    BranchId: branchCMB.Id,
    LocationTypeId: defaultType.Id,
    Capacity: 100,
  })

  const tyre = await backend.invoke("tyres:create", {
    Brand: "Michelin",
    Size: "205/55R16",
    Pattern: "Primacy 4",
    PurchasedPrice: 22000,
    ActualSellingPrice: 30000,
    MRP_WithVAT: 30000,
    DiscountOffered: 10,
  })
  const createdTyreLot = await backend.invoke("storageManagers:create", {
    TyreId: tyre.Id,
    LocationID: tyreLocHO.Id,
    Qty: 20,
  })
  backend.db
    .prepare("INSERT INTO StorageManagerBatch (StorageManagerID, DOT, Qty, CreatedBy) VALUES (?, ?, ?, ?)")
    .run(createdTyreLot.Id, "2426", 20, "admin")

  const battery = await backend.invoke("batteries:create", {
    Brand: "Amaron",
    Model: "Hi-Life 45Ah",
    Series: "Hi-Life",
    Voltage: "12V",
    Capacity: "45Ah",
    Technology: "MF",
    Application: "Automotive",
    WarrantyMonths: 24,
    PurchasedPrice: 15000,
    ActualSellingPrice: 21000,
    MRP_WithVAT: 21000,
    DiscountOffered: 10,
  })
  await backend.invoke("batteryStorageManagers:create", {
    BatteryId: battery.Id,
    LocationID: batteryLocHO.Id,
    Qty: 10,
    BatchCode: "AMR-2026-X1",
    MfgDate: "2026-01-01",
    ExpiryDate: "2028-01-01",
  })

  return { branchHO, branchCMB, tyreLocHO, tyreLocCMB, batteryLocHO, batteryLocCMB, tyre, battery }
}

describe("Phase 2 — Stock Transfer Engine (Dispatch, In-Transit, Receive, Variance & Printable STN)", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("transfers Tyres DRAFT -> IN_TRANSIT -> RECEIVED with exact DOT & source/destination lot integrity", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyreLocHO, tyreLocCMB, tyre } = await seedTransferBranchesAndStock(backend)

    const lots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lots).toHaveLength(1)
    expect(lots[0].AvailableQty).toBe(20)
    expect(lots[0].DOT).toBe("2426")
    expect(lots[0].UnitCost).toBe(22000)

    // Validation: same source & destination rejected
    await expect(
      backend.invoke("stockTransfer:create", {
        Category: "tyre",
        FromLocationID: tyreLocHO.Id,
        ToLocationID: tyreLocHO.Id,
        Lines: [{ SourceBatchID: lots[0].BatchID, RequestedQty: 5 }],
      }),
    ).rejects.toThrow(/must be different/i)

    // Validation: requesting more than available rejected
    await expect(
      backend.invoke("stockTransfer:create", {
        Category: "tyre",
        FromLocationID: tyreLocHO.Id,
        ToLocationID: tyreLocCMB.Id,
        Lines: [{ SourceBatchID: lots[0].BatchID, RequestedQty: 25 }],
      }),
    ).rejects.toThrow(/exceeds available stock/i)

    // 1. Create DRAFT STN for 8 tyres
    const draft = await backend.invoke("stockTransfer:create", {
      Category: "tyre",
      FromLocationID: tyreLocHO.Id,
      ToLocationID: tyreLocCMB.Id,
      TransferDate: "2026-12-06",
      VehicleNo: "CP-LL-9012",
      DriverName: "Nimal",
      Notes: "Colombo showroom restock",
      Lines: [{ SourceBatchID: lots[0].BatchID, RequestedQty: 8 }],
    })
    expect(draft.TransferNo).toBe("STN-2026-00001")
    expect(draft.Status).toBe("DRAFT")

    // Source lot untouched while DRAFT
    const lotsWhileDraft = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsWhileDraft[0].AvailableQty).toBe(20)

    // 2. Dispatch -> deducts 8 from HO (20 -> 12), moves to IN_TRANSIT
    const dispatched = await backend.invoke("stockTransfer:dispatch", draft.ID, {})
    expect(dispatched.Status).toBe("IN_TRANSIT")
    expect(dispatched.TotalDispatchedQty).toBe(8)

    const lotsAfterDispatch = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsAfterDispatch[0].AvailableQty).toBe(12)

    const summaryInTransit = await backend.invoke("stockTransfer:getSummary")
    expect(summaryInTransit.inTransitCount).toBe(1)
    expect(summaryInTransit.inTransitUnits).toBe(8)

    // 3. Receive full 8 at Colombo -> creates destination lot + DOT batch with SourceType = 'transfer'
    const received = await backend.invoke("stockTransfer:receive", draft.ID, {})
    expect(received.Status).toBe("RECEIVED")
    expect(received.TotalReceivedQty).toBe(8)
    expect(received.TotalVarianceQty).toBe(0)
    expect(received.Lines[0].DestinationStorageManagerID).toBeGreaterThan(0)
    expect(received.Lines[0].DestinationBatchID).toBeGreaterThan(0)

    const cmbLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocCMB.Id,
    })
    expect(cmbLots).toHaveLength(1)
    expect(cmbLots[0].ItemID).toBe(tyre.Id)
    expect(cmbLots[0].AvailableQty).toBe(8)
    expect(cmbLots[0].DOT).toBe("2426")

    const destRow = backend.db
      .prepare(
        `SELECT sm.SourceId, ss.SourceCode
         FROM StorageManager sm
         INNER JOIN StorageSourceM ss ON ss.Id = sm.SourceTypeId
         WHERE sm.Id = ?`,
      )
      .get(received.Lines[0].DestinationStorageManagerID)
    expect(destRow.SourceCode).toBe("transfer")
    expect(destRow.SourceId).toBe(draft.ID)
  })

  it("transfers Batteries with immediate dispatch, enforces partial-receipt variance reason, preserves Batch/Expiry, and renders STN template + CSV", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { batteryLocHO, batteryLocCMB, battery } = await seedTransferBranchesAndStock(backend)

    const lots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "battery",
      locationId: batteryLocHO.Id,
    })
    expect(lots).toHaveLength(1)
    expect(lots[0].AvailableQty).toBe(10)
    expect(lots[0].BatchCode).toBe("AMR-2026-X1")
    expect(lots[0].ExpiryDate).toBe("2028-01-01")

    // Create & dispatch immediately (6 units: HO 10 -> 4)
    const inTransit = await backend.invoke("stockTransfer:create", {
      Category: "battery",
      FromLocationID: batteryLocHO.Id,
      ToLocationID: batteryLocCMB.Id,
      TransferDate: "2026-12-06",
      VehicleNo: "WP-BA-3310",
      DriverName: "Sunil",
      dispatchImmediately: true,
      Lines: [{ SourceBatchID: lots[0].BatchID, RequestedQty: 6 }],
    })
    expect(inTransit.Status).toBe("IN_TRANSIT")
    expect(inTransit.TotalDispatchedQty).toBe(6)

    const hoAfter = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "battery",
      locationId: batteryLocHO.Id,
    })
    expect(hoAfter[0].AvailableQty).toBe(4)

    // Partial receipt (5 of 6) WITHOUT variance reason must fail
    await expect(
      backend.invoke("stockTransfer:receive", inTransit.ID, {
        Lines: [{ LineID: inTransit.Lines[0].ID, ReceivedQty: 5 }],
      }),
    ).rejects.toThrow(/variance reason/i)

    // Partial receipt WITH variance reason succeeds -> PARTIAL_RECEIVED, dest gets 5 with exact Batch/Expiry
    const partial = await backend.invoke("stockTransfer:receive", inTransit.ID, {
      Lines: [
        {
          LineID: inTransit.Lines[0].ID,
          ReceivedQty: 5,
          VarianceReason: "1 battery casing cracked during unloading",
        },
      ],
    })
    expect(partial.Status).toBe("PARTIAL_RECEIVED")
    expect(partial.TotalReceivedQty).toBe(5)
    expect(partial.TotalVarianceQty).toBe(1)

    const cmbLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "battery",
      locationId: batteryLocCMB.Id,
    })
    expect(cmbLots).toHaveLength(1)
    expect(cmbLots[0].ItemID).toBe(battery.Id)
    expect(cmbLots[0].AvailableQty).toBe(5)
    expect(cmbLots[0].BatchCode).toBe("AMR-2026-X1")
    expect(cmbLots[0].MfgDate).toBe("2026-01-01")
    expect(cmbLots[0].ExpiryDate).toBe("2028-01-01")

    // CSV Export verification
    const csv = await backend.invoke("stockTransfer:exportCsv", { category: "battery" })
    expect(csv.filename).toContain("stock-transfers-")
    expect(csv.csvContent).toContain(partial.TransferNo)
    expect(csv.csvContent).toContain("PARTIAL_RECEIVED")
    expect(csv.csvContent).toContain("Batteries")

    // Printable STN HTML template rendering verification
    const printTemplateService = nodeRequire("../../backend/apps/electron/services/PrintTemplateService")
    const renderedHtml: string = printTemplateService.render(
      "stock-transfer-note.html",
      buildStockTransferPrintData(partial),
    )
    expect(renderedHtml).toContain("Stock Transfer Note")
    expect(renderedHtml).toContain(partial.TransferNo)
    expect(renderedHtml).toContain("AMR-2026-X1")
    expect(renderedHtml).toContain("Kandy Head Office")
    expect(renderedHtml).toContain("Colombo Branch")
    expect(renderedHtml).not.toMatch(/{{|}}/)
  })

  it("restores exact source stock when cancelling an IN_TRANSIT transfer and enforces cancellation reason", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyreLocHO, tyreLocCMB } = await seedTransferBranchesAndStock(backend)
    const lots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })

    const inTransit = await backend.invoke("stockTransfer:create", {
      Category: "tyre",
      FromLocationID: tyreLocHO.Id,
      ToLocationID: tyreLocCMB.Id,
      dispatchImmediately: true,
      Lines: [{ SourceBatchID: lots[0].BatchID, RequestedQty: 5 }],
    })

    const afterDispatch = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(afterDispatch[0].AvailableQty).toBe(15)

    // Missing reason rejected
    await expect(
      backend.invoke("stockTransfer:cancel", inTransit.ID, { reason: "" }),
    ).rejects.toThrow(/cancellation reason/i)

    // Admin cancel with reason restores HO stock 15 -> 20
    const cancelled = await backend.invoke("stockTransfer:cancel", inTransit.ID, {
      reason: "Delivery vehicle broke down; stock returned to HO",
    })
    expect(cancelled.Status).toBe("CANCELLED")

    const afterCancel = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(afterCancel[0].AvailableQty).toBe(20)
  })
})

describe("Phase 3 — Audited Stock Adjustments Engine (Stock-Take, Damage, Expiry & Shrinkage)", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("handles Tyre physical count PENDING -> APPROVED, Battery EXPIRED autoApprove, positive FOUND new lot, summary & CSV", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyreLocHO, tyreLocCMB, batteryLocHO, tyre } = await seedTransferBranchesAndStock(backend)

    const tyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    const batLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "battery",
      locationId: batteryLocHO.Id,
    })

    // Validation: empty notes rejected
    await expect(
      backend.invoke("stockAdjustment:create", {
        Category: "tyre",
        LocationID: tyreLocHO.Id,
        ReasonCode: "DAMAGED",
        Notes: " ",
        Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -1 }],
      }),
    ).rejects.toThrow(/notes/i)

    // 1. Tyre physical stock-take: system has 20, counted 17 -> delta -3, value -66,000 (PENDING)
    const pendingAdj = await backend.invoke("stockAdjustment:create", {
      Category: "tyre",
      LocationID: tyreLocHO.Id,
      ReasonCode: "STOCK_TAKE",
      AdjustmentDate: "2026-12-06",
      ReferenceNo: "COUNT-DEC-01",
      Notes: "Monthly Kandy rack cycle count",
      Lines: [{ BatchID: tyreLots[0].BatchID, CountedQty: 17 }],
    })
    expect(pendingAdj.AdjustmentNo).toBe("ADJ-2026-00001")
    expect(pendingAdj.Status).toBe("PENDING")
    expect(pendingAdj.TotalValueImpact).toBe(-66000)
    expect(pendingAdj.Lines[0].AdjustmentQty).toBe(-3)

    // Stock unchanged while PENDING
    const lotsWhilePending = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsWhilePending[0].AvailableQty).toBe(20)

    // Approve -> stock drops 20 -> 17
    const approvedAdj = await backend.invoke("stockAdjustment:approve", pendingAdj.ID, {
      reviewNote: "Verified against physical count sheet",
    })
    expect(approvedAdj.Status).toBe("APPROVED")
    expect(approvedAdj.Lines[0].SystemQtyBefore).toBe(20)
    expect(approvedAdj.Lines[0].SystemQtyAfter).toBe(17)

    const lotsAfterApprove = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsAfterApprove[0].AvailableQty).toBe(17)

    // 2. Battery EXPIRED write-off with autoApprove: true (-2 x 15,000 = -30,000)
    const expiredAdj = await backend.invoke("stockAdjustment:create", {
      Category: "battery",
      LocationID: batteryLocHO.Id,
      ReasonCode: "EXPIRED",
      AdjustmentDate: "2026-12-06",
      Notes: "2 batteries failed load test and expired",
      autoApprove: true,
      Lines: [{ BatchID: batLots[0].BatchID, AdjustmentQty: -2 }],
    })
    expect(expiredAdj.Status).toBe("APPROVED")
    expect(expiredAdj.TotalValueImpact).toBe(-30000)

    const batLotsAfter = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "battery",
      locationId: batteryLocHO.Id,
    })
    expect(batLotsAfter[0].AvailableQty).toBe(8)

    // 3. Positive FOUND new-lot adjustment at Colombo (+3 tyres DOT 1026 = +66,000)
    const foundAdj = await backend.invoke("stockAdjustment:create", {
      Category: "tyre",
      LocationID: tyreLocCMB.Id,
      ReasonCode: "FOUND",
      AdjustmentDate: "2026-12-06",
      Notes: "Unrecorded tyres found on upper mezzanine",
      autoApprove: true,
      Lines: [{ TyreID: tyre.Id, DOT: "1026", AdjustmentQty: 3 }],
    })
    expect(foundAdj.Status).toBe("APPROVED")
    expect(foundAdj.TotalValueImpact).toBe(66000)
    expect(foundAdj.Lines[0].StorageManagerID).toBeGreaterThan(0)
    expect(foundAdj.Lines[0].BatchID).toBeGreaterThan(0)

    const cmbLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocCMB.Id,
    })
    expect(cmbLots).toHaveLength(1)
    expect(cmbLots[0].AvailableQty).toBe(3)
    expect(cmbLots[0].DOT).toBe("1026")

    const adjLotSource = backend.db
      .prepare(
        `SELECT sm.SourceId, ss.SourceCode
         FROM StorageManager sm
         INNER JOIN StorageSourceM ss ON ss.Id = sm.SourceTypeId
         WHERE sm.Id = ?`,
      )
      .get(foundAdj.Lines[0].StorageManagerID)
    expect(adjLotSource.SourceCode).toBe("adjustment")
    expect(adjLotSource.SourceId).toBe(foundAdj.ID)

    // 4. Valuation Summary & CSV export
    const summary = await backend.invoke("stockAdjustment:getSummary")
    expect(summary.approvedCount).toBe(3)
    expect(summary.approvedShrinkageValue).toBe(96000) // 66,000 + 30,000
    expect(summary.approvedGainValue).toBe(66000)
    expect(summary.netApprovedImpact).toBe(-30000)
    expect(summary.byReason).toHaveLength(3)

    const csv = await backend.invoke("stockAdjustment:exportCsv")
    expect(csv.filename).toContain("stock-adjustments-")
    expect(csv.csvContent).toContain("ADJ-2026-00001")
    expect(csv.csvContent).toContain("Physical Stock-Take Variance")
    expect(csv.csvContent).toContain("-66000.00")
  })

  it("leaves stock untouched on rejection and blocks approval if live stock dropped below negative delta", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyreLocHO, tyreLocCMB } = await seedTransferBranchesAndStock(backend)
    const tyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })

    // 1. Rejection flow
    const toReject = await backend.invoke("stockAdjustment:create", {
      Category: "tyre",
      LocationID: tyreLocHO.Id,
      ReasonCode: "DAMAGED",
      Notes: "Suspected sidewall scratch",
      Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -4 }],
    })

    // Missing rejection reason rejected
    await expect(
      backend.invoke("stockAdjustment:reject", toReject.ID, { reviewNote: "" }),
    ).rejects.toThrow(/rejection reason/i)

    const rejected = await backend.invoke("stockAdjustment:reject", toReject.ID, {
      reviewNote: "Tyres inspected and confirmed saleable",
    })
    expect(rejected.Status).toBe("REJECTED")

    const lotsAfterReject = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsAfterReject[0].AvailableQty).toBe(20)

    // 2. Stale-stock guard: submit -15 while 20 exist, then dispatch 8 via transfer (12 left) -> approval must abort!
    const largeLoss = await backend.invoke("stockAdjustment:create", {
      Category: "tyre",
      LocationID: tyreLocHO.Id,
      ReasonCode: "LOSS_THEFT",
      Notes: "Audit discrepancy under review",
      Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -15 }],
    })

    await backend.invoke("stockTransfer:create", {
      Category: "tyre",
      FromLocationID: tyreLocHO.Id,
      ToLocationID: tyreLocCMB.Id,
      dispatchImmediately: true,
      Lines: [{ SourceBatchID: tyreLots[0].BatchID, RequestedQty: 8 }],
    })

    await expect(
      backend.invoke("stockAdjustment:approve", largeLoss.ID, { reviewNote: "Approving stale delta" }),
    ).rejects.toThrow(/Insufficient live DOT batch stock/i)

    // Stock remains cleanly at 12 (never negative) and adjustment stays PENDING
    const lotsAfterAbort = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(lotsAfterAbort[0].AvailableQty).toBe(12)

    const stillPending = await backend.invoke("stockAdjustment:getById", largeLoss.ID)
    expect(stillPending.Status).toBe("PENDING")
  })
})

describe("Phase 6 — RBAC Enforcement & Native vs sql.js Engine Parity", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("enforces inventory.manage and violations.approve RBAC across cashier, storekeeper, and admin roles", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { tyreLocHO, tyreLocCMB } = await seedTransferBranchesAndStock(backend)
    const tyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })

    // 1. Cashier (role 3: inventory.view only) can read but cannot mutate
    await backend.invoke("admin:createUser", {
      username: "cashier_inv",
      displayName: "Cashier Viewer",
      password: "Password123!",
      roleIds: [3],
    })
    await backend.invoke("auth:clearUser")
    await backend.login("cashier_inv", "Password123!")

    await expect(backend.invoke("stockTransfer:getAll")).resolves.toEqual([])
    await expect(backend.invoke("stockAdjustment:getAll")).resolves.toEqual([])
    await expect(
      backend.invoke("stockTransfer:create", {
        Category: "tyre",
        FromLocationID: tyreLocHO.Id,
        ToLocationID: tyreLocCMB.Id,
        Lines: [{ SourceBatchID: tyreLots[0].BatchID, RequestedQty: 2 }],
      }),
    ).rejects.toThrow(/inventory\.manage/i)
    await expect(
      backend.invoke("stockAdjustment:create", {
        Category: "tyre",
        LocationID: tyreLocHO.Id,
        ReasonCode: "DAMAGED",
        Notes: "Cashier attempt",
        Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -1 }],
      }),
    ).rejects.toThrow(/inventory\.manage/i)

    // 2. Storekeeper (custom role with inventory.view + inventory.manage, NO violations.approve)
    await backend.invoke("auth:clearUser")
    await backend.login("admin", "1234")

    backend.db
      .prepare("INSERT INTO Roles (RoleId, RoleName, Description) VALUES (99, 'Storekeeper', 'Warehouse clerk without approval rights')")
      .run()
    backend.db
      .prepare(
        `INSERT INTO RolePermissions (RoleId, PermissionId)
         SELECT 99, PermissionId FROM Permissions WHERE PermissionKey IN ('inventory.view', 'inventory.manage')`,
      )
      .run()

    await backend.invoke("admin:createUser", {
      username: "storekeeper1",
      displayName: "Warehouse Clerk",
      password: "Password123!",
      roleIds: [99],
    })
    await backend.invoke("auth:clearUser")
    await backend.login("storekeeper1", "Password123!")

    // Storekeeper CAN create & dispatch transfer
    const inTransit = await backend.invoke("stockTransfer:create", {
      Category: "tyre",
      FromLocationID: tyreLocHO.Id,
      ToLocationID: tyreLocCMB.Id,
      dispatchImmediately: true,
      Lines: [{ SourceBatchID: tyreLots[0].BatchID, RequestedQty: 3 }],
    })
    expect(inTransit.Status).toBe("IN_TRANSIT")

    // Storekeeper CANNOT cancel an IN_TRANSIT transfer (requires violations.approve)
    await expect(
      backend.invoke("stockTransfer:cancel", inTransit.ID, {
        reason: "Clerk trying to reverse transit",
      }),
    ).rejects.toThrow(/violations\.approve/i)

    // Storekeeper CAN submit PENDING adjustment, CANNOT autoApprove / approve / reject
    await expect(
      backend.invoke("stockAdjustment:create", {
        Category: "tyre",
        LocationID: tyreLocHO.Id,
        ReasonCode: "DAMAGED",
        Notes: "Clerk trying auto-approve",
        autoApprove: true,
        Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -1 }],
      }),
    ).rejects.toThrow(/violations\.approve/i)

    const pendingAdj = await backend.invoke("stockAdjustment:create", {
      Category: "tyre",
      LocationID: tyreLocHO.Id,
      ReasonCode: "DAMAGED",
      Notes: "Puncture found during racking",
      Lines: [{ BatchID: tyreLots[0].BatchID, AdjustmentQty: -1 }],
    })
    expect(pendingAdj.Status).toBe("PENDING")

    await expect(
      backend.invoke("stockAdjustment:approve", pendingAdj.ID, { reviewNote: "Self approve" }),
    ).rejects.toThrow(/violations\.approve/i)
    await expect(
      backend.invoke("stockAdjustment:reject", pendingAdj.ID, { reviewNote: "Self reject" }),
    ).rejects.toThrow(/violations\.approve/i)

    // 3. Admin logs back in and completes both approvals
    await backend.invoke("auth:clearUser")
    await backend.login("admin", "1234")

    const approved = await backend.invoke("stockAdjustment:approve", pendingAdj.ID, {
      reviewNote: "Verified by Admin",
    })
    expect(approved.Status).toBe("APPROVED")

    const reversed = await backend.invoke("stockTransfer:cancel", inTransit.ID, {
      reason: "Reversed by Admin",
    })
    expect(reversed.Status).toBe("CANCELLED")

    // Final HO stock: 20 - 3 (dispatch) - 1 (damage adj) + 3 (cancel restore) = 19
    const finalLots = await backend.invoke("stockTransfer:getAvailableLots", {
      category: "tyre",
      locationId: tyreLocHO.Id,
    })
    expect(finalLots[0].AvailableQty).toBe(19)
  })

  it("produces identical transfer and adjustment results on native better-sqlite3 and web sql.js", async () => {
    const runFlow = async (backend: any) => {
      await backend.login("admin", "1234")
      const { tyreLocHO, tyreLocCMB, batteryLocHO, batteryLocCMB, tyre } =
        await seedTransferBranchesAndStock(backend)

      const tyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
        category: "tyre",
        locationId: tyreLocHO.Id,
      })
      const batLots = await backend.invoke("stockTransfer:getAvailableLots", {
        category: "battery",
        locationId: batteryLocHO.Id,
      })

      const tyreTr = await backend.invoke("stockTransfer:create", {
        Category: "tyre",
        FromLocationID: tyreLocHO.Id,
        ToLocationID: tyreLocCMB.Id,
        TransferDate: "2026-12-06",
        dispatchImmediately: true,
        Lines: [{ SourceBatchID: tyreLots[0].BatchID, RequestedQty: 5 }],
      })
      const receivedTyreTr = await backend.invoke("stockTransfer:receive", tyreTr.ID, {})

      const batTr = await backend.invoke("stockTransfer:create", {
        Category: "battery",
        FromLocationID: batteryLocHO.Id,
        ToLocationID: batteryLocCMB.Id,
        TransferDate: "2026-12-06",
        dispatchImmediately: true,
        Lines: [{ SourceBatchID: batLots[0].BatchID, RequestedQty: 4 }],
      })
      const partialBatTr = await backend.invoke("stockTransfer:receive", batTr.ID, {
        Lines: [{ LineID: batTr.Lines[0].ID, ReceivedQty: 3, VarianceReason: "1 damaged in transit" }],
      })

      const adj1 = await backend.invoke("stockAdjustment:create", {
        Category: "tyre",
        LocationID: tyreLocHO.Id,
        ReasonCode: "STOCK_TAKE",
        AdjustmentDate: "2026-12-06",
        Notes: "Parity stock count",
        autoApprove: true,
        Lines: [{ BatchID: tyreLots[0].BatchID, CountedQty: 13 }],
      })

      const adj2 = await backend.invoke("stockAdjustment:create", {
        Category: "tyre",
        LocationID: tyreLocCMB.Id,
        ReasonCode: "FOUND",
        AdjustmentDate: "2026-12-06",
        Notes: "Parity found tyre",
        autoApprove: true,
        Lines: [{ TyreID: tyre.Id, DOT: "3026", AdjustmentQty: 2 }],
      })

      const transferSummary = await backend.invoke("stockTransfer:getSummary")
      const adjustmentSummary = await backend.invoke("stockAdjustment:getSummary")
      const hoTyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
        category: "tyre",
        locationId: tyreLocHO.Id,
      })
      const cmbTyreLots = await backend.invoke("stockTransfer:getAvailableLots", {
        category: "tyre",
        locationId: tyreLocCMB.Id,
      })

      return {
        tyreTransferNo: receivedTyreTr.TransferNo,
        tyreTransferStatus: receivedTyreTr.Status,
        batTransferNo: partialBatTr.TransferNo,
        batTransferStatus: partialBatTr.Status,
        batVariance: partialBatTr.TotalVarianceQty,
        adj1No: adj1.AdjustmentNo,
        adj1Impact: adj1.TotalValueImpact,
        adj2No: adj2.AdjustmentNo,
        adj2Impact: adj2.TotalValueImpact,
        transferSummary,
        adjustmentSummary,
        hoTyreQtys: hoTyreLots.map((l: any) => ({ dot: l.DOT, qty: l.AvailableQty })),
        cmbTyreQtys: cmbTyreLots.map((l: any) => ({ dot: l.DOT, qty: l.AvailableQty })),
      }
    }

    resetBackendModules()
    const nativeResult = await runFlow(await bootBackend({ native: new Database(":memory:") }))

    resetBackendModules()
    const sqlJsResult = await runFlow(await bootBackend(await createSqlJsDriver()))

    expect(sqlJsResult).toEqual(nativeResult)
    expect(sqlJsResult.transferSummary.receivedCount).toBe(2) // RECEIVED + PARTIAL_RECEIVED
    expect(sqlJsResult.transferSummary.partialReceivedCount).toBe(1)
    expect(sqlJsResult.adjustmentSummary.netApprovedImpact).toBe(0) // -2 * 22000 + 2 * 22000
    expect(sqlJsResult.hoTyreQtys).toEqual([{ dot: "2426", qty: 13 }])
    expect(sqlJsResult.cmbTyreQtys).toHaveLength(2)
  })
})
