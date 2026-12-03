const db = require("../database/connection")

exports.getSoReturnBatteriesById = (id) => {
  return db
    .prepare(`
      SELECT
        ID,
        SoBatteryID,
        Qty,
        ReturnDate,
        Reason,
        CreatedAt,
        SoBatteryStorageAllocationID,
        BatteryStorageManagerID,
        BatteryStorageManagerBatchID,
        BatchCode,
        SalesReturnID,
        StatusId
      FROM SoReturnBatteries
      WHERE ID = ?
    `)
    .get(id)
}

exports.getReturnsBySoId = (soId) => {
  return db
    .prepare(`
      SELECT
        srb.ID,
        srb.SoBatteryID,
        srb.Qty,
        srb.ReturnDate,
        srb.Reason,
        srb.CreatedAt,
        srb.StatusId,
        srb.SalesReturnID,
        srb.BatchCode,
        sb.BatteryID,
        sb.Price,
        b.Brand,
        b.Model,
        b.Capacity,
        b.Voltage,
        srs.StatusCode,
        srs.StatusName
      FROM SoReturnBatteries srb
      INNER JOIN SoBatteries sb ON srb.SoBatteryID = sb.ID
      INNER JOIN BatteryM b ON b.Id = sb.BatteryID
      LEFT JOIN SalesReturnStatusM srs ON srs.Id = srb.StatusId
      WHERE sb.SoID = ?
      ORDER BY srb.ID DESC
    `)
    .all(soId)
}

exports.getLegacyReturnedQtyBySoBatteryId = (soBatteryId) => {
  const row = db
    .prepare(`
      SELECT COALESCE(SUM(Qty), 0) AS totalReturned
      FROM SoReturnBatteries
      WHERE SoBatteryID = ? AND SalesReturnID IS NULL
    `)
    .get(soBatteryId)
  return row?.totalReturned ?? 0
}

exports.getReturnedQtyByAllocationId = (allocationId) => {
  const row = db
    .prepare(`
      SELECT COALESCE(SUM(Qty), 0) AS totalReturned
      FROM SoReturnBatteries
      WHERE SoBatteryStorageAllocationID = ? AND SalesReturnID IS NULL
    `)
    .get(allocationId)
  return row?.totalReturned ?? 0
}

exports.createSoReturnBatteries = (soReturnBatteries) => {
  const result = db
    .prepare(`
      INSERT INTO SoReturnBatteries (
        SoBatteryID,
        Qty,
        ReturnDate,
        Reason,
        SoBatteryStorageAllocationID,
        BatteryStorageManagerID,
        BatteryStorageManagerBatchID,
        BatchCode,
        SalesReturnID,
        StatusId
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      soReturnBatteries.SoBatteryID,
      soReturnBatteries.Qty,
      soReturnBatteries.ReturnDate,
      soReturnBatteries.Reason ?? null,
      soReturnBatteries.AllocationId ?? null,
      soReturnBatteries.BatteryStorageManagerID ?? null,
      soReturnBatteries.BatteryStorageManagerBatchID ?? null,
      soReturnBatteries.BatchCode ?? null,
      soReturnBatteries.SalesReturnID ?? null,
      soReturnBatteries.StatusId ?? null
    )

  return exports.getSoReturnBatteriesById(result.lastInsertRowid)
}

exports.deleteReturnsBySoId = (soId) => {
  return db
    .prepare(`
      DELETE FROM SoReturnBatteries
      WHERE SoBatteryID IN (SELECT ID FROM SoBatteries WHERE SoID = ?)
    `)
    .run(soId)
}
