const db = require("../database/connection")

exports.createDelivery = (delivery) => {
  const isCompleted = delivery.IsCompleted !== undefined ? (delivery.IsCompleted ? 1 : 0) : 1
  const completedAt =
    delivery.CompletedAt !== undefined
      ? delivery.CompletedAt
      : isCompleted === 1
        ? new Date().toISOString()
        : null

  const result = db
    .prepare(`
      INSERT INTO SODelivery (
        SoID,
        DeliveryDate,
        DeliveredBy,
        Notes,
        GatePassNo,
        IsCompleted,
        CompletedAt,
        CompletedBy,
        CompletedByName
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      delivery.SoID,
      delivery.DeliveryDate,
      delivery.DeliveredBy ?? null,
      delivery.Notes ?? null,
      delivery.GatePassNo ?? null,
      isCompleted,
      completedAt,
      delivery.CompletedBy ?? null,
      delivery.CompletedByName ?? null
    )

  return exports.getDeliveryById(result.lastInsertRowid)
}

exports.getDeliveryById = (id) => {
  return db
    .prepare(`
      SELECT
        d.ID,
        d.SoID,
        d.DeliveryDate,
        d.DeliveredBy,
        d.Notes,
        d.GatePassNo,
        d.GatePassIssuedAt,
        d.GatePassIssuedBy,
        d.GatePassPaymentOverride,
        d.GatePassPaymentOverrideShortfall,
        COALESCE(d.IsCompleted, 1) AS IsCompleted,
        d.CompletedAt,
        d.CompletedBy,
        d.CompletedByName,
        d.CreatedDateTime
      FROM SODelivery d
      WHERE d.ID = ?
    `)
    .get(id)
}

exports.completeDelivery = (id, completedBy = null, completedByName = null) => {
  db.prepare(`
    UPDATE SODelivery
    SET IsCompleted = 1,
        CompletedAt = COALESCE(CompletedAt, datetime('now', 'localtime')),
        CompletedBy = COALESCE(CompletedBy, ?),
        CompletedByName = COALESCE(CompletedByName, ?)
    WHERE ID = ?
  `).run(completedBy ?? null, completedByName ?? null, id)

  return exports.getDeliveryWithLinesById(id)
}

exports.setGatePassNo = (id, gatePassNo, issuedBy = null, paymentOverride = false, overrideShortfall = 0) => {
  db.prepare(`
    UPDATE SODelivery
    SET GatePassNo = ?,
        GatePassIssuedAt = datetime('now', 'localtime'),
        GatePassIssuedBy = ?,
        GatePassPaymentOverride = ?,
        GatePassPaymentOverrideShortfall = ?
    WHERE ID = ? AND (GatePassNo IS NULL OR TRIM(GatePassNo) = '')
  `).run(gatePassNo, issuedBy, paymentOverride ? 1 : 0, paymentOverride ? overrideShortfall : 0, id)
  return exports.getDeliveryById(id)
}

exports.getSOGatePassDeliveries = () => {
  return db.prepare(`
    SELECT d.ID, d.SoID, d.DeliveryDate, d.GatePassNo, d.GatePassIssuedAt, d.GatePassIssuedBy, d.GatePassPaymentOverride, d.GatePassPaymentOverrideShortfall,
      COALESCE(d.IsCompleted, 1) AS IsCompleted, d.CompletedAt, d.CompletedBy, d.CompletedByName,
      d.Notes, d.CreatedDateTime, COALESCE(SUM(dl.Qty), 0) AS TotalQty
    FROM SODelivery d
    LEFT JOIN SODeliveryLine dl ON dl.SODeliveryID = d.ID
    WHERE d.GatePassNo IS NOT NULL AND TRIM(d.GatePassNo) <> ''
    GROUP BY d.ID
    ORDER BY d.ID DESC
  `).all()
}

// Deliveries that were handed over without a gate pass. These are the ones the
// warehouse must not release, so they need to be visible at the gate.
exports.getPendingGatePassDeliveries = () => {
  return db.prepare(`
    SELECT d.ID, d.SoID, d.DeliveryDate, d.GatePassNo, d.GatePassIssuedAt, d.GatePassIssuedBy, d.GatePassPaymentOverride, d.GatePassPaymentOverrideShortfall,
      COALESCE(d.IsCompleted, 1) AS IsCompleted, d.CompletedAt, d.CompletedBy, d.CompletedByName,
      d.Notes, d.CreatedDateTime, COALESCE(SUM(dl.Qty), 0) AS TotalQty
    FROM SODelivery d
    LEFT JOIN SODeliveryLine dl ON dl.SODeliveryID = d.ID
    WHERE d.GatePassNo IS NULL OR TRIM(d.GatePassNo) = ''
    GROUP BY d.ID
    ORDER BY d.ID DESC
  `).all()
}

exports.getDeliveriesBySoId = (soId) => {
  return db
    .prepare(`
      SELECT
        d.ID,
        d.SoID,
        d.DeliveryDate,
        d.DeliveredBy,
        d.Notes,
        d.GatePassNo,
        d.GatePassIssuedAt,
        d.GatePassIssuedBy,
        d.GatePassPaymentOverride,
        d.GatePassPaymentOverrideShortfall,
        COALESCE(d.IsCompleted, 1) AS IsCompleted,
        d.CompletedAt,
        d.CompletedBy,
        d.CompletedByName,
        d.CreatedDateTime,
        COALESCE(SUM(dl.Qty), 0) AS TotalQty
      FROM SODelivery d
      LEFT JOIN SODeliveryLine dl ON dl.SODeliveryID = d.ID
      WHERE d.SoID = ?
      GROUP BY d.ID
      ORDER BY d.ID DESC
    `)
    .all(soId)
}

exports.getDeliveriesWithLinesBySoIds = (soIds) => {
  const uniqueIds = [...new Set((soIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))]
  if (uniqueIds.length === 0) return []

  const placeholders = uniqueIds.map(() => "?").join(", ")
  const deliveries = db
    .prepare(`
      SELECT
        d.ID,
        d.SoID,
        d.DeliveryDate,
        d.DeliveredBy,
        d.Notes,
        d.GatePassNo,
        d.GatePassIssuedAt,
        d.GatePassIssuedBy,
        d.GatePassPaymentOverride,
        d.GatePassPaymentOverrideShortfall,
        COALESCE(d.IsCompleted, 1) AS IsCompleted,
        d.CompletedAt,
        d.CompletedBy,
        d.CompletedByName,
        d.CreatedDateTime,
        COALESCE(SUM(dl.Qty), 0) AS TotalQty
      FROM SODelivery d
      LEFT JOIN SODeliveryLine dl ON dl.SODeliveryID = d.ID
      WHERE d.SoID IN (${placeholders})
      GROUP BY d.ID
      ORDER BY d.ID DESC
    `)
    .all(...uniqueIds)

  return deliveries.map((delivery) => ({
    ...delivery,
    Lines: getDeliveryLines(delivery.ID),
  }))
}

exports.getDeliveriesWithLinesBySoId = (soId) => {
  const deliveries = exports.getDeliveriesBySoId(soId)

  if (deliveries.length === 0) return []

  return deliveries.map((delivery) => ({
    ...delivery,
    Lines: getDeliveryLines(delivery.ID),
  }))
}

exports.getDeliveryWithLinesById = (id) => {
  const delivery = exports.getDeliveryById(id)

  if (!delivery) return null

  return {
    ...delivery,
    Lines: getDeliveryLines(id),
  }
}

const getDeliveryLines = (deliveryId) => {
  return db
    .prepare(`
      SELECT
        dl.ID,
        dl.SODeliveryID,
        dl.SoTyreID,
        dl.TyreID,
        dl.SoTyreStorageAllocationID,
        dl.StorageManagerID,
        dl.StorageManagerBatchID,
        dl.SoBatteryID,
        dl.BatteryID,
        dl.SoBatteryStorageAllocationID,
        dl.BatteryStorageManagerID,
        dl.BatteryStorageManagerBatchID,
        dl.SOItemId,
        dl.ProductId,
        dl.SOItemStorageAllocationId,
        dl.ProductStorageId,
        dl.ProductBatchId,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        dl.Qty,
        dl.Amount,
        COALESCE(p.Brand, t.Brand, b.Brand) AS Brand,
        t.Size,
        t.Pattern,
        COALESCE(p.Model, b.Model) AS Model,
        b.Capacity,
        b.Voltage,
        b.Application,
        b.Technology,
        COALESCE(psl.Id, bl.Id, sl.Id) AS LocationID,
        COALESCE(psl.LocationName, bl.LocationName, sl.LocationName, 'Battery Bay') AS LocationName,
        COALESCE(psl.LocationCode, bl.LocationCode, sl.LocationCode, '') AS LocationCode,
        COALESCE(psb.DotOrSerial, smb.DOT, bsmb.BatchCode) AS DOT,
        COALESCE(psb.BatchCode, bsmb.BatchCode) AS BatchCode,
        COALESCE(psb.ExpiryDate, bsmb.ExpiryDate) AS ExpiryDate
      FROM SODeliveryLine dl
      LEFT JOIN ProductM p ON p.Id = dl.ProductId
      LEFT JOIN ProductStorage pst ON pst.Id = dl.ProductStorageId
      LEFT JOIN StorageLocationM psl ON psl.Id = pst.LocationId
      LEFT JOIN ProductStorageBatch psb ON psb.Id = dl.ProductBatchId
      LEFT JOIN TyreM t ON t.Id = dl.TyreID
      LEFT JOIN BatteryM b ON b.Id = dl.BatteryID
      LEFT JOIN StorageManager sm ON sm.Id = dl.StorageManagerID
      LEFT JOIN StorageLocationM sl ON sl.Id = sm.LocationID
      LEFT JOIN StorageManagerBatch smb ON smb.Id = dl.StorageManagerBatchID
      LEFT JOIN BatteryStorageManager bsm ON bsm.Id = dl.BatteryStorageManagerID
      LEFT JOIN BatteryLocationM bl ON bl.Id = bsm.LocationID
      LEFT JOIN BatteryStorageManagerBatch bsmb ON bsmb.Id = dl.BatteryStorageManagerBatchID
      WHERE dl.SODeliveryID = ?
      ORDER BY dl.ID ASC
    `)
    .all(deliveryId)
}

exports.deleteDelivery = (id) => {
  return db
    .prepare("DELETE FROM SODelivery WHERE ID = ?")
    .run(id)
}
