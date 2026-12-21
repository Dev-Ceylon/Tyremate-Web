const db = require("../database/connection")

exports.getByPOItemId = (poItemId) => {
  return db
    .prepare("SELECT * FROM POItemBatches WHERE POItemId = ? ORDER BY Id ASC")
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
    .prepare(`SELECT * FROM POItemBatches WHERE POItemId IN (${placeholders}) ORDER BY POItemId ASC, Id ASC`)
    .all(...cleanIds)
}

exports.create = (batch) => {
  const info = db
    .prepare(`
      INSERT INTO POItemBatches (
        POItemId, BatchCode, DotOrSerial, ManufactureDate, ExpiryDate, Qty, CreatedBy
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      Number(batch.POItemId),
      batch.BatchCode ?? null,
      batch.DotOrSerial ?? null,
      batch.ManufactureDate ?? null,
      batch.ExpiryDate ?? null,
      Number(batch.Qty ?? 1),
      batch.CreatedBy ?? null,
    )
  return db.prepare("SELECT * FROM POItemBatches WHERE Id = ?").get(Number(info.lastInsertRowid))
}

exports.deleteById = (id) => {
  return db.prepare("DELETE FROM POItemBatches WHERE Id = ?").run(Number(id))
}

exports.deleteByPOItemId = (poItemId) => {
  return db.prepare("DELETE FROM POItemBatches WHERE POItemId = ?").run(Number(poItemId))
}
