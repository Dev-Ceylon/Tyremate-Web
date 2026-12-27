const db = require("../database/connection")

const BATCH_COLUMNS =
  "Id, ProductStorageId, ProductId, LocationId, BatchCode, DotOrSerial, ManufactureDate, ExpiryDate, LastRechargedDate, Quantity, UnitCost, CreatedAt"

exports.getById = (id) => {
  return db
    .prepare(`SELECT ${BATCH_COLUMNS} FROM ProductStorageBatch WHERE Id = ?`)
    .get(Number(id))
}

exports.listByStorageId = (productStorageId, { includeEmpty = false, page = 1, limit = 50 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const qtyClause = includeEmpty ? "" : "AND Quantity > 0"
  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM ProductStorageBatch WHERE ProductStorageId = ? ${qtyClause}`)
    .get(Number(productStorageId))

  const items = db
    .prepare(`
      SELECT ${BATCH_COLUMNS}
      FROM ProductStorageBatch
      WHERE ProductStorageId = ? ${qtyClause}
      ORDER BY CASE WHEN ExpiryDate IS NULL OR ExpiryDate = '' THEN 1 ELSE 0 END ASC, ExpiryDate ASC, CreatedAt ASC, Id ASC
      LIMIT ? OFFSET ?
    `)
    .all(Number(productStorageId), safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.listByStorageIds = (storageIds = [], { includeEmpty = false, limit = 100 } = {}) => {
  const cleanIds = Array.from(
    new Set((storageIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 200)
  if (cleanIds.length === 0) return {}

  const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 100))
  const qtyClause = includeEmpty ? "" : "AND Quantity > 0"
  const placeholders = cleanIds.map(() => "?").join(", ")
  const rows = db
    .prepare(`
      SELECT ${BATCH_COLUMNS}
      FROM ProductStorageBatch
      WHERE ProductStorageId IN (${placeholders}) ${qtyClause}
      ORDER BY ProductStorageId ASC, CASE WHEN ExpiryDate IS NULL OR ExpiryDate = '' THEN 1 ELSE 0 END ASC, ExpiryDate ASC, CreatedAt ASC, Id ASC
    `)
    .all(...cleanIds)

  const grouped = {}
  for (const id of cleanIds) grouped[id] = []
  for (const row of rows) {
    const sid = Number(row.ProductStorageId)
    if (!grouped[sid]) grouped[sid] = []
    if (grouped[sid].length < safeLimit) grouped[sid].push(row)
  }
  return grouped
}

exports.listAvailableForDeduction = ({ productId, locationId, strategy = "FEFO" }) => {
  const orderSql =
    String(strategy).toUpperCase() === "FIFO"
      ? "CreatedAt ASC, Id ASC"
      : "CASE WHEN ExpiryDate IS NULL OR ExpiryDate = '' THEN 1 ELSE 0 END ASC, ExpiryDate ASC, CreatedAt ASC, Id ASC"

  return db
    .prepare(`
      SELECT *
      FROM ProductStorageBatch
      WHERE ProductId = ? AND LocationId = ? AND Quantity > 0
      ORDER BY ${orderSql}
    `)
    .all(Number(productId), Number(locationId))
}

exports.createBatch = ({
  productStorageId,
  productId,
  locationId,
  batchCode = null,
  dotOrSerial = null,
  manufactureDate = null,
  expiryDate = null,
  lastRechargedDate = null,
  quantity = 0,
  unitCost = 0,
}) => {
  const info = db
    .prepare(`
      INSERT INTO ProductStorageBatch (
        ProductStorageId, ProductId, LocationId, BatchCode, DotOrSerial,
        ManufactureDate, ExpiryDate, LastRechargedDate, Quantity, UnitCost
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(productStorageId),
      Number(productId),
      Number(locationId),
      batchCode ? String(batchCode).trim() : null,
      dotOrSerial ? String(dotOrSerial).trim() : null,
      manufactureDate || null,
      expiryDate || null,
      lastRechargedDate || null,
      Number(quantity || 0),
      Number(unitCost || 0),
    )
  return exports.getById(info.lastInsertRowid)
}

exports.updateBatchQuantity = (batchId, nextQty) => {
  if (Number(nextQty) < 0) {
    throw new Error("Batch quantity cannot be negative")
  }
  db.prepare("UPDATE ProductStorageBatch SET Quantity = ? WHERE Id = ?").run(Number(nextQty), Number(batchId))
  return exports.getById(batchId)
}

exports.updateLastRechargedDate = (batchId, lastRechargedDate) => {
  db.prepare("UPDATE ProductStorageBatch SET LastRechargedDate = ? WHERE Id = ?").run(
    lastRechargedDate,
    Number(batchId),
  )
  return exports.getById(batchId)
}

exports.getBatchesForLifecycleSync = () => {
  return db
    .prepare(`
      SELECT
        b.Id AS BatchId,
        b.ProductStorageId,
        b.ProductId,
        b.LocationId,
        b.BatchCode,
        b.DotOrSerial,
        b.ManufactureDate,
        b.ExpiryDate,
        b.LastRechargedDate,
        b.Quantity,
        b.CreatedAt,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        p.WarrantyMonths,
        p.ProductTypeId,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        pt.TrackExpiry,
        pt.TrackRecharge,
        pt.TrackWarranty,
        sl.LocationCode,
        sl.LocationName,
        sl.BranchId
      FROM ProductStorageBatch b
      INNER JOIN ProductM p ON p.Id = b.ProductId
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      INNER JOIN StorageLocationM sl ON sl.Id = b.LocationId
      WHERE b.Quantity > 0
        AND (pt.TrackExpiry = 1 OR pt.TrackRecharge = 1)
    `)
    .all()
}
