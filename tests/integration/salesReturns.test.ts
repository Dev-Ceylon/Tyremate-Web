import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("Tyre & Battery Sales Returns, Quarantine, Restock, and Credit Notes", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("handles Battery Return end-to-end: quarantine -> inspection -> restock to battery storage -> discounted credit note -> multi-step partial return & rejection", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    // 1. Setup branch, battery location, customer, battery, and 10 units of battery stock
    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-RET-BAT",
      BranchName: "Battery Return Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType =
      locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]

    const batteryLocation = await backend.invoke("batteryLocations:create", {
      LocationCode: "LOC-RET-BAT",
      LocationName: "Battery Main Rack",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 100,
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-RET-BAT",
      Name: "Power Fleet Lanka",
      Phone: "+94771119999",
      Address: "10 Battery Rd",
    })

    const battery = await backend.invoke("batteries:create", {
      Brand: "Amaron",
      Model: "PRO-65",
      Voltage: "12V",
      Capacity: "65Ah",
      Technology: "MF",
      Application: "Automotive",
      ActualSellingPrice: 20000,
    })

    const lot = await backend.invoke("batteryStorageManagers:create", {
      BatteryId: battery.Id,
      LocationID: batteryLocation.Id,
      Qty: 10,
      BatchCode: "BAT-RET-2026A",
      MfgDate: "2026-01-10",
      ExpiryDate: "2028-01-10",
    })
    const initialBatches = await backend.invoke("batteryStorageManagers:getBatchesByBatteryId", battery.Id)
    const initialBatch = initialBatches[0]

    // 2. Create & deliver Battery SO (4 units @ Rs. 20,000 with 10% discount -> Rs. 18,000 net each)
    const soResult = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-01",
      Category: "battery",
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 1,
      Lines: [
        {
          BatteryID: battery.Id,
          Price: 20000,
          Discount: 10,
          Qty: 4,
          NeedToOrderQty: 0,
          TakeNowQty: 4,
          Allocations: [
            {
              StorageManagerID: lot.Id,
              StorageManagerBatchID: initialBatch.Id,
              Qty: 4,
              TakeNowQty: 4,
            },
          ],
        },
      ],
    })
    const soId = soResult.so.SoID
    const deliveryId = soResult.delivery.ID

    // Generate delivery invoice so auto-credit note triggers on approval
    const invoice = await backend.invoke("invoice:generateFromDelivery", deliveryId)
    expect(invoice.InvoiceID).toBeDefined()

    // Verify battery stock drained from 10 to 6
    const stockAfterSale = await backend.invoke("batteryStorageManagers:getByBatteryId", battery.Id)
    const totalStockAfterSale = stockAfterSale.reduce((sum: number, l: any) => sum + Number(l.Qty), 0)
    expect(totalStockAfterSale).toBe(6)

    // 3. Fetch battery SO line & allocations
    const fetchedSo = await backend.invoke("so:getById", soId)
    expect(fetchedSo.Category).toBe("battery")
    expect(fetchedSo.Batteries.length).toBe(1)
    const soBattery = fetchedSo.Batteries[0]
    expect(soBattery.returnedQty).toBe(0)

    const allocations = await backend.invoke("so:getAllocationsBySoBatteryId", soBattery.ID)
    expect(allocations.length).toBe(1)
    expect(allocations[0].BatchCode).toBe("BAT-RET-2026A")
    expect(allocations[0].ReturnedQty).toBe(0)

    // 4. Create Partial Battery Return #1 (1 unit) -> enters quarantine
    const return1 = await backend.invoke("salesReturn:createRequest", {
      soId,
      returnType: "UNUSED",
      notes: "Customer ordered 1 extra battery",
      lines: [
        {
          soBatteryId: soBattery.ID,
          returnedQty: 1,
          unitPrice: soBattery.Price,
          discount: soBattery.Discount,
          returnReason: "Excess quantity",
          batteryAllocationId: allocations[0].AllocationID,
          batteryStorageManagerId: allocations[0].BatteryStorageManagerID,
          batteryStorageManagerBatchId: allocations[0].BatteryStorageManagerBatchID,
        },
      ],
    })
    expect(return1.SalesReturnID).toBeDefined()
    expect(return1.Category).toBe("battery")
    expect(return1.StatusCode).toBe("RECEIVED_IN_QUARANTINE")

    // Verify saleable battery stock is STILL 6 (NOT increased while in quarantine!)
    const stockInQuarantine = await backend.invoke("batteryStorageManagers:getByBatteryId", battery.Id)
    expect(stockInQuarantine.reduce((sum: number, l: any) => sum + Number(l.Qty), 0)).toBe(6)

    // Verify NO double-counting: returnedQty on SO line & allocation is exactly 1 (out of 4)
    const soAfterReturn1 = await backend.invoke("so:getById", soId)
    expect(soAfterReturn1.Batteries[0].returnedQty).toBe(1)
    expect(soAfterReturn1.Batteries[0].reTurnCompleted).toBe(0)
    const allocsAfterReturn1 = await backend.invoke("so:getAllocationsBySoBatteryId", soBattery.ID)
    expect(allocsAfterReturn1[0].ReturnedQty).toBe(1)

    // 5. Inspect & approve Return #1 as NEW_UNUSED / RESTOCK_SALEABLE
    const detailsBeforeInspect = await backend.invoke("salesReturn:getDetails", return1.SalesReturnID)
    expect(detailsBeforeInspect.lines.length).toBe(1)
    const line1 = detailsBeforeInspect.lines[0]
    expect(line1.BatteryID).toBe(battery.Id)
    expect(line1.BatteryModel).toBe("PRO-65")
    expect(line1.BatchCode).toBe("BAT-RET-2026A")
    expect(line1.Discount).toBe(10)
    expect(line1.LineAmount).toBe(18000)

    await backend.invoke("salesReturn:inspectAndApprove", {
      salesReturnId: return1.SalesReturnID,
      lines: [
        {
          salesReturnLineId: line1.SalesReturnLineID,
          condition: "NEW_UNUSED",
          disposition: "RESTOCK_SALEABLE",
          inspected: true,
          approved: true,
          inspectionNotes: "Sealed, voltage 12.7V OK",
        },
      ],
    })

    // 6. Transfer approved battery from quarantine back to saleable battery storage
    await backend.invoke("salesReturn:transferToSaleable", {
      salesReturnId: return1.SalesReturnID,
    })

    const stockAfterRestock = await backend.invoke("batteryStorageManagers:getByBatteryId", battery.Id)
    const totalAfterRestock = stockAfterRestock.reduce((sum: number, l: any) => sum + Number(l.Qty), 0)
    expect(totalAfterRestock).toBe(7) // 6 + 1 restocked!

    const batchesAfterRestock = await backend.invoke("batteryStorageManagers:getBatchesByBatteryId", battery.Id)
    expect(batchesAfterRestock.some((b: any) => b.BatchCode === "BAT-RET-2026A" && Number(b.Qty) === 1)).toBe(true)

    // Verify Credit Note auto-generated with DISCOUNTED net amount (18,000, NOT 20,000!)
    const detailsAfterApprove = await backend.invoke("salesReturn:getDetails", return1.SalesReturnID)
    expect(detailsAfterApprove.creditNotes.length).toBe(1)
    expect(detailsAfterApprove.creditNotes[0].TotalAmount).toBe(18000)
    expect(detailsAfterApprove.stockMovements.some((m: any) => m.MovementType === "RECEIVE_SALEABLE")).toBe(true)

    const cnWithLines = await backend.invoke("creditNote:getById", detailsAfterApprove.creditNotes[0].CreditNoteID)
    const cnLines = cnWithLines.Lines
    expect(cnLines.length).toBe(1)
    expect(cnLines[0].BatteryID).toBe(battery.Id)
    expect(cnLines[0].Description).toContain("Amaron")
    expect(cnLines[0].Description).toContain("PRO-65")

    // 7. Create Partial Battery Return #2 (2 units) and REJECT it -> stock unchanged & returnable qty freed!
    const return2 = await backend.invoke("salesReturn:createRequest", {
      soId,
      returnType: "DEFECTIVE",
      notes: "Claims damaged",
      lines: [
        {
          soBatteryId: soBattery.ID,
          returnedQty: 2,
          unitPrice: soBattery.Price,
          discount: soBattery.Discount,
          batteryAllocationId: allocations[0].AllocationID,
          batteryStorageManagerId: allocations[0].BatteryStorageManagerID,
          batteryStorageManagerBatchId: allocations[0].BatteryStorageManagerBatchID,
        },
      ],
    })
    expect(return2.StatusCode).toBe("RECEIVED_IN_QUARANTINE")

    await backend.invoke("salesReturn:reject", {
      salesReturnId: return2.SalesReturnID,
      rejectionReason: "Physical casing impact - customer misuse",
    })

    // Saleable stock must remain 7, and returnedQty on SO must drop back to 1 (only Return #1 counts!)
    const stockAfterReject = await backend.invoke("batteryStorageManagers:getByBatteryId", battery.Id)
    expect(stockAfterReject.reduce((sum: number, l: any) => sum + Number(l.Qty), 0)).toBe(7)

    const soAfterReject = await backend.invoke("so:getById", soId)
    expect(soAfterReject.Batteries[0].returnedQty).toBe(1)
  })

  it("fixes tyre return discount calculation, multi-step partial returns without double-counting, and supplier return disposition", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-RET-TYRE",
      BranchName: "Tyre Return Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType =
      locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]

    const tyreLocation = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-RET-TYRE",
      LocationName: "Tyre Main Bay",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 100,
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-RET-TYRE",
      Name: "Highway Express",
      Phone: "+94772223344",
      Address: "25 Tyre Ave",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "CEAT",
      Size: "195/65R15",
      Pattern: "SecuraDrive",
    })

    const storageLot = await backend.invoke("storageManagers:create", {
      TyreId: tyre.Id,
      LocationID: tyreLocation.Id,
      Qty: 8,
    })
    backend.db
      .prepare("INSERT INTO StorageManagerBatch (StorageManagerID, DOT, Qty) VALUES (?, ?, ?)")
      .run(storageLot.Id, "3525", 8)
    const tyreBatches = backend.db
      .prepare("SELECT * FROM StorageManagerBatch WHERE StorageManagerID = ?")
      .all(storageLot.Id) as any[]
    const tyreBatch = tyreBatches[0]

    // Create Tyre SO: 3 units @ Rs. 25,000 with 10% discount -> Rs. 22,500 net each
    const soResult = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-01",
      Category: "tyre",
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 1,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 25000,
          Discount: 10,
          Qty: 3,
          NeedToOrderQty: 0,
          TakeNowQty: 3,
          Allocations: [
            {
              StorageManagerID: storageLot.Id,
              StorageManagerBatchID: tyreBatch.Id,
              Qty: 3,
              TakeNowQty: 3,
            },
          ],
        },
      ],
    })
    const soId = soResult.so.SoID
    await backend.invoke("invoice:generateFromDelivery", soResult.delivery.ID)

    const fetchedSo = await backend.invoke("so:getById", soId)
    const soTyre = fetchedSo.Tyres[0]
    const allocations = await backend.invoke("so:getAllocationsBySoTyreId", soTyre.ID)
    expect(allocations.length).toBe(1)

    // Partial Tyre Return #1 (qty 1 of 3)
    const ret1 = await backend.invoke("salesReturn:createRequest", {
      soId,
      returnType: "UNUSED",
      lines: [
        {
          soTyreId: soTyre.ID,
          returnedQty: 1,
          unitPrice: soTyre.Price,
          discount: soTyre.Discount,
          allocationId: allocations[0].AllocationID,
          storageManagerId: allocations[0].StorageManagerID,
          storageManagerBatchId: allocations[0].StorageManagerBatchID,
        },
      ],
    })
    expect(ret1.Category).toBe("tyre")

    // Verify NO double-counting: returnedQty MUST be 1 (not 2!), so partial return #2 works!
    const soAfterRet1 = await backend.invoke("so:getById", soId)
    expect(soAfterRet1.Tyres[0].returnedQty).toBe(1)
    expect(soAfterRet1.Tyres[0].reTurnCompleted).toBe(0)

    // Partial Tyre Return #2 (qty 1 of remaining 2)
    const ret2 = await backend.invoke("salesReturn:createRequest", {
      soId,
      returnType: "DEFECTIVE",
      lines: [
        {
          soTyreId: soTyre.ID,
          returnedQty: 1,
          unitPrice: soTyre.Price,
          discount: soTyre.Discount,
          allocationId: allocations[0].AllocationID,
          storageManagerId: allocations[0].StorageManagerID,
          storageManagerBatchId: allocations[0].StorageManagerBatchID,
        },
      ],
    })
    expect(ret2.SalesReturnID).toBeDefined()

    const soAfterRet2 = await backend.invoke("so:getById", soId)
    expect(soAfterRet2.Tyres[0].returnedQty).toBe(2)

    // Approve Return #1 -> RESTOCK_SALEABLE -> verify discounted Credit Note = 22,500 (not 25,000!)
    const det1 = await backend.invoke("salesReturn:getDetails", ret1.SalesReturnID)
    expect(det1.lines[0].Discount).toBe(10)
    expect(det1.lines[0].LineAmount).toBe(22500)

    await backend.invoke("salesReturn:inspectAndApprove", {
      salesReturnId: ret1.SalesReturnID,
      lines: [
        {
          salesReturnLineId: det1.lines[0].SalesReturnLineID,
          condition: "NEW_UNUSED",
          disposition: "RESTOCK_SALEABLE",
          inspected: true,
          approved: true,
        },
      ],
    })
    await backend.invoke("salesReturn:transferToSaleable", { salesReturnId: ret1.SalesReturnID })

    const det1After = await backend.invoke("salesReturn:getDetails", ret1.SalesReturnID)
    expect(det1After.creditNotes[0].TotalAmount).toBe(22500)

    // Approve Return #2 -> RETURN_TO_SUPPLIER -> verify MOVE_TO_SUPPLIER recorded and stock NOT increased
    const det2 = await backend.invoke("salesReturn:getDetails", ret2.SalesReturnID)
    await backend.invoke("salesReturn:inspectAndApprove", {
      salesReturnId: ret2.SalesReturnID,
      lines: [
        {
          salesReturnLineId: det2.lines[0].SalesReturnLineID,
          condition: "DEFECTIVE",
          disposition: "RETURN_TO_SUPPLIER",
          inspected: true,
          approved: true,
        },
      ],
    })
    await backend.invoke("salesReturn:moveToScrapOrSupplier", {
      salesReturnId: ret2.SalesReturnID,
      actionCode: "RETURN_TO_SUPPLIER",
    })

    const det2After = await backend.invoke("salesReturn:getDetails", ret2.SalesReturnID)
    expect(det2After.stockMovements.some((m: any) => m.MovementType === "MOVE_TO_SUPPLIER")).toBe(true)

    // Total tyre stock: started at 8, sold 3 -> 5, restocked 1 from ret1 -> 6 (ret2 went to supplier, not saleable)
    const totalTyreStock = (
      backend.db.prepare("SELECT COALESCE(SUM(Qty), 0) AS qty FROM StorageManager WHERE TyreId = ?").get(tyre.Id) as any
    ).qty
    expect(totalTyreStock).toBe(6)
  })
})
