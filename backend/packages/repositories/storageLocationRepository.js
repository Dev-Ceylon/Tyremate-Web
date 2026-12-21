const db = require("../database/connection")

const LOCATION_SELECT = `
  SELECT
    sl.Id,
    sl.LocationCode,
    sl.LocationName,
    sl.BranchId,
    sl.LocationTypeId,
    sl.AllowedProductTypeId,
    pt.Code AS AllowedProductTypeCode,
    pt.Name AS AllowedProductTypeName,
    slt.LocationTypeName AS LocationType,
    slt.LocationTypeCode AS LocationTypeCode,
    b.BranchName AS Branch,
    sl.Capacity,
    (COALESCE(psAgg.UsedQty, 0) + COALESCE(smAgg.UsedQty, 0)) AS UsedCapacity,
    (sl.Capacity - (COALESCE(psAgg.UsedQty, 0) + COALESCE(smAgg.UsedQty, 0))) AS RemainingCapacity
  FROM StorageLocationM sl
  LEFT JOIN BranchM b ON b.Id = sl.BranchId
  LEFT JOIN StorageLocationTypeM slt ON slt.Id = sl.LocationTypeId
  LEFT JOIN ProductTypeM pt ON pt.Id = sl.AllowedProductTypeId
  LEFT JOIN (
    SELECT LocationId, SUM(Quantity) AS UsedQty
    FROM ProductStorage
    GROUP BY LocationId
  ) psAgg ON psAgg.LocationId = sl.Id
  LEFT JOIN (
    SELECT LocationID, SUM(Qty) AS UsedQty
    FROM StorageManager
    GROUP BY LocationID
  ) smAgg ON smAgg.LocationID = sl.Id
`

exports.getAllStorageLocations = () => {
  return db
    .prepare(`${LOCATION_SELECT} ORDER BY sl.Id DESC`)
    .all()
}

exports.getStorageLocationsByBranchId = (branchId, productTypeId = null) => {
  if (productTypeId !== null && productTypeId !== undefined && productTypeId !== "") {
    return db
      .prepare(`
        ${LOCATION_SELECT}
        WHERE sl.BranchId = ?
          AND (sl.AllowedProductTypeId IS NULL OR sl.AllowedProductTypeId = ?)
        ORDER BY sl.Id DESC
      `)
      .all(Number(branchId), Number(productTypeId))
  }
  return db
    .prepare(`${LOCATION_SELECT} WHERE sl.BranchId = ? ORDER BY sl.Id DESC`)
    .all(Number(branchId))
}

exports.getQuarantineLocationByBranchId = (branchId) => {
  return db
    .prepare(`
      SELECT
        sl.Id,
        sl.LocationCode,
        sl.LocationName,
        sl.BranchId,
        sl.LocationTypeId,
        sl.AllowedProductTypeId,
        sl.Capacity,
        slt.LocationTypeCode AS LocationTypeCode
      FROM StorageLocationM sl
      INNER JOIN StorageLocationTypeM slt ON slt.Id = sl.LocationTypeId
      WHERE sl.BranchId = ? AND LOWER(slt.LocationTypeCode) = 'q-tine'
      ORDER BY sl.Id ASC
      LIMIT 1
    `)
    .get(branchId)
}

exports.getStorageLocationsByLocationTypeId = (locationTypeId) => {
  return db
    .prepare(`${LOCATION_SELECT} WHERE sl.LocationTypeId = ? ORDER BY sl.Id DESC`)
    .all(locationTypeId)
}

exports.getStorageLocationById = (id) => {
  return db
    .prepare(`${LOCATION_SELECT} WHERE sl.Id = ?`)
    .get(Number(id))
}

exports.getStorageLocationByCode = (locationCode) => {
  return db
    .prepare(`${LOCATION_SELECT} WHERE sl.LocationCode = ?`)
    .get(locationCode)
}

exports.createStorageLocation = (storageLocation) => {
  const allowedTypeId =
    storageLocation.AllowedProductTypeId !== undefined &&
    storageLocation.AllowedProductTypeId !== null &&
    storageLocation.AllowedProductTypeId !== ""
      ? Number(storageLocation.AllowedProductTypeId)
      : null

  const result = db
    .prepare(`
      INSERT INTO StorageLocationM (
        LocationCode,
        LocationName,
        BranchId,
        LocationTypeId,
        Capacity,
        AllowedProductTypeId
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      storageLocation.LocationCode,
      storageLocation.LocationName,
      storageLocation.BranchId,
      storageLocation.LocationTypeId,
      storageLocation.Capacity,
      allowedTypeId,
    )

  return exports.getStorageLocationById(result.lastInsertRowid)
}

exports.updateStorageLocation = (id, storageLocation) => {
  const allowedTypeId =
    storageLocation.AllowedProductTypeId !== undefined &&
    storageLocation.AllowedProductTypeId !== null &&
    storageLocation.AllowedProductTypeId !== ""
      ? Number(storageLocation.AllowedProductTypeId)
      : null

  const result = db
    .prepare(`
      UPDATE StorageLocationM
      SET
        LocationCode = ?,
        LocationName = ?,
        BranchId = ?,
        LocationTypeId = ?,
        Capacity = ?,
        AllowedProductTypeId = ?
      WHERE Id = ?
    `)
    .run(
      storageLocation.LocationCode,
      storageLocation.LocationName,
      storageLocation.BranchId,
      storageLocation.LocationTypeId,
      storageLocation.Capacity,
      allowedTypeId,
      Number(id),
    )

  if (result.changes === 0) {
    return null
  }

  return exports.getStorageLocationById(id)
}

exports.deleteStorageLocation = (id) => {
  return db.prepare("DELETE FROM StorageLocationM WHERE Id = ?").run(Number(id))
}
