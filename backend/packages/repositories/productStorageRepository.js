const db = require("../database/connection")

const STORAGE_ROW_SELECT = `
  SELECT
    ps.Id,
    ps.ProductId,
    p.Code AS ProductCode,
    p.Name AS ProductName,
    p.Brand AS ProductBrand,
    p.Model AS ProductModel,
    p.Unit AS ProductUnit,
    p.ReorderLevel,
    p.ProductTypeId,
    pt.Code AS ProductTypeCode,
    pt.Name AS ProductTypeName,
    pt.TrackBatch,
    pt.TrackExpiry,
    pt.TrackRecharge,
    ps.LocationId,
    sl.LocationCode,
    sl.LocationName,
    ps.BranchId,
    br.BranchName,
    ps.Quantity,
    ps.ReservedQuantity,
    (ps.Quantity - ps.ReservedQuantity) AS AvailableQuantity,
    ps.UpdatedAt
  FROM ProductStorage ps
  INNER JOIN ProductM p ON p.Id = ps.ProductId
  INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
  INNER JOIN StorageLocationM sl ON sl.Id = ps.LocationId
  INNER JOIN BranchM br ON br.Id = ps.BranchId
`

exports.getById = (id) => {
  return db.prepare(`${STORAGE_ROW_SELECT} WHERE ps.Id = ?`).get(Number(id))
}

exports.getByProductAndLocation = (productId, locationId) => {
  return db
    .prepare(`${STORAGE_ROW_SELECT} WHERE ps.ProductId = ? AND ps.LocationId = ?`)
    .get(Number(productId), Number(locationId))
}

exports.getPaged = ({
  page = 1,
  limit = 25,
  branchId = null,
  locationId = null,
  productTypeId = null,
  search = "",
  lowStockOnly = false,
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const clauses = []
  const params = []

  if (branchId !== null && branchId !== undefined && branchId !== "") {
    clauses.push("ps.BranchId = ?")
    params.push(Number(branchId))
  }
  if (locationId !== null && locationId !== undefined && locationId !== "") {
    clauses.push("ps.LocationId = ?")
    params.push(Number(locationId))
  }
  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    clauses.push("p.ProductTypeId = ?")
    params.push(Number(productTypeId))
  }
  if (lowStockOnly) {
    clauses.push("(ps.Quantity - ps.ReservedQuantity) <= p.ReorderLevel")
  }

  const tokens = String(search || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  for (const token of tokens) {
    clauses.push("p.SearchText LIKE ?")
    params.push(`%${token}%`)
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""

  const countRow = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM ProductStorage ps
      INNER JOIN ProductM p ON p.Id = ps.ProductId
      ${whereSql}
    `)
    .get(...params)

  const items = db
    .prepare(`
      ${STORAGE_ROW_SELECT}
      ${whereSql}
      ORDER BY p.Name ASC, sl.LocationName ASC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.getStockByProductIds = (productIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (productIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []

  const placeholders = cleanIds.map(() => "?").join(", ")
  const rows = db
    .prepare(`
      ${STORAGE_ROW_SELECT}
      WHERE ps.ProductId IN (${placeholders})
      ORDER BY ps.ProductId ASC, sl.LocationName ASC
    `)
    .all(...cleanIds)

  const grouped = new Map()
  for (const id of cleanIds) {
    grouped.set(id, {
      ProductId: id,
      TotalQuantity: 0,
      TotalReserved: 0,
      AvailableQuantity: 0,
      Locations: [],
    })
  }

  for (const row of rows) {
    const entry = grouped.get(row.ProductId)
    entry.TotalQuantity += Number(row.Quantity || 0)
    entry.TotalReserved += Number(row.ReservedQuantity || 0)
    entry.AvailableQuantity += Number(row.AvailableQuantity || 0)
    entry.Locations.push(row)
  }

  return Array.from(grouped.values())
}

exports.getLocationUsedQuantity = (locationId) => {
  const row = db
    .prepare("SELECT COALESCE(SUM(Quantity), 0) AS UsedQty FROM ProductStorage WHERE LocationId = ?")
    .get(Number(locationId))
  return Number(row?.UsedQty || 0)
}

exports.upsertStockDelta = ({ productId, locationId, branchId, qtyDelta = 0, reservedDelta = 0 }) => {
  const existing = db
    .prepare("SELECT Id, Quantity, ReservedQuantity FROM ProductStorage WHERE ProductId = ? AND LocationId = ?")
    .get(Number(productId), Number(locationId))

  if (!existing) {
    const nextQty = Number(qtyDelta || 0)
    const nextReserved = Number(reservedDelta || 0)
    if (nextQty < 0 || nextReserved < 0) {
      throw new Error("Insufficient stock at location")
    }
    const info = db
      .prepare(`
        INSERT INTO ProductStorage (ProductId, LocationId, BranchId, Quantity, ReservedQuantity, UpdatedAt)
        VALUES (?, ?, ?, ?, ?, datetime('now'))
      `)
      .run(Number(productId), Number(locationId), Number(branchId), nextQty, nextReserved)
    return exports.getById(info.lastInsertRowid)
  }

  const nextQty = Number(existing.Quantity || 0) + Number(qtyDelta || 0)
  const nextReserved = Number(existing.ReservedQuantity || 0) + Number(reservedDelta || 0)
  if (nextQty < 0 || nextReserved < 0 || nextReserved > nextQty) {
    throw new Error("Invalid stock or reservation balance")
  }

  db.prepare(`
    UPDATE ProductStorage
    SET Quantity = ?, ReservedQuantity = ?, UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(nextQty, nextReserved, existing.Id)

  return exports.getById(existing.Id)
}
