const db = require("../database/connection")

const ALLOC_SELECT = `
  SELECT
    a.Id,
    a.POId,
    a.POId AS POID,
    a.POItemId,
    a.LocationId,
    slm.LocationCode,
    slm.LocationName,
    slm.AllowedProductTypeId
  FROM POItemAllocations a
  INNER JOIN StorageLocationM slm ON slm.Id = a.LocationId
`

exports.getByPOId = (poId) => {
  return db
    .prepare(`${ALLOC_SELECT} WHERE a.POId = ? ORDER BY a.Id ASC`)
    .all(Number(poId))
}

exports.getByPOAndItemId = (poId, poItemId) => {
  return db
    .prepare(`${ALLOC_SELECT} WHERE a.POId = ? AND a.POItemId = ?`)
    .get(Number(poId), Number(poItemId))
}

exports.upsert = ({ POId, POItemId, LocationId }) => {
  const poId = Number(POId)
  const poItemId = Number(POItemId)
  const locationId = Number(LocationId)

  const existing = db
    .prepare("SELECT Id FROM POItemAllocations WHERE POId = ? AND POItemId = ?")
    .get(poId, poItemId)

  if (existing) {
    db.prepare("UPDATE POItemAllocations SET LocationId = ? WHERE Id = ?").run(locationId, existing.Id)
    return exports.getByPOAndItemId(poId, poItemId)
  }

  db.prepare(`
    INSERT INTO POItemAllocations (POId, POItemId, LocationId)
    VALUES (?, ?, ?)
  `).run(poId, poItemId, locationId)

  return exports.getByPOAndItemId(poId, poItemId)
}

exports.deleteByPOId = (poId) => {
  return db.prepare("DELETE FROM POItemAllocations WHERE POId = ?").run(Number(poId))
}
