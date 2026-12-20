const db = require("../database/connection")
const batterySupplierRepo = require("./batterySupplierRepository")

// "Available to sell" stock: only Default (df) locations count.
const AVAILABLE_STOCK_SQL = `
  SELECT bsm.BatteryId, SUM(bsm.Qty) AS AvailableQuantity
  FROM BatteryStorageManager bsm
  LEFT JOIN BatteryLocationM bl ON bl.Id = bsm.LocationID
  LEFT JOIN StorageLocationM sl ON sl.Id = bsm.LocationID
  LEFT JOIN StorageLocationTypeM slt ON slt.Id = COALESCE(bl.LocationTypeId, sl.LocationTypeId)
  WHERE LOWER(COALESCE(slt.LocationTypeCode, 'df')) = 'df'
  GROUP BY bsm.BatteryId
`

exports.getAllBatteries = () => {
  return db
    .prepare(`
      SELECT
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate,
        GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
        GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
      FROM BatteryM b
      LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
      LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
      GROUP BY
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate
      ORDER BY b.Id DESC
    `)
    .all()
    .map((battery) => ({
      ...battery,
      SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
    }))
}

const normalizeSearchLimit = (value, fallback = 50, max = 100) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return Math.min(parsed, max)
}

const normalizeSearchOffset = (value) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) return 0
  return parsed
}

const buildBatterySearchWhere = (searchTerm) => {
  const tokens = String(searchTerm || "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  if (tokens.length === 0) {
    return { whereSql: "", params: [] }
  }

  const clauses = tokens.map(
    () => `(
      LOWER(COALESCE(b.Brand, '')) LIKE ?
      OR LOWER(COALESCE(b.Model, '')) LIKE ?
      OR LOWER(COALESCE(b.Series, '')) LIKE ?
      OR LOWER(COALESCE(b.Voltage, '')) LIKE ?
      OR LOWER(COALESCE(b.Capacity, '')) LIKE ?
      OR LOWER(COALESCE(b.Technology, '')) LIKE ?
      OR LOWER(COALESCE(b.Application, '')) LIKE ?
      OR LOWER(COALESCE(b.BatchCode, '')) LIKE ?
      OR CAST(b.Id AS TEXT) LIKE ?
      OR EXISTS (
        SELECT 1
        FROM BatterySupplier bs2
        INNER JOIN SupplierM s2 ON s2.SupplierID = bs2.SupplierID
        WHERE bs2.BatteryId = b.Id
          AND (
            LOWER(COALESCE(s2.Name, '')) LIKE ?
            OR LOWER(COALESCE(s2.SupplierCode, '')) LIKE ?
          )
      )
    )`,
  )

  const params = []
  for (const token of tokens) {
    const like = `%${token}%`
    params.push(like, like, like, like, like, like, like, like, like, like, like)
  }

  return { whereSql: `WHERE ${clauses.join(" AND ")}`, params }
}

exports.getAllBatteriesWithAvailableQuantity = () => {
  return db
    .prepare(`
      SELECT
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate,
        COALESCE(stock.AvailableQuantity, 0) AS AvailableQuantity,
        GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
        GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
      FROM BatteryM b
      LEFT JOIN (
        ${AVAILABLE_STOCK_SQL}
      ) stock ON stock.BatteryId = b.Id
      LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
      LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
      GROUP BY
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate
      ORDER BY b.Id DESC
    `)
    .all()
    .map((battery) => ({
      ...battery,
      SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
    }))
}



exports.searchBatteriesWithAvailableQuantity = ({ searchTerm = "", limit = 50, offset = 0 } = {}) => {
  const safeLimit = normalizeSearchLimit(limit, 50, 100)
  const safeOffset = normalizeSearchOffset(offset)
  const { whereSql, params } = buildBatterySearchWhere(searchTerm)

  const totalCountRow = db
    .prepare(`SELECT COUNT(*) AS totalCount FROM BatteryM b ${whereSql}`)
    .get(...params)

  const items = db
    .prepare(`
      SELECT
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate,
        COALESCE(stock.AvailableQuantity, 0) AS AvailableQuantity,
        GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
        GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
      FROM BatteryM b
      LEFT JOIN (
        ${AVAILABLE_STOCK_SQL}
      ) stock ON stock.BatteryId = b.Id
      LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
      LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
      ${whereSql}
      GROUP BY
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate
      ORDER BY b.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, safeOffset)
    .map((battery) => ({
      ...battery,
      SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
    }))

  return {
    items,
    totalCount: Number(totalCountRow?.totalCount ?? 0),
  }
}
exports.getBatteryById = (batteryId) => {
  const battery = db
    .prepare(`
      SELECT
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate,
        GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
        GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
      FROM BatteryM b
      LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
      LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
      WHERE b.Id = ?
      GROUP BY
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate
    `)
    .get(batteryId)

  if (!battery) {
    return null
  }

  return {
    ...battery,
    SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
  }
}

exports.getBatteriesByIds = (ids) => {
  const unique = [...new Set((ids || []).map(Number).filter((n) => Number.isInteger(n) && n > 0))]
  if (unique.length === 0) return []

  const rows = []
  for (let i = 0; i < unique.length; i += 500) {
    const chunk = unique.slice(i, i + 500)
    const placeholders = chunk.map(() => "?").join(", ")
    rows.push(
      ...db
        .prepare(`
          SELECT
            b.Id,
            b.Brand,
            b.Model,
            b.Series,
            b.Voltage,
            b.Capacity,
            b.Technology,
            b.Application,
            b.WarrantyMonths,
            b.BatchCode,
            b.PriceValidityFrom,
            b.PriceValidityTo,
            b.PurchasedPrice,
            b.DiscountOffered,
            b.DiscountAmount,
            b.MRP_WithoutVAT,
            b.MRP_WithVAT,
            b.ActualSellingPrice,
            b.CreatedDate,
            GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
            GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
          FROM BatteryM b
          LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
          LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
          WHERE b.Id IN (${placeholders})
          GROUP BY
            b.Id,
            b.Brand,
            b.Model,
            b.Series,
            b.Voltage,
            b.Capacity,
            b.Technology,
            b.Application,
            b.WarrantyMonths,
            b.BatchCode,
            b.PriceValidityFrom,
            b.PriceValidityTo,
            b.PurchasedPrice,
            b.DiscountOffered,
            b.DiscountAmount,
            b.MRP_WithoutVAT,
            b.MRP_WithVAT,
            b.ActualSellingPrice,
            b.CreatedDate
        `)
        .all(...chunk)
    )
  }

  return rows.map((battery) => ({
    ...battery,
    SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
  }))
}

exports.getBatteryByIdWithAvailableQuantity = (batteryId) => {
  const battery = db
    .prepare(`
      SELECT
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate,
        COALESCE(stock.AvailableQuantity, 0) AS AvailableQuantity,
        GROUP_CONCAT(DISTINCT s.SupplierCode) AS SupplierCodes,
        GROUP_CONCAT(DISTINCT s.Name) AS SupplierNames
      FROM BatteryM b
      LEFT JOIN (
        ${AVAILABLE_STOCK_SQL}
      ) stock ON stock.BatteryId = b.Id
      LEFT JOIN BatterySupplier bs ON bs.BatteryId = b.Id
      LEFT JOIN SupplierM s ON s.SupplierID = bs.SupplierID
      WHERE b.Id = ?
      GROUP BY
        b.Id,
        b.Brand,
        b.Model,
        b.Series,
        b.Voltage,
        b.Capacity,
        b.Technology,
        b.Application,
        b.WarrantyMonths,
        b.BatchCode,
        b.PriceValidityFrom,
        b.PriceValidityTo,
        b.PurchasedPrice,
        b.DiscountOffered,
        b.DiscountAmount,
        b.MRP_WithoutVAT,
        b.MRP_WithVAT,
        b.ActualSellingPrice,
        b.CreatedDate
    `)
    .get(batteryId)

  if (!battery) {
    return null
  }

  return {
    ...battery,
    SupplierIDs: batterySupplierRepo.getSupplierIdsByBatteryId(battery.Id),
  }
}

exports.createBattery = (battery) => {
  const createBatteryWithSupplierLink = db.transaction((payload) => {
    const result = db
      .prepare(`
        INSERT INTO BatteryM (
          Brand,
          Model,
          Series,
          Voltage,
          Capacity,
          Technology,
          Application,
          WarrantyMonths,
          BatchCode,
          PriceValidityFrom,
          PriceValidityTo,
          PurchasedPrice,
          DiscountOffered,
          DiscountAmount,
          MRP_WithoutVAT,
          MRP_WithVAT,
          ActualSellingPrice
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        payload.Brand,
        payload.Model,
        payload.Series || null,
        payload.Voltage || "12V",
        payload.Capacity,
        payload.Technology || null,
        payload.Application || "Motorcycle",
        payload.WarrantyMonths ?? 12,
        payload.BatchCode || null,
        payload.PriceValidityFrom || null,
        payload.PriceValidityTo || null,
        payload.PurchasedPrice ?? 0,
        payload.DiscountOffered ?? 0,
        payload.DiscountAmount ?? 0,
        payload.MRP_WithoutVAT ?? 0,
        payload.MRP_WithVAT ?? 0,
        payload.ActualSellingPrice ?? 0
      )

    const batteryId = result.lastInsertRowid
    batterySupplierRepo.syncBatterySuppliers(batteryId, payload.SupplierIDs || [])

    return exports.getBatteryById(batteryId)
  })

  return createBatteryWithSupplierLink(battery)
}

exports.updateBattery = (batteryId, battery) => {
  const updateBatteryWithSupplierLink = db.transaction((id, payload) => {
    const result = db
      .prepare(`
        UPDATE BatteryM
        SET
          Brand = ?,
          Model = ?,
          Series = ?,
          Voltage = ?,
          Capacity = ?,
          Technology = ?,
          Application = ?,
          WarrantyMonths = ?,
          BatchCode = ?,
          PriceValidityFrom = ?,
          PriceValidityTo = ?,
          PurchasedPrice = ?,
          DiscountOffered = ?,
          DiscountAmount = ?,
          MRP_WithoutVAT = ?,
          MRP_WithVAT = ?,
          ActualSellingPrice = ?
        WHERE Id = ?
      `)
      .run(
        payload.Brand,
        payload.Model,
        payload.Series || null,
        payload.Voltage || "12V",
        payload.Capacity,
        payload.Technology || null,
        payload.Application || "Motorcycle",
        payload.WarrantyMonths ?? 12,
        payload.BatchCode || null,
        payload.PriceValidityFrom || null,
        payload.PriceValidityTo || null,
        payload.PurchasedPrice ?? 0,
        payload.DiscountOffered ?? 0,
        payload.DiscountAmount ?? 0,
        payload.MRP_WithoutVAT ?? 0,
        payload.MRP_WithVAT ?? 0,
        payload.ActualSellingPrice ?? 0,
        id
      )

    if (result.changes === 0) {
      return null
    }

    batterySupplierRepo.syncBatterySuppliers(id, payload.SupplierIDs || [])

    return exports.getBatteryById(id)
  })

  return updateBatteryWithSupplierLink(batteryId, battery)
}

exports.getLowStockCount = (threshold = 5) => {
  return db
    .prepare(`
      SELECT COUNT(*) AS Count
      FROM (
        SELECT b.Id, COALESCE(SUM(bsm.Qty), 0) AS AvailableQty
        FROM BatteryM b
        LEFT JOIN BatteryStorageManager bsm ON bsm.BatteryId = b.Id
        GROUP BY b.Id
      )
      WHERE AvailableQty <= ?
    `)
    .get(threshold)
}

exports.deleteBattery = (batteryId) => {
  return db
    .prepare("DELETE FROM BatteryM WHERE Id = ?")
    .run(batteryId)
}
