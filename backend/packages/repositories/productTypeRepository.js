const db = require("../database/connection")

function mapProductTypeRow(row) {
  if (!row) return null
  let attributeSchema = []
  try {
    attributeSchema = JSON.parse(row.AttributeSchemaJson || "[]")
  } catch {
    attributeSchema = []
  }
  return {
    ...row,
    IsSystem: Number(row.IsSystem) === 1,
    TrackStock: Number(row.TrackStock) === 1,
    TrackBatch: Number(row.TrackBatch) === 1,
    TrackExpiry: Number(row.TrackExpiry) === 1,
    TrackWarranty: Number(row.TrackWarranty) === 1,
    TrackRecharge: Number(row.TrackRecharge) === 1,
    SupportsDag: Number(row.SupportsDag) === 1,
    AllowDiscount: Number(row.AllowDiscount) === 1,
    IsActive: Number(row.IsActive) === 1,
    AttributeSchema: Array.isArray(attributeSchema) ? attributeSchema : [],
  }
}

exports.list = ({ activeOnly = false, search = "", page = 1, limit = 50 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const clauses = []
  const params = []

  if (activeOnly) {
    clauses.push("pt.IsActive = 1")
  }
  const term = String(search || "").trim().toLowerCase()
  if (term) {
    clauses.push("(LOWER(pt.Code) LIKE ? OR LOWER(pt.Name) LIKE ?)")
    params.push(`%${term}%`, `%${term}%`)
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM ProductTypeM pt ${whereSql}`)
    .get(...params)

  const rows = db
    .prepare(`
      SELECT
        pt.*,
        (SELECT COUNT(*) FROM ProductM p WHERE p.ProductTypeId = pt.Id) AS ProductCount
      FROM ProductTypeM pt
      ${whereSql}
      ORDER BY pt.IsSystem DESC, pt.Name ASC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items: rows.map(mapProductTypeRow),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.getById = (id) => {
  const row = db
    .prepare(`
      SELECT
        pt.*,
        (SELECT COUNT(*) FROM ProductM p WHERE p.ProductTypeId = pt.Id) AS ProductCount
      FROM ProductTypeM pt
      WHERE pt.Id = ?
    `)
    .get(Number(id))
  return mapProductTypeRow(row)
}

exports.getByCode = (code) => {
  const normalized = String(code || "").trim().toUpperCase()
  if (!normalized) return null
  const row = db
    .prepare("SELECT * FROM ProductTypeM WHERE Code = ?")
    .get(normalized)
  return mapProductTypeRow(row)
}

exports.countProductsByTypeId = (productTypeId) => {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM ProductM WHERE ProductTypeId = ?")
    .get(Number(productTypeId))
  return Number(row?.count || 0)
}

exports.create = (data) => {
  const info = db
    .prepare(`
      INSERT INTO ProductTypeM (
        Code, Name, Description, IsSystem, TrackStock, TrackBatch,
        TrackExpiry, TrackWarranty, TrackRecharge, SupportsDag,
        AllowDiscount, DefaultUnit, AttributeSchemaJson, IsActive
      )
      VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.Code,
      data.Name,
      data.Description,
      data.TrackStock,
      data.TrackBatch,
      data.TrackExpiry,
      data.TrackWarranty,
      data.TrackRecharge,
      data.SupportsDag,
      data.AllowDiscount,
      data.DefaultUnit,
      data.AttributeSchemaJson,
      data.IsActive,
    )
  return exports.getById(info.lastInsertRowid)
}

exports.update = (id, data) => {
  db.prepare(`
    UPDATE ProductTypeM
    SET
      Code = ?,
      Name = ?,
      Description = ?,
      TrackStock = ?,
      TrackBatch = ?,
      TrackExpiry = ?,
      TrackWarranty = ?,
      TrackRecharge = ?,
      SupportsDag = ?,
      AllowDiscount = ?,
      DefaultUnit = ?,
      AttributeSchemaJson = ?,
      IsActive = ?,
      UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(
    data.Code,
    data.Name,
    data.Description,
    data.TrackStock,
    data.TrackBatch,
    data.TrackExpiry,
    data.TrackWarranty,
    data.TrackRecharge,
    data.SupportsDag,
    data.AllowDiscount,
    data.DefaultUnit,
    data.AttributeSchemaJson,
    data.IsActive,
    Number(id),
  )
  return exports.getById(id)
}

exports.setActive = (id, isActive) => {
  db.prepare(`
    UPDATE ProductTypeM
    SET IsActive = ?, UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(isActive ? 1 : 0, Number(id))
  return exports.getById(id)
}
