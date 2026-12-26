const db = require("../database/connection")

const ALLOC_SELECT = `
  SELECT
    a.Id,
    a.SOItemId,
    a.ProductStorageId,
    a.BatchId,
    a.AllocatedQty,
    a.DeliveredQty,
    (a.AllocatedQty - a.DeliveredQty) AS RemainingAllocatedQty,
    a.CreatedAt,
    ps.ProductId,
    ps.LocationId,
    ps.BranchId,
    sl.LocationCode,
    sl.LocationName,
    b.BatchCode,
    b.DotOrSerial,
    b.ExpiryDate
  FROM SOItemStorageAllocation a
  INNER JOIN ProductStorage ps ON ps.Id = a.ProductStorageId
  INNER JOIN StorageLocationM sl ON sl.Id = ps.LocationId
  LEFT JOIN ProductStorageBatch b ON b.Id = a.BatchId
`

exports.createAllocation = ({ SOItemId, ProductStorageId, BatchId = null, AllocatedQty }) => {
  const info = db
    .prepare(`
      INSERT INTO SOItemStorageAllocation (
        SOItemId, ProductStorageId, BatchId, AllocatedQty, DeliveredQty
      )
      VALUES (?, ?, ?, ?, 0)
    `)
    .run(
      Number(SOItemId),
      Number(ProductStorageId),
      BatchId ? Number(BatchId) : null,
      Number(AllocatedQty),
    )
  return db.prepare(`${ALLOC_SELECT} WHERE a.Id = ?`).get(Number(info.lastInsertRowid))
}

exports.getBySoItemIds = (soItemIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (soItemIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`${ALLOC_SELECT} WHERE a.SOItemId IN (${placeholders}) ORDER BY a.SOItemId ASC, a.Id ASC`)
    .all(...cleanIds)
}

exports.getBySoId = (soId) => {
  return db
    .prepare(`
      ${ALLOC_SELECT}
      INNER JOIN SOItems si ON si.Id = a.SOItemId
      WHERE si.SOId = ?
      ORDER BY a.SOItemId ASC, a.Id ASC
    `)
    .all(Number(soId))
}

exports.getBySoIds = (soIds = []) => {
  const cleanIds = Array.from(
    new Set((soIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 200)
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`
      SELECT
        si.SOId,
        a.Id,
        a.SOItemId,
        a.ProductStorageId,
        a.BatchId,
        a.AllocatedQty,
        a.DeliveredQty,
        (a.AllocatedQty - a.DeliveredQty) AS RemainingAllocatedQty,
        a.CreatedAt,
        ps.ProductId,
        ps.LocationId,
        ps.BranchId,
        sl.LocationCode,
        sl.LocationName,
        b.BatchCode,
        b.DotOrSerial,
        b.ExpiryDate
      FROM SOItemStorageAllocation a
      INNER JOIN SOItems si ON si.Id = a.SOItemId
      INNER JOIN ProductStorage ps ON ps.Id = a.ProductStorageId
      INNER JOIN StorageLocationM sl ON sl.Id = ps.LocationId
      LEFT JOIN ProductStorageBatch b ON b.Id = a.BatchId
      WHERE si.SOId IN (${placeholders})
      ORDER BY si.SOId ASC, a.SOItemId ASC, a.Id ASC
    `)
    .all(...cleanIds)
}

exports.incrementDeliveredQty = (allocationId, qtyDelta) => {
  db.prepare(`
    UPDATE SOItemStorageAllocation
    SET DeliveredQty = DeliveredQty + ?
    WHERE Id = ?
  `).run(Number(qtyDelta), Number(allocationId))
}
