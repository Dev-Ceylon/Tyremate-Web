const db = require("../database/connection")

const SORT_COLUMN_WHITELIST = {
  Name: "p.Name",
  Code: "p.Code",
  Brand: "p.Brand",
  UnitPrice: "p.UnitPrice",
  CostPrice: "p.CostPrice",
  CreatedAt: "p.CreatedAt",
  UpdatedAt: "p.UpdatedAt",
}

function mapProductRow(row) {
  if (!row) return null
  let attributes = {}
  try {
    attributes = JSON.parse(row.AttributesJson || "{}")
  } catch {
    attributes = {}
  }
  return {
    ...row,
    IsActive: Number(row.IsActive) === 1,
    Attributes: attributes && typeof attributes === "object" && !Array.isArray(attributes) ? attributes : {},
  }
}

exports.getPaged = ({
  page = 1,
  limit = 25,
  productTypeId = null,
  search = "",
  activeOnly = false,
  sortBy = "Name",
  sortDir = "ASC",
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit
  const orderCol = SORT_COLUMN_WHITELIST[sortBy] || "p.Name"
  const orderDir = String(sortDir).toUpperCase() === "DESC" ? "DESC" : "ASC"

  const clauses = []
  const params = []

  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    clauses.push("p.ProductTypeId = ?")
    params.push(Number(productTypeId))
  }
  if (activeOnly) {
    clauses.push("p.IsActive = 1")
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
    .prepare(`SELECT COUNT(*) AS total FROM ProductM p ${whereSql}`)
    .get(...params)

  const rows = db
    .prepare(`
      SELECT
        p.Id,
        p.ProductTypeId,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        p.Code,
        p.Name,
        p.Brand,
        p.Model,
        p.Unit,
        p.UnitPrice,
        p.CostPrice,
        p.MrpWithoutVat,
        p.MrpWithVat,
        p.MaxDiscountPercent,
        p.ReorderLevel,
        p.WarrantyMonths,
        p.AttributesJson,
        p.IsActive,
        COALESCE((SELECT SUM(ps.Quantity - ps.ReservedQuantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id), 0) AS AvailableQuantity,
        p.CreatedAt,
        p.UpdatedAt
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      ${whereSql}
      ORDER BY ${orderCol} ${orderDir}, p.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items: rows.map(mapProductRow),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.search = ({ query = "", productTypeId = null, activeOnly = true, limit = 25 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 50))
  const clauses = []
  const params = []

  if (activeOnly) {
    clauses.push("p.IsActive = 1")
  }
  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    clauses.push("p.ProductTypeId = ?")
    params.push(Number(productTypeId))
  }

  const tokens = String(query || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  for (const token of tokens) {
    clauses.push("p.SearchText LIKE ?")
    params.push(`%${token}%`)
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""

  const rows = db
    .prepare(`
      SELECT
        p.Id,
        p.ProductTypeId,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        p.Code,
        p.Name,
        p.Brand,
        p.Model,
        p.Unit,
        p.UnitPrice,
        p.CostPrice,
        p.MaxDiscountPercent,
        p.WarrantyMonths,
        p.AttributesJson,
        p.IsActive,
        COALESCE((SELECT SUM(ps.Quantity - ps.ReservedQuantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id), 0) AS AvailableQuantity
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      ${whereSql}
      ORDER BY p.Name ASC
      LIMIT ?
    `)
    .all(...params, safeLimit)

  return rows.map(mapProductRow)
}

exports.getById = (id) => {
  const row = db
    .prepare(`
      SELECT
        p.*,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        pt.SupportsDag AS SupportsDag
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      WHERE p.Id = ?
    `)
    .get(Number(id))
  return mapProductRow(row)
}

exports.getByIds = (ids = []) => {
  const cleanIds = Array.from(
    new Set(
      (ids || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []

  const placeholders = cleanIds.map(() => "?").join(", ")
  const rows = db
    .prepare(`
      SELECT
        p.*,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        pt.SupportsDag AS SupportsDag
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      WHERE p.Id IN (${placeholders})
    `)
    .all(...cleanIds)

  return rows.map(mapProductRow)
}

exports.getByCode = (code) => {
  const normalized = String(code || "").trim().toUpperCase()
  if (!normalized) return null
  const row = db
    .prepare(`
      SELECT
        p.*,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        pt.SupportsDag AS SupportsDag
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      WHERE UPPER(p.Code) = ?
    `)
    .get(normalized)
  return mapProductRow(row)
}

exports.create = (data) => {
  const info = db
    .prepare(`
      INSERT INTO ProductM (
        ProductTypeId, Code, Name, Brand, Model, Unit, UnitPrice, CostPrice,
        MrpWithoutVat, MrpWithVat, MaxDiscountPercent, ReorderLevel,
        WarrantyMonths, AttributesJson, SearchText, IsActive
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.ProductTypeId,
      data.Code,
      data.Name,
      data.Brand,
      data.Model,
      data.Unit,
      data.UnitPrice,
      data.CostPrice,
      data.MrpWithoutVat,
      data.MrpWithVat,
      data.MaxDiscountPercent,
      data.ReorderLevel,
      data.WarrantyMonths,
      data.AttributesJson,
      data.SearchText,
      data.IsActive,
    )
  return exports.getById(info.lastInsertRowid)
}

exports.update = (id, data) => {
  db.prepare(`
    UPDATE ProductM
    SET
      ProductTypeId = ?,
      Code = ?,
      Name = ?,
      Brand = ?,
      Model = ?,
      Unit = ?,
      UnitPrice = ?,
      CostPrice = ?,
      MrpWithoutVat = ?,
      MrpWithVat = ?,
      MaxDiscountPercent = ?,
      ReorderLevel = ?,
      WarrantyMonths = ?,
      AttributesJson = ?,
      SearchText = ?,
      IsActive = ?,
      UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(
    data.ProductTypeId,
    data.Code,
    data.Name,
    data.Brand,
    data.Model,
    data.Unit,
    data.UnitPrice,
    data.CostPrice,
    data.MrpWithoutVat,
    data.MrpWithVat,
    data.MaxDiscountPercent,
    data.ReorderLevel,
    data.WarrantyMonths,
    data.AttributesJson,
    data.SearchText,
    data.IsActive,
    Number(id),
  )
  return exports.getById(id)
}

exports.setActive = (id, isActive) => {
  db.prepare(`
    UPDATE ProductM
    SET IsActive = ?, UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(isActive ? 1 : 0, Number(id))
  return exports.getById(id)
}
