const db = require("../database/connection")

function mapProductSupplierRow(row) {
  if (!row) return null
  return {
    ...row,
    IsPreferred: Number(row.IsPreferred) === 1,
  }
}

exports.getById = (id) => {
  const row = db
    .prepare(`
      SELECT
        ps.*,
        s.SupplierCode,
        s.Name AS SupplierName,
        p.Code AS ProductCode,
        p.Name AS ProductName
      FROM ProductSupplier ps
      INNER JOIN SupplierM s ON s.SupplierID = ps.SupplierId
      INNER JOIN ProductM p ON p.Id = ps.ProductId
      WHERE ps.Id = ?
    `)
    .get(Number(id))
  return mapProductSupplierRow(row)
}

exports.listByProductId = (productId, { page = 1, limit = 25 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const countRow = db
    .prepare("SELECT COUNT(*) AS total FROM ProductSupplier WHERE ProductId = ?")
    .get(Number(productId))

  const rows = db
    .prepare(`
      SELECT
        ps.*,
        s.SupplierCode,
        s.Name AS SupplierName
      FROM ProductSupplier ps
      INNER JOIN SupplierM s ON s.SupplierID = ps.SupplierId
      WHERE ps.ProductId = ?
      ORDER BY ps.IsPreferred DESC, s.Name ASC
      LIMIT ? OFFSET ?
    `)
    .all(Number(productId), safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items: rows.map(mapProductSupplierRow),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.listBySupplierId = (supplierId, { page = 1, limit = 25 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const countRow = db
    .prepare("SELECT COUNT(*) AS total FROM ProductSupplier WHERE SupplierId = ?")
    .get(Number(supplierId))

  const rows = db
    .prepare(`
      SELECT
        ps.*,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        p.ProductTypeId
      FROM ProductSupplier ps
      INNER JOIN ProductM p ON p.Id = ps.ProductId
      WHERE ps.SupplierId = ?
      ORDER BY ps.IsPreferred DESC, p.Name ASC
      LIMIT ? OFFSET ?
    `)
    .all(Number(supplierId), safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items: rows.map(mapProductSupplierRow),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.upsert = ({ productId, supplierId, supplierSku = null, lastCostPrice = 0, isPreferred = false }) => {
  const runTx = db.transaction(() => {
    const pId = Number(productId)
    const sId = Number(supplierId)
    const preferredFlag = isPreferred ? 1 : 0

    if (preferredFlag === 1) {
      db.prepare(`
        UPDATE ProductSupplier
        SET IsPreferred = 0, UpdatedAt = datetime('now')
        WHERE ProductId = ? AND SupplierId <> ?
      `).run(pId, sId)
    }

    const existing = db
      .prepare("SELECT Id FROM ProductSupplier WHERE ProductId = ? AND SupplierId = ?")
      .get(pId, sId)

    if (existing) {
      db.prepare(`
        UPDATE ProductSupplier
        SET
          SupplierSku = ?,
          LastCostPrice = ?,
          IsPreferred = ?,
          UpdatedAt = datetime('now')
        WHERE Id = ?
      `).run(supplierSku ? String(supplierSku).trim() : null, Number(lastCostPrice || 0), preferredFlag, existing.Id)
      return existing.Id
    }

    const info = db
      .prepare(`
        INSERT INTO ProductSupplier (ProductId, SupplierId, SupplierSku, LastCostPrice, IsPreferred)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(pId, sId, supplierSku ? String(supplierSku).trim() : null, Number(lastCostPrice || 0), preferredFlag)
    return info.lastInsertRowid
  })

  const id = runTx()
  return exports.getById(id)
}

exports.remove = (id) => {
  const info = db.prepare("DELETE FROM ProductSupplier WHERE Id = ?").run(Number(id))
  return { success: info.changes > 0 }
}

exports.upsertLastCostPrice = (productId, supplierId, lastCostPrice) => {
  const pId = Number(productId)
  const sId = Number(supplierId)
  const cost = Number(lastCostPrice || 0)
  const existing = db
    .prepare("SELECT Id FROM ProductSupplier WHERE ProductId = ? AND SupplierId = ?")
    .get(pId, sId)

  if (existing) {
    db.prepare(`
      UPDATE ProductSupplier
      SET LastCostPrice = ?, UpdatedAt = datetime('now')
      WHERE Id = ?
    `).run(cost, existing.Id)
    return exports.getById(existing.Id)
  }

  const info = db
    .prepare(`
      INSERT INTO ProductSupplier (ProductId, SupplierId, LastCostPrice, IsPreferred)
      VALUES (?, ?, ?, 0)
    `)
    .run(pId, sId, cost)
  return exports.getById(Number(info.lastInsertRowid))
}
