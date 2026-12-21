const db = require("../database/connection")

const ensurePoCategoryColumn = () => {
  try {
    const columns = db.prepare("PRAGMA table_info(PO)").all()
    const hasCategory = columns.some((c) => c.name.toLowerCase() === "category")
    if (!hasCategory) {
      db.exec("ALTER TABLE PO ADD COLUMN Category TEXT DEFAULT 'tyre'")
    }
  } catch (err) {
    // ignore
  }
}

ensurePoCategoryColumn()

exports.getAllPOs = (category) => {
  if (category && (category === "tyre" || category === "battery" || category === "unified")) {
    return db
      .prepare(`
        SELECT
          p.ID,
          p.SoID,
          p.StatusID,
          s.StatusCode,
          p.IsAdminApproved,
          p.IsSupplierApproved,
          p.Date,
          COALESCE(p.Category, 'tyre') AS Category
        FROM PO p
        LEFT JOIN StatusM s ON s.Id = p.StatusID
        WHERE COALESCE(p.Category, 'tyre') = ?
        ORDER BY p.ID DESC
      `)
      .all(category)
  }

  return db
    .prepare(`
      SELECT
        p.ID,
        p.SoID,
        p.StatusID,
        s.StatusCode,
        p.IsAdminApproved,
        p.IsSupplierApproved,
        p.Date,
        COALESCE(p.Category, 'tyre') AS Category
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      ORDER BY p.ID DESC
    `)
    .all()
}

exports.getPaged = (filters = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(filters.limit ?? filters.Limit) || 25, 100))
  const safePage = Math.max(1, Number(filters.page ?? filters.Page) || 1)
  const offset = (safePage - 1) * safeLimit

  const conditions = ["1 = 1"]
  const params = []

  const category = filters.category ?? filters.Category
  if (category && category !== "all") {
    conditions.push("COALESCE(p.Category, 'tyre') = ?")
    params.push(String(category).trim().toLowerCase())
  }

  const statusCode = filters.statusCode ?? filters.StatusCode
  if (statusCode && statusCode !== "all") {
    conditions.push("s.StatusCode = ?")
    params.push(String(statusCode).trim().toLowerCase())
  }

  const productTypeId = filters.productTypeId ?? filters.ProductTypeId
  if (productTypeId !== undefined && productTypeId !== null && productTypeId !== "") {
    conditions.push("EXISTS (SELECT 1 FROM POItems pi WHERE pi.POId = p.ID AND pi.ProductTypeId = ?)")
    params.push(Number(productTypeId))
  }

  const search = String(filters.search ?? filters.Search ?? "").trim()
  if (search) {
    const like = `%${search.toLowerCase()}%`
    conditions.push(`(
      CAST(p.ID AS TEXT) LIKE ?
      OR CAST(COALESCE(p.SoID, '') AS TEXT) LIKE ?
      OR EXISTS (
        SELECT 1 FROM POItems pi
        INNER JOIN ProductM pm ON pm.Id = pi.ProductId
        WHERE pi.POId = p.ID AND LOWER(pm.SearchText) LIKE ?
      )
    )`)
    params.push(like, like, like)
  }

  const whereSql = conditions.join(" AND ")
  const countRow = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      WHERE ${whereSql}
    `)
    .get(...params)

  const items = db
    .prepare(`
      SELECT
        p.ID,
        p.SoID,
        p.StatusID,
        s.StatusCode,
        p.IsAdminApproved,
        p.IsSupplierApproved,
        p.Date,
        COALESCE(p.Category, 'tyre') AS Category
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      WHERE ${whereSql}
      ORDER BY p.ID DESC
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

exports.getPOById = (id) => {
  return db
    .prepare(`
      SELECT
        p.ID,
        p.SoID,
        p.StatusID,
        s.StatusCode,
        p.IsAdminApproved,
        p.IsSupplierApproved,
        p.Date,
        COALESCE(p.Category, 'tyre') AS Category
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      WHERE p.ID = ?
    `)
    .get(id)
}

exports.getPOBySoId = (soId) => {
  return db
    .prepare(`
      SELECT
        p.ID,
        p.SoID,
        p.StatusID,
        s.StatusCode,
        p.IsAdminApproved,
        p.IsSupplierApproved,
        p.Date,
        COALESCE(p.Category, 'tyre') AS Category
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      WHERE p.SoID = ?
    `)
    .get(soId)
}

exports.createPO = (po) => {
  const result = db
    .prepare(`
      INSERT INTO PO (
        SoID,
        StatusID,
        Category,
        IsAdminApproved,
        IsSupplierApproved,
        Date
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      po.SoID,
      po.StatusID,
      po.Category || "tyre",
      po.IsAdminApproved,
      po.IsSupplierApproved,
      po.Date
    )

  return exports.getPOById(result.lastInsertRowid)
}

exports.createStandalonePO = (po) => {
  const result = db
    .prepare(`
      INSERT INTO PO (
        StatusID,
        Category,
        IsAdminApproved,
        IsSupplierApproved,
        Date
      )
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(
      po.StatusID,
      po.Category || "tyre",
      po.IsAdminApproved,
      po.IsSupplierApproved,
      po.Date
    )

  return exports.getPOById(result.lastInsertRowid)
}

exports.updatePO = (id, po) => {
  const result = db
    .prepare(`
      UPDATE PO
      SET
        SoID = ?,
        Category = COALESCE(?, Category, 'tyre'),
        IsAdminApproved = ?,
        IsSupplierApproved = ?,
        Date = ?
      WHERE ID = ?
    `)
    .run(
      po.SoID,
      po.Category || null,
      po.IsAdminApproved,
      po.IsSupplierApproved,
      po.Date,
      id
    )

  if (result.changes === 0) {
    return null
  }

  return exports.getPOById(id)
}

exports.updateStandalonePO = (id, po) => {
  const result = db
    .prepare(`
      UPDATE PO
      SET
        Category = COALESCE(?, Category, 'tyre'),
        IsAdminApproved = ?,
        IsSupplierApproved = ?,
        Date = ?,
        StatusID = ?
      WHERE ID = ?
    `)
    .run(
      po.Category || null,
      po.IsAdminApproved,
      po.IsSupplierApproved,
      po.Date,
      po.StatusID,
      id
    )

  if (result.changes === 0) {
    return null
  }

  return exports.getPOById(id)
}

exports.updateStatus = (id, statusId) => {
  const result = db
    .prepare(`
      UPDATE PO
      SET StatusID = ?
      WHERE ID = ?
    `)
    .run(statusId, id)

  if (result.changes === 0) {
    return null
  }

  return exports.getPOById(id)
}

exports.getPendingPOCount = (category) => {
  if (category && (category === "tyre" || category === "battery" || category === "unified")) {
    return db
      .prepare(`
        SELECT COUNT(*) AS Count
        FROM PO p
        LEFT JOIN StatusM s ON s.Id = p.StatusID
        WHERE s.StatusCode NOT IN ('arv', 'cmp') AND COALESCE(p.Category, 'tyre') = ?
      `)
      .get(category)
  }

  return db
    .prepare(`
      SELECT COUNT(*) AS Count
      FROM PO p
      LEFT JOIN StatusM s ON s.Id = p.StatusID
      WHERE s.StatusCode NOT IN ('arv', 'cmp')
    `)
    .get()
}

exports.deletePO = (id) => {
  return db
    .prepare("DELETE FROM PO WHERE ID = ?")
    .run(id)
}

exports.deletePOBySoId = (soId) => {
  return db
    .prepare("DELETE FROM PO WHERE SoID = ?")
    .run(soId)
}
