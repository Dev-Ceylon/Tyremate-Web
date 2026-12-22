const db = require("../database/connection")

const SUPPLIER_SELECT = `
  SELECT
    pis.Id,
    pis.Id AS ID,
    pis.POItemId,
    pis.SupplierId,
    pis.SupplierId AS SupplierID,
    pis.Qty,
    pis.UnitCost,
    pis.IsApproved,
    pis.ExpectedDeliveryDate,
    pis.ActualDeliveryDate,
    pis.CreatedAt,
    sm.SupplierCode,
    sm.Name AS SupplierName,
    pi.POId,
    pi.ProductId
  FROM POItemSuppliers pis
  INNER JOIN SupplierM sm ON sm.SupplierID = pis.SupplierId
  INNER JOIN POItems pi ON pi.Id = pis.POItemId
`

exports.getById = (id) => {
  return db.prepare(`${SUPPLIER_SELECT} WHERE pis.Id = ?`).get(Number(id))
}

exports.getByPOItemId = (poItemId) => {
  return db
    .prepare(`${SUPPLIER_SELECT} WHERE pis.POItemId = ? ORDER BY pis.Id ASC`)
    .all(Number(poItemId))
}

exports.getByPOItemIds = (poItemIds = []) => {
  const cleanIds = Array.from(
    new Set(
      (poItemIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isInteger(id) && id > 0),
    ),
  )
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`${SUPPLIER_SELECT} WHERE pis.POItemId IN (${placeholders}) ORDER BY pis.POItemId ASC, pis.Id ASC`)
    .all(...cleanIds)
}

exports.create = (row) => {
  const info = db
    .prepare(`
      INSERT INTO POItemSuppliers (
        POItemId, SupplierId, Qty, UnitCost, IsApproved, ExpectedDeliveryDate, ActualDeliveryDate
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(row.POItemId),
      Number(row.SupplierId),
      Number(row.Qty ?? 1),
      row.UnitCost !== undefined && row.UnitCost !== null ? Number(row.UnitCost) : null,
      row.IsApproved !== undefined && row.IsApproved !== null ? (row.IsApproved ? 1 : 0) : null,
      row.ExpectedDeliveryDate ?? null,
      row.ActualDeliveryDate ?? null,
    )
  return exports.getById(Number(info.lastInsertRowid))
}

exports.updateApproval = (id, isApproved) => {
  const flag = isApproved === null || isApproved === undefined ? null : (isApproved ? 1 : 0)
  const result = db
    .prepare("UPDATE POItemSuppliers SET IsApproved = ? WHERE Id = ?")
    .run(flag, Number(id))
  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.updateDeliveryDates = (id, { ExpectedDeliveryDate, ActualDeliveryDate }) => {
  const hasExpected = ExpectedDeliveryDate !== undefined
  const hasActual = ActualDeliveryDate !== undefined
  const result = db
    .prepare(`
      UPDATE POItemSuppliers
      SET
        ExpectedDeliveryDate = CASE WHEN ? THEN ? ELSE ExpectedDeliveryDate END,
        ActualDeliveryDate = CASE WHEN ? THEN ? ELSE ActualDeliveryDate END
      WHERE Id = ?
    `)
    .run(
      hasExpected ? 1 : 0,
      hasExpected ? (ExpectedDeliveryDate || null) : null,
      hasActual ? 1 : 0,
      hasActual ? (ActualDeliveryDate || null) : null,
      Number(id),
    )
  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.setExpectedDeliveryDate = (id, expectedDate) => {
  const result = db
    .prepare("UPDATE POItemSuppliers SET ExpectedDeliveryDate = ? WHERE Id = ?")
    .run(expectedDate ?? null, Number(id))
  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.setActualDeliveryDate = (id, actualDate) => {
  const result = db
    .prepare("UPDATE POItemSuppliers SET ActualDeliveryDate = ? WHERE Id = ?")
    .run(actualDate ?? null, Number(id))
  if (result.changes === 0) return null
  return exports.getById(id)
}

exports.deleteByPOItemId = (poItemId) => {
  return db.prepare("DELETE FROM POItemSuppliers WHERE POItemId = ?").run(Number(poItemId))
}
