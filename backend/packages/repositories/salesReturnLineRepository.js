const db = require("../database/connection")

exports.createSalesReturnLine = (line) => {
  const result = db
    .prepare(`
      INSERT INTO SalesReturnLine (
        SalesReturnID,
        SoTyreID,
        TyreID,
        SoBatteryID,
        BatteryID,
        SOItemId,
        ProductId,
        ProductStorageId,
        ProductBatchId,
        SerialNo,
        ReturnedQty,
        UnitPrice,
        Discount,
        LineAmount,
        ReturnReason,
        AllocationID,
        StorageManagerID,
        StorageManagerBatchID,
        BatteryAllocationID,
        BatteryStorageManagerID,
        BatteryStorageManagerBatchID,
        ConditionId,
        DispositionId,
        Inspected,
        Approved,
        InspectionNotes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      line.SalesReturnID,
      line.SoTyreID ?? null,
      line.TyreID ?? null,
      line.SoBatteryID ?? null,
      line.BatteryID ?? null,
      line.SOItemId ?? null,
      line.ProductId ?? null,
      line.ProductStorageId ?? null,
      line.ProductBatchId ?? null,
      line.SerialNo ?? null,
      line.ReturnedQty,
      line.UnitPrice,
      line.Discount ?? 0,
      line.LineAmount,
      line.ReturnReason ?? null,
      line.AllocationID ?? null,
      line.StorageManagerID ?? null,
      line.StorageManagerBatchID ?? null,
      line.BatteryAllocationID ?? null,
      line.BatteryStorageManagerID ?? null,
      line.BatteryStorageManagerBatchID ?? null,
      line.ConditionId ?? null,
      line.DispositionId ?? null,
      line.Inspected ?? 0,
      line.Approved ?? 0,
      line.InspectionNotes ?? null
    )

  return exports.getSalesReturnLineById(result.lastInsertRowid)
}

const SALES_RETURN_LINE_SELECT = `
  SELECT
    srl.*,
    COALESCE(pm.Brand, t.Brand, b.Brand) AS Brand,
    t.Size,
    t.Pattern,
    b.Brand AS BatteryBrand,
    COALESCE(pm.Model, b.Model) AS BatteryModel,
    b.Capacity,
    b.Voltage,
    b.Application,
    b.Technology,
    pm.Code AS ProductCode,
    pm.Name AS ProductName,
    ptm.Code AS ProductTypeCode,
    ptm.Name AS ProductTypeName,
    psb.BatchCode AS ProductBatchCode,
    psb.DotOrSerial AS ProductDotOrSerial,
    psb.ExpiryDate AS ProductExpiryDate,
    smb.DOT,
    bsmb.BatchCode,
    bsmb.ExpiryDate,
    src.ConditionCode,
    src.ConditionName,
    srd.DispositionCode,
    srd.DispositionName
  FROM SalesReturnLine srl
  LEFT JOIN ProductM pm ON pm.Id = srl.ProductId
  LEFT JOIN ProductTypeM ptm ON ptm.Id = pm.ProductTypeId
  LEFT JOIN ProductStorageBatch psb ON psb.Id = srl.ProductBatchId
  LEFT JOIN TyreM t ON t.Id = srl.TyreID
  LEFT JOIN BatteryM b ON b.Id = srl.BatteryID
  LEFT JOIN StorageManagerBatch smb ON smb.Id = srl.StorageManagerBatchID
  LEFT JOIN BatteryStorageManagerBatch bsmb ON bsmb.Id = srl.BatteryStorageManagerBatchID
  LEFT JOIN SalesReturnConditionM src ON src.Id = srl.ConditionId
  LEFT JOIN SalesReturnDispositionM srd ON srd.Id = srl.DispositionId
`

exports.getReturnedQtyBySOItemId = (soItemId) => {
  const row = db
    .prepare(`
      SELECT COALESCE(SUM(srl.ReturnedQty), 0) AS ReturnedQty
      FROM SalesReturnLine srl
      INNER JOIN SalesReturn sr ON sr.SalesReturnID = srl.SalesReturnID
      LEFT JOIN SalesReturnStatusM srs ON srs.Id = sr.StatusId
      WHERE srl.SOItemId = ?
        AND COALESCE(srs.StatusCode, '') <> 'REJECTED'
    `)
    .get(Number(soItemId))
  return Number(row?.ReturnedQty || 0)
}

exports.getSalesReturnLineById = (id) => {
  return db
    .prepare(`${SALES_RETURN_LINE_SELECT} WHERE srl.SalesReturnLineID = ?`)
    .get(id)
}

exports.getSalesReturnLinesBySalesReturnId = (salesReturnId) => {
  return db
    .prepare(`${SALES_RETURN_LINE_SELECT} WHERE srl.SalesReturnID = ? ORDER BY srl.SalesReturnLineID ASC`)
    .all(salesReturnId)
}

exports.updateSalesReturnLineInspection = (salesReturnLineId, payload = {}) => {
  const fields = []
  const values = []

  if (payload.ConditionId !== undefined) {
    fields.push("ConditionId = ?")
    values.push(payload.ConditionId)
  }

  if (payload.DispositionId !== undefined) {
    fields.push("DispositionId = ?")
    values.push(payload.DispositionId)
  }

  if (payload.Inspected !== undefined) {
    fields.push("Inspected = ?")
    values.push(payload.Inspected)
  }

  if (payload.Approved !== undefined) {
    fields.push("Approved = ?")
    values.push(payload.Approved)
  }

  if (payload.InspectionNotes !== undefined) {
    fields.push("InspectionNotes = ?")
    values.push(payload.InspectionNotes)
  }

  if (payload.ReturnReason !== undefined) {
    fields.push("ReturnReason = ?")
    values.push(payload.ReturnReason)
  }

  if (fields.length === 0) {
    return { changes: 0 }
  }

  values.push(salesReturnLineId)

  return db
    .prepare(`UPDATE SalesReturnLine SET ${fields.join(", ")} WHERE SalesReturnLineID = ?`)
    .run(...values)
}

exports.createSalesReturnStockMovement = (movement) => {
  const result = db
    .prepare(`
      INSERT INTO SalesReturnStockMovement (
        SalesReturnID,
        SalesReturnLineID,
        TyreID,
        BatteryID,
        StorageManagerID,
        StorageManagerBatchID,
        BatteryStorageManagerID,
        BatteryStorageManagerBatchID,
        Qty,
        MovementType,
        LocationType,
        MovedBy,
        Notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      movement.SalesReturnID,
      movement.SalesReturnLineID,
      movement.TyreID ?? null,
      movement.BatteryID ?? null,
      movement.StorageManagerID ?? null,
      movement.StorageManagerBatchID ?? null,
      movement.BatteryStorageManagerID ?? null,
      movement.BatteryStorageManagerBatchID ?? null,
      movement.Qty,
      movement.MovementType,
      movement.LocationType,
      movement.MovedBy ?? null,
      movement.Notes ?? null
    )

  return exports.getSalesReturnStockMovementById(result.lastInsertRowid)
}

exports.getSalesReturnStockMovementById = (id) => {
  return db
    .prepare(`SELECT * FROM SalesReturnStockMovement WHERE MovementID = ?`)
    .get(id)
}

exports.getSalesReturnStockMovementsBySalesReturnId = (salesReturnId) => {
  return db
    .prepare(`SELECT * FROM SalesReturnStockMovement WHERE SalesReturnID = ? ORDER BY MovementID ASC`)
    .all(salesReturnId)
}
