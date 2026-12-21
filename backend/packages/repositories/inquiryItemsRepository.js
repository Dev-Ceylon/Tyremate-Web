const db = require("../database/connection")

const INQUIRY_ITEM_SELECT = `
  SELECT
    ii.Id,
    ii.InquiryId,
    ii.ProductId,
    ii.ProductTypeId,
    ii.Quantity,
    ii.UnitPrice,
    ii.DiscountPercent,
    ii.LineTotal,
    ii.Notes,
    ii.AttributesSnapshotJson,
    ii.IsAdminApproved,
    ii.CreatedAt,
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
      WHEN ii.Quantity > COALESCE(stk.AvailableQty, 0)
        THEN ii.Quantity - COALESCE(stk.AvailableQty, 0)
      ELSE 0
    END AS NeedToOrderQty
  FROM InquiryItems ii
  INNER JOIN ProductM p ON p.Id = ii.ProductId
  INNER JOIN ProductTypeM pt ON pt.Id = ii.ProductTypeId
  LEFT JOIN (
    SELECT
      ProductId,
      SUM(Quantity - ReservedQuantity) AS AvailableQty
    FROM ProductStorage
    GROUP BY ProductId
  ) stk ON stk.ProductId = ii.ProductId
`

function mapInquiryItemRow(row) {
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

exports.insertItems = (inquiryId, items = []) => {
  const stmt = db.prepare(`
    INSERT INTO InquiryItems (
      InquiryId, ProductId, ProductTypeId, Quantity, UnitPrice,
      DiscountPercent, LineTotal, Notes, AttributesSnapshotJson, IsAdminApproved
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const insertedIds = []
  for (const item of items) {
    const info = stmt.run(
      Number(inquiryId),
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

exports.replaceItems = (inquiryId, items = []) => {
  db.prepare("DELETE FROM InquiryItems WHERE InquiryId = ?").run(Number(inquiryId))
  return exports.insertItems(inquiryId, items)
}

exports.getByInquiryId = (inquiryId) => {
  const rows = db
    .prepare(`${INQUIRY_ITEM_SELECT} WHERE ii.InquiryId = ? ORDER BY ii.Id ASC`)
    .all(Number(inquiryId))
  return rows.map(mapInquiryItemRow)
}

exports.getByInquiryIds = (inquiryIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (inquiryIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []

  const placeholders = cleanIds.map(() => "?").join(", ")
  const rows = db
    .prepare(`${INQUIRY_ITEM_SELECT} WHERE ii.InquiryId IN (${placeholders}) ORDER BY ii.InquiryId ASC, ii.Id ASC`)
    .all(...cleanIds)
  return rows.map(mapInquiryItemRow)
}

exports.setLineApproved = (itemId, isApproved) => {
  db.prepare("UPDATE InquiryItems SET IsAdminApproved = ? WHERE Id = ?").run(
    isApproved ? 1 : 0,
    Number(itemId),
  )
}
