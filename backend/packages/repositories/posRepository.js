const db = require("../database/connection")

function buildStockSelect(parsedLocationId) {
  const locFilter = parsedLocationId ? " AND ps.LocationId = ?" : ""
  const locParams = parsedLocationId ? [parsedLocationId, parsedLocationId, parsedLocationId] : []
  const sql = `
    COALESCE((SELECT SUM(ps.Quantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id${locFilter}), 0) AS OnHandQuantity,
    COALESCE((SELECT SUM(ps.ReservedQuantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id${locFilter}), 0) AS ReservedQuantity,
    MAX(0, COALESCE((SELECT SUM(ps.Quantity - ps.ReservedQuantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id${locFilter}), 0)) AS AvailableQuantity,
    MAX(0, COALESCE((SELECT SUM(ps.Quantity - ps.ReservedQuantity) FROM ProductStorage ps WHERE ps.ProductId = p.Id), 0)) AS TotalAvailableQuantity
  `
  return { sql, locParams }
}

function mapCatalogRow(row) {
  if (!row) return null
  return {
    ...row,
    IsFavorite: Number(row.IsFavorite) === 1,
    TrackStock: Number(row.TrackStock) === 1,
    TrackBatch: Number(row.TrackBatch) === 1,
    OnHandQuantity: Number(row.OnHandQuantity || 0),
    ReservedQuantity: Number(row.ReservedQuantity || 0),
    AvailableQuantity: Number(row.AvailableQuantity || 0),
    TotalAvailableQuantity: Number(row.TotalAvailableQuantity || 0),
    ReorderLevel: Number(row.ReorderLevel || 0),
  }
}

exports.getRegisterCatalog = ({
  page = 1,
  limit = 24,
  productTypeId = null,
  search = "",
  favoritesOnly = false,
  locationId = null,
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 24, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const clauses = ["p.IsActive = 1"]
  const params = []

  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    clauses.push("p.ProductTypeId = ?")
    params.push(Number(productTypeId))
  }

  if (favoritesOnly) {
    clauses.push("p.IsFavorite = 1")
  }

  const tokens = String(search || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  for (const token of tokens) {
    clauses.push("(p.SearchText LIKE ? OR LOWER(COALESCE(p.Barcode, '')) LIKE ?)")
    params.push(`%${token}%`, `%${token}%`)
  }

  const whereSql = `WHERE ${clauses.join(" AND ")}`
  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM ProductM p ${whereSql}`)
    .get(...params)

  const parsedLocationId = locationId !== null && locationId !== undefined && locationId !== "" ? Number(locationId) : null
  const { sql: stockColumnsSql, locParams } = buildStockSelect(parsedLocationId)

  const queryParams = [...locParams, ...params, safeLimit, offset]

  const rows = db
    .prepare(`
      SELECT
        p.Id,
        p.ProductTypeId,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        pt.TrackStock,
        pt.TrackBatch,
        p.Code,
        p.Barcode,
        p.Name,
        p.Brand,
        p.Model,
        p.Unit,
        p.UnitPrice,
        p.CostPrice,
        p.MaxDiscountPercent,
        p.ReorderLevel,
        p.IsFavorite,
        ${stockColumnsSql}
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      ${whereSql}
      ORDER BY p.IsFavorite DESC, p.Name ASC, p.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...queryParams)

  const total = Number(countRow?.total || 0)
  return {
    items: rows.map(mapCatalogRow),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}

exports.findByBarcode = (barcode, locationId = null) => {
  const normalized = String(barcode || "").trim()
  if (!normalized) return null

  const parsedLocationId = locationId !== null && locationId !== undefined && locationId !== "" ? Number(locationId) : null
  const { sql: stockColumnsSql, locParams } = buildStockSelect(parsedLocationId)

  const selectSql = (matchClause) => `
    SELECT
      p.Id,
      p.ProductTypeId,
      pt.Code AS ProductTypeCode,
      pt.Name AS ProductTypeName,
      pt.TrackStock,
      pt.TrackBatch,
      p.Code,
      p.Barcode,
      p.Name,
      p.Brand,
      p.Model,
      p.Unit,
      p.UnitPrice,
      p.CostPrice,
      p.MaxDiscountPercent,
      p.ReorderLevel,
      p.IsFavorite,
      ${stockColumnsSql}
    FROM ProductM p
    INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
    WHERE p.IsActive = 1 AND ${matchClause}
    LIMIT 1
  `

  const byBarcodeParams = [...locParams, normalized]
  let row = db.prepare(selectSql("p.Barcode IS NOT NULL AND p.Barcode != '' AND p.Barcode = ?")).get(...byBarcodeParams)
  if (!row) {
    row = db.prepare(selectSql("LOWER(p.Code) = LOWER(?)")).get(...byBarcodeParams)
  }
  return mapCatalogRow(row)
}

exports.setProductFavorite = (productId, isFavorite) => {
  db.prepare(`UPDATE ProductM SET IsFavorite = ?, UpdatedAt = datetime('now') WHERE Id = ?`).run(
    isFavorite ? 1 : 0,
    Number(productId),
  )
  return db.prepare(`SELECT Id, IsFavorite FROM ProductM WHERE Id = ?`).get(Number(productId))
}

exports.setProductBarcode = (productId, barcode) => {
  const value = barcode ? String(barcode).trim() : null
  db.prepare(`UPDATE ProductM SET Barcode = ?, UpdatedAt = datetime('now') WHERE Id = ?`).run(
    value,
    Number(productId),
  )
  return db.prepare(`SELECT Id, Code, Barcode FROM ProductM WHERE Id = ?`).get(Number(productId))
}

exports.listProductsWithoutBarcode = (limit = 200) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 200, 500))
  return db
    .prepare(`
      SELECT Id, Code, Barcode
      FROM ProductM
      WHERE IsActive = 1 AND (Barcode IS NULL OR TRIM(Barcode) = '')
      ORDER BY Id ASC
      LIMIT ?
    `)
    .all(safeLimit)
}

exports.getStorageByProductAndLocation = (productId, locationId) => {
  return db
    .prepare(`
      SELECT Id, ProductId, LocationId, Quantity, ReservedQuantity, (Quantity - ReservedQuantity) AS AvailableQuantity
      FROM ProductStorage
      WHERE ProductId = ? AND LocationId = ?
      LIMIT 1
    `)
    .get(Number(productId), Number(locationId))
}

exports.getOrCreateWalkInCustomer = () => {
  const existing = db
    .prepare(`SELECT CustomerID, CustomerCode, Name FROM CustomerM WHERE CustomerCode = 'WALKIN' LIMIT 1`)
    .get()
  if (existing) return existing

  const info = db
    .prepare(`
      INSERT INTO CustomerM (CustomerCode, Name, NoOfInquiries, NoOfActualOrders, TotalPurchasedValue)
      VALUES ('WALKIN', 'Walk-in Customer', 0, 0, 0)
    `)
    .run()

  return {
    CustomerID: Number(info.lastInsertRowid),
    CustomerCode: "WALKIN",
    Name: "Walk-in Customer",
  }
}

exports.listHeldCarts = ({ branchId = null, limit = 50 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))
  if (branchId !== null && branchId !== undefined && branchId !== "") {
    return db
      .prepare(`
        SELECT Id, BranchId, LocationId, CashierUserId, CustomerId, Label, CartJson, CreatedAt, UpdatedAt
        FROM PosHeldCart
        WHERE BranchId = ? OR BranchId IS NULL
        ORDER BY UpdatedAt DESC, Id DESC
        LIMIT ?
      `)
      .all(Number(branchId), safeLimit)
  }
  return db
    .prepare(`
      SELECT Id, BranchId, LocationId, CashierUserId, CustomerId, Label, CartJson, CreatedAt, UpdatedAt
      FROM PosHeldCart
      ORDER BY UpdatedAt DESC, Id DESC
      LIMIT ?
    `)
    .all(safeLimit)
}

exports.getHeldCartById = (id) => {
  return db
    .prepare(`
      SELECT Id, BranchId, LocationId, CashierUserId, CustomerId, Label, CartJson, CreatedAt, UpdatedAt
      FROM PosHeldCart
      WHERE Id = ?
    `)
    .get(Number(id))
}

exports.saveHeldCart = ({ id = null, branchId = null, locationId = null, cashierUserId = null, customerId = null, label = null, cartJson }) => {
  if (id) {
    db.prepare(`
      UPDATE PosHeldCart
      SET BranchId = ?, LocationId = ?, CashierUserId = ?, CustomerId = ?, Label = ?, CartJson = ?, UpdatedAt = datetime('now')
      WHERE Id = ?
    `).run(branchId, locationId, cashierUserId, customerId, label, cartJson, Number(id))
    return exports.getHeldCartById(id)
  }
  const info = db
    .prepare(`
      INSERT INTO PosHeldCart (BranchId, LocationId, CashierUserId, CustomerId, Label, CartJson)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(branchId, locationId, cashierUserId, customerId, label, cartJson)
  return exports.getHeldCartById(info.lastInsertRowid)
}

exports.deleteHeldCart = (id) => {
  const result = db.prepare(`DELETE FROM PosHeldCart WHERE Id = ?`).run(Number(id))
  return { deleted: result.changes > 0 }
}

exports.insertSaleTenders = (soId, tenders = []) => {
  const stmt = db.prepare(`
    INSERT INTO PosSaleTender (SoId, PaymentTypeCode, Amount, AmountTendered, ChangeGiven, Reference)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  for (const t of tenders) {
    stmt.run(
      Number(soId),
      t.PaymentTypeCode,
      t.Amount,
      t.AmountTendered,
      t.ChangeGiven || 0,
      t.Reference || null,
    )
  }
}

exports.getSaleTendersBySoId = (soId) => {
  return db
    .prepare(`
      SELECT Id, SoId, PaymentTypeCode, Amount, AmountTendered, ChangeGiven, Reference, CreatedAt
      FROM PosSaleTender
      WHERE SoId = ?
      ORDER BY Id ASC
    `)
    .all(Number(soId))
}

exports.getReceiptTemplate = () => {
  const row = db
    .prepare(`
      SELECT Id, PaperWidthMm, HeaderTitle, SubHeader, FooterText,
             ShowLogo, ShowTaxBreakdown, ShowBarcode, ShowCashier, ShowCustomer,
             UpdatedAt, UpdatedBy
      FROM PosReceiptTemplate
      WHERE Id = 1
    `)
    .get()

  if (!row) {
    return {
      Id: 1,
      PaperWidthMm: 80,
      HeaderTitle: "TyreMate",
      SubHeader: "Thank you for your business!",
      FooterText: "Goods sold are subject to standard warranty terms.",
      ShowLogo: true,
      ShowTaxBreakdown: true,
      ShowBarcode: true,
      ShowCashier: true,
      ShowCustomer: true,
      UpdatedAt: null,
      UpdatedBy: null,
    }
  }

  return {
    ...row,
    ShowLogo: Number(row.ShowLogo) === 1,
    ShowTaxBreakdown: Number(row.ShowTaxBreakdown) === 1,
    ShowBarcode: Number(row.ShowBarcode) === 1,
    ShowCashier: Number(row.ShowCashier) === 1,
    ShowCustomer: Number(row.ShowCustomer) === 1,
  }
}

exports.saveReceiptTemplate = (payload, updatedBy = null) => {
  const paperWidthMm = Number(payload.PaperWidthMm) === 58 ? 58 : 80
  const headerTitle = String(payload.HeaderTitle || "TyreMate").trim().slice(0, 120)
  const subHeader = String(payload.SubHeader || "").trim().slice(0, 200)
  const footerText = String(payload.FooterText || "").trim().slice(0, 400)
  const showLogo = payload.ShowLogo ? 1 : 0
  const showTaxBreakdown = payload.ShowTaxBreakdown ? 1 : 0
  const showBarcode = payload.ShowBarcode ? 1 : 0
  const showCashier = payload.ShowCashier ? 1 : 0
  const showCustomer = payload.ShowCustomer ? 1 : 0

  db.prepare(`
    INSERT INTO PosReceiptTemplate (
      Id, PaperWidthMm, HeaderTitle, SubHeader, FooterText,
      ShowLogo, ShowTaxBreakdown, ShowBarcode, ShowCashier, ShowCustomer,
      UpdatedAt, UpdatedBy
    )
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?)
    ON CONFLICT(Id) DO UPDATE SET
      PaperWidthMm = excluded.PaperWidthMm,
      HeaderTitle = excluded.HeaderTitle,
      SubHeader = excluded.SubHeader,
      FooterText = excluded.FooterText,
      ShowLogo = excluded.ShowLogo,
      ShowTaxBreakdown = excluded.ShowTaxBreakdown,
      ShowBarcode = excluded.ShowBarcode,
      ShowCashier = excluded.ShowCashier,
      ShowCustomer = excluded.ShowCustomer,
      UpdatedAt = datetime('now'),
      UpdatedBy = excluded.UpdatedBy
  `).run(
    paperWidthMm,
    headerTitle,
    subHeader,
    footerText,
    showLogo,
    showTaxBreakdown,
    showBarcode,
    showCashier,
    showCustomer,
    updatedBy,
  )

  return exports.getReceiptTemplate()
}
