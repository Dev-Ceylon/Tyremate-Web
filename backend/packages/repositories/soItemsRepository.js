const db = require("../database/connection")

const SO_ITEM_SELECT = `
  SELECT
    si.Id,
    si.SOId,
    si.ProductId,
    si.ProductTypeId,
    si.Quantity,
    si.DeliveredQuantity,
    (si.Quantity - si.DeliveredQuantity) AS RemainingQuantity,
    si.UnitPrice,
    si.DiscountPercent,
    si.LineTotal,
    si.FulfillmentSource,
    si.Notes,
    si.CreatedAt,
    p.Code AS ProductCode,
    p.Name AS ProductName,
    p.Brand AS ProductBrand,
    p.Model AS ProductModel,
    p.Unit AS ProductUnit,
    p.MaxDiscountPercent,
    p.AttributesJson,
    pt.Code AS ProductTypeCode,
    pt.Name AS ProductTypeName,
    pt.TrackBatch
  FROM SOItems si
  INNER JOIN ProductM p ON p.Id = si.ProductId
  INNER JOIN ProductTypeM pt ON pt.Id = si.ProductTypeId
`

exports.insertItems = (soId, items = []) => {
  const stmt = db.prepare(`
    INSERT INTO SOItems (
      SOId, ProductId, ProductTypeId, Quantity, DeliveredQuantity,
      UnitPrice, DiscountPercent, LineTotal, FulfillmentSource, Notes
    )
    VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
  `)

  const ids = []
  for (const item of items) {
    const info = stmt.run(
      Number(soId),
      Number(item.ProductId),
      Number(item.ProductTypeId),
      Number(item.Quantity),
      Number(item.UnitPrice || 0),
      Number(item.DiscountPercent || 0),
      Number(item.LineTotal || 0),
      item.FulfillmentSource || "STOCK",
      item.Notes ?? null,
    )
    ids.push(Number(info.lastInsertRowid))
  }
  return ids
}

exports.getById = (id) => {
  return db.prepare(`${SO_ITEM_SELECT} WHERE si.Id = ?`).get(Number(id))
}

exports.getBySoId = (soId) => {
  return db
    .prepare(`${SO_ITEM_SELECT} WHERE si.SOId = ? ORDER BY si.Id ASC`)
    .all(Number(soId))
}

exports.getBySoIds = (soIds = []) => {
  const cleanIds = Array.from(
    new Set((soIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 200)
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`${SO_ITEM_SELECT} WHERE si.SOId IN (${placeholders}) ORDER BY si.SOId ASC, si.Id ASC`)
    .all(...cleanIds)
}

exports.incrementDeliveredQuantity = (soItemId, qtyDelta) => {
  db.prepare(`
    UPDATE SOItems
    SET DeliveredQuantity = DeliveredQuantity + ?
    WHERE Id = ?
  `).run(Number(qtyDelta), Number(soItemId))
  return exports.getById(soItemId)
}
