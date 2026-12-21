const db = require("../database/connection")

const PO_ITEM_SELECT = `
  SELECT
    pi.Id,
    pi.Id AS ID,
    pi.POId,
    pi.POId AS POID,
    pi.ProductId,
    pi.ProductTypeId,
    pi.Qty,
    pi.UnitPrice,
    pi.UnitPrice AS Price,
    pi.DiscountPercent,
    pi.DiscountPercent AS Discount,
    pi.LineTotal,
    pi.IsAdminApproved,
    pi.StatusId,
    pi.StatusId AS StatusID,
    pi.Notes,
    pi.CreatedAt,
    pi.UpdatedAt,
    s.StatusCode,
    s.StatusName,
    p.Code AS ProductCode,
    p.Name AS ProductName,
    p.Brand AS ProductBrand,
    p.Model AS ProductModel,
    p.Unit AS ProductUnit,
    p.CostPrice AS ProductCostPrice,
    p.AttributesJson,
    pt.Code AS ProductTypeCode,
    pt.Name AS ProductTypeName,
    pt.TrackBatch,
    pt.TrackExpiry,
    pt.TrackWarranty,
    pia.LocationId AS AllocatedLocationId,
    slm.LocationCode AS AllocatedLocationCode,
    slm.LocationName AS AllocatedLocationName
  FROM POItems pi
  INNER JOIN ProductM p ON p.Id = pi.ProductId
  INNER JOIN ProductTypeM pt ON pt.Id = pi.ProductTypeId
  LEFT JOIN StatusM s ON s.Id = pi.StatusId
  LEFT JOIN POItemAllocations pia ON pia.POId = pi.POId AND pia.POItemId = pi.Id
  LEFT JOIN StorageLocationM slm ON slm.Id = pia.LocationId
`

exports.getById = (id) => {
  return db.prepare(`${PO_ITEM_SELECT} WHERE pi.Id = ?`).get(Number(id))
}

exports.getByPOId = (poId) => {
  return db
    .prepare(`${PO_ITEM_SELECT} WHERE pi.POId = ? ORDER BY pi.Id ASC`)
    .all(Number(poId))
}

exports.getByPOIds = (poIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (poIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`${PO_ITEM_SELECT} WHERE pi.POId IN (${placeholders}) ORDER BY pi.POId DESC, pi.Id ASC`)
    .all(...cleanIds)
}

exports.create = (item) => {
  const info = db
    .prepare(`
      INSERT INTO POItems (
        POId, ProductId, ProductTypeId, Qty, UnitPrice, DiscountPercent,
        LineTotal, IsAdminApproved, StatusId, Notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(item.POId),
      Number(item.ProductId),
      Number(item.ProductTypeId),
      Number(item.Qty ?? 1),
      Number(item.UnitPrice ?? 0),
      Number(item.DiscountPercent ?? 0),
      Number(item.LineTotal ?? 0),
      item.IsAdminApproved ? 1 : 0,
      item.StatusId ?? null,
      item.Notes ?? null,
    )
  return exports.getById(Number(info.lastInsertRowid))
}

exports.update = (id, fields = {}) => {
  const result = db
    .prepare(`
      UPDATE POItems
      SET
        Qty = COALESCE(?, Qty),
        UnitPrice = COALESCE(?, UnitPrice),
        DiscountPercent = COALESCE(?, DiscountPercent),
        LineTotal = COALESCE(?, LineTotal),
        IsAdminApproved = COALESCE(?, IsAdminApproved),
        StatusId = COALESCE(?, StatusId),
        Notes = COALESCE(?, Notes),
        UpdatedAt = CURRENT_TIMESTAMP
      WHERE Id = ?
    `)
    .run(
      fields.Qty !== undefined ? Number(fields.Qty) : null,
      fields.UnitPrice !== undefined ? Number(fields.UnitPrice) : null,
      fields.DiscountPercent !== undefined ? Number(fields.DiscountPercent) : null,
      fields.LineTotal !== undefined ? Number(fields.LineTotal) : null,
      fields.IsAdminApproved !== undefined ? (fields.IsAdminApproved ? 1 : 0) : null,
      fields.StatusId !== undefined ? fields.StatusId : null,
      fields.Notes !== undefined ? fields.Notes : null,
      Number(id),
    )

  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.updateStatus = (id, statusId) => {
  const result = db
    .prepare("UPDATE POItems SET StatusId = ?, UpdatedAt = CURRENT_TIMESTAMP WHERE Id = ?")
    .run(Number(statusId), Number(id))
  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.deleteById = (id) => {
  return db.prepare("DELETE FROM POItems WHERE Id = ?").run(Number(id))
}

exports.deleteByPOId = (poId) => {
  return db.prepare("DELETE FROM POItems WHERE POId = ?").run(Number(poId))
}
