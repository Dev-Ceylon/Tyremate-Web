const db = require("../database/connection")

/**
 * Read-only stock projection.
 * StorageManager.Qty is already reduced during SO allocation, so OnHandQty and
 * AvailableToSellQty intentionally use the same current-stock aggregate.
 */
const baseSnapshotQuery = `
  SELECT
    t.Id AS TyreID,
    t.Size,
    t.Pattern,
    t.LL_SR,
    t.PR,
    t.SideWall,
    t.DOT,
    t.PurchasedPrice,
    t.ActualSellingPrice,
    (
      SELECT GROUP_CONCAT(DISTINCT s.SupplierCode)
      FROM TyreSupplier ts
      INNER JOIN SupplierM s ON s.SupplierID = ts.SupplierID
      WHERE ts.TyreId = t.Id
    ) AS SupplierCodes,
    (
      SELECT GROUP_CONCAT(DISTINCT s.Name)
      FROM TyreSupplier ts
      INNER JOIN SupplierM s ON s.SupplierID = ts.SupplierID
      WHERE ts.TyreId = t.Id
    ) AS SupplierNames,
    COALESCE(stock.TotalQty, 0) AS OnHandQty,
    COALESCE(alloc.TotalAllocated, 0) AS AllocatedSalesQty,
    COALESCE(stock.TotalQty, 0) AS AvailableToSellQty
  FROM TyreM t
  LEFT JOIN (
    SELECT
      TyreId,
      SUM(Qty) AS TotalQty
    FROM StorageManager
    GROUP BY TyreId
  ) stock ON stock.TyreId = t.Id
  LEFT JOIN (
    SELECT
      st.TyreID,
      SUM(sa.Qty) AS TotalAllocated
    FROM SoTyreStorageAllocation sa
    INNER JOIN SoTyres st ON st.ID = sa.SoTyreID
    GROUP BY st.TyreID
  ) alloc ON alloc.TyreID = t.Id
`

exports.getAllStockSnapshots = () => {
  return db
    .prepare(`
      ${baseSnapshotQuery}
      ORDER BY t.Id DESC
    `)
    .all()
}

exports.getStockSnapshotByTyreId = (tyreId) => {
  return db
    .prepare(`
      ${baseSnapshotQuery}
      WHERE t.Id = ?
    `)
    .get(tyreId)
}

exports.getUnifiedStockSnapshotsPaged = ({
  page = 1,
  limit = 25,
  productTypeId = null,
  branchId = null,
  search = "",
  lowStockOnly = false,
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const clauses = ["p.IsActive = 1"]
  const params = []
  const stockBranchClause = branchId ? "WHERE BranchId = ?" : ""
  const stockParams = branchId ? [Number(branchId)] : []

  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    clauses.push("p.ProductTypeId = ?")
    params.push(Number(productTypeId))
  }
  if (lowStockOnly) {
    clauses.push("(COALESCE(stock.TotalQty, 0) - COALESCE(stock.TotalReserved, 0)) <= p.ReorderLevel")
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

  const whereSql = `WHERE ${clauses.join(" AND ")}`

  const countRow = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM ProductM p
      LEFT JOIN (
        SELECT
          ProductId,
          SUM(Quantity) AS TotalQty,
          SUM(ReservedQuantity) AS TotalReserved
        FROM ProductStorage
        ${stockBranchClause}
        GROUP BY ProductId
      ) stock ON stock.ProductId = p.Id
      ${whereSql}
    `)
    .get(...stockParams, ...params)

  const items = db
    .prepare(`
      SELECT
        p.Id AS ProductId,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        p.Brand,
        p.Model,
        p.Unit,
        p.UnitPrice,
        p.CostPrice,
        p.ReorderLevel,
        p.ProductTypeId,
        pt.Code AS ProductTypeCode,
        pt.Name AS ProductTypeName,
        COALESCE(stock.TotalQty, 0) AS OnHandQty,
        COALESCE(stock.TotalReserved, 0) AS ReservedQty,
        (COALESCE(stock.TotalQty, 0) - COALESCE(stock.TotalReserved, 0)) AS AvailableToSellQty,
        (
          SELECT GROUP_CONCAT(DISTINCT s.Name)
          FROM ProductSupplier psup
          INNER JOIN SupplierM s ON s.SupplierID = psup.SupplierId
          WHERE psup.ProductId = p.Id
        ) AS SupplierNames
      FROM ProductM p
      INNER JOIN ProductTypeM pt ON pt.Id = p.ProductTypeId
      LEFT JOIN (
        SELECT
          ProductId,
          SUM(Quantity) AS TotalQty,
          SUM(ReservedQuantity) AS TotalReserved
        FROM ProductStorage
        ${stockBranchClause}
        GROUP BY ProductId
      ) stock ON stock.ProductId = p.Id
      ${whereSql}
      ORDER BY p.Name ASC, p.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...stockParams, ...params, safeLimit, offset)

  const total = Number(countRow?.total || 0)
  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}
