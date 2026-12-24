const db = require("../database/connection")

const PRESALE_ITEM_SELECT = `
  SELECT
    psi.Id,
    psi.PreSaleId,
    psi.PreSaleId AS InquiryId,
    psi.ProductId,
    psi.ProductTypeId,
    psi.Quantity,
    psi.UnitPrice,
    psi.DiscountPercent,
    psi.LineTotal,
    psi.Notes,
    psi.AttributesSnapshotJson,
    psi.IsAdminApproved,
    psi.CreatedAt,
    p.Code AS ProductCode,
    p.Name AS ProductName,
    p.Brand AS ProductBrand,
    p.Model AS ProductModel,
    p.Unit AS ProductUnit,
    p.MaxDiscountPercent,
    pt.Code AS ProductTypeCode,
    pt.Name AS ProductTypeName,
    COALESCE(stk.AvailableQty, 0) AS AvailableQuantity,
    CASE
      WHEN psi.Quantity > COALESCE(stk.AvailableQty, 0)
        THEN psi.Quantity - COALESCE(stk.AvailableQty, 0)
      ELSE 0
    END AS NeedToOrderQty
  FROM PreSaleItems psi
  INNER JOIN ProductM p ON p.Id = psi.ProductId
  INNER JOIN ProductTypeM pt ON pt.Id = psi.ProductTypeId
  LEFT JOIN (
    SELECT
      ProductId,
      SUM(Quantity - ReservedQuantity) AS AvailableQty
    FROM ProductStorage
    GROUP BY ProductId
  ) stk ON stk.ProductId = psi.ProductId
`

function mapPreSaleItemRow(row) {
  if (!row) return null
  let attributesSnapshot = {}
  try {
    attributesSnapshot = JSON.parse(row.AttributesSnapshotJson || "{}")
  } catch {
    attributesSnapshot = {}
  }
  return {
    ...row,
    IsAdminApproved: Number(row.IsAdminApproved) === 1,
    AttributesSnapshot: attributesSnapshot,
  }
}

exports.insertItems = (preSaleId, items = []) => {
  const stmt = db.prepare(`
    INSERT INTO PreSaleItems (
      PreSaleId, ProductId, ProductTypeId, Quantity, UnitPrice,
      DiscountPercent, LineTotal, Notes, AttributesSnapshotJson, IsAdminApproved
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const insertedIds = []
  for (const item of items) {
    const info = stmt.run(
      Number(preSaleId),
      Number(item.ProductId),
      Number(item.ProductTypeId),
      Number(item.Quantity),
      Number(item.UnitPrice || 0),
      Number(item.DiscountPercent || 0),
      Number(item.LineTotal || 0),
      item.Notes ?? null,
      item.AttributesSnapshotJson || "{}",
      item.IsAdminApproved ? 1 : 0,
    )
    insertedIds.push(Number(info.lastInsertRowid))
  }
  return insertedIds
}

exports.replaceItems = (preSaleId, items = []) => {
  db.prepare("DELETE FROM PreSaleItems WHERE PreSaleId = ?").run(Number(preSaleId))
  return exports.insertItems(preSaleId, items)
}

exports.getByPreSaleId = (preSaleId) => {
  const rows = db
    .prepare(`${PRESALE_ITEM_SELECT} WHERE psi.PreSaleId = ? ORDER BY psi.Id ASC`)
    .all(Number(preSaleId))
  return rows.map(mapPreSaleItemRow)
}

exports.getByPreSaleIds = (preSaleIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (preSaleIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []

  const placeholders = cleanIds.map(() => "?").join(", ")
  const rows = db
    .prepare(`${PRESALE_ITEM_SELECT} WHERE psi.PreSaleId IN (${placeholders}) ORDER BY psi.PreSaleId ASC, psi.Id ASC`)
    .all(...cleanIds)
  return rows.map(mapPreSaleItemRow)
}

exports.setLineApproved = (itemId, isApproved) => {
  db.prepare("UPDATE PreSaleItems SET IsAdminApproved = ? WHERE Id = ?").run(
    isApproved ? 1 : 0,
    Number(itemId),
  )
}
