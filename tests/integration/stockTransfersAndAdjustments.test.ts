import { beforeEach, describe, expect, it } from "vitest"
import { createRequire } from "node:module"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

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
