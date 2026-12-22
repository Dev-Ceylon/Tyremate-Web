const db = require("../database/connection")
const { STATUS_CODES } = require("../constants/statusConstants")

exports.getPendingGoodsReceipts = (filters = {}) => {
  const cat = filters.Category ? String(filters.Category).trim().toLowerCase() : "all"
  const includeTyres = (cat === "all" || cat === "tyre") && filters.ProductTypeId == null && filters.POItemId == null
  const includeBatteries = (cat === "all" || cat === "battery") && filters.ProductTypeId == null && filters.POItemId == null
  const includeUnified =
    cat === "all" ||
    cat === "unified" ||
    cat === "tyre" ||
    cat === "battery" ||
    filters.ProductTypeId != null ||
    filters.POItemId != null

  const buildTyreQuery = () => {
    const conditions = [
      "pts.IsApproved = 1",
      "pts.Qty - COALESCE(accepted.AcceptedQty, 0) > 0",
      "tyreLineStatus.StatusCode = ?",
    ]
    const params = [STATUS_CODES.ARRIVING]

    if (filters.POID != null) {
      conditions.push("pt.POID = ?")
      params.push(filters.POID)
    }

    if (filters.SupplierID != null) {
      conditions.push("pts.SupplierID = ?")
      params.push(filters.SupplierID)
    }

    if (filters.PoTyresID != null) {
      conditions.push("pts.PoTyresID = ?")
      params.push(filters.PoTyresID)
    }

    if (filters.ExpectedFrom) {
      conditions.push("pts.ExpectedDeliveryDate >= ?")
      params.push(filters.ExpectedFrom)
    }

    if (filters.ExpectedTo) {
      conditions.push("pts.ExpectedDeliveryDate <= ?")
      params.push(filters.ExpectedTo)
    }

    if (filters.OverdueOnly) {
      conditions.push("pts.ExpectedDeliveryDate < ?")
      params.push(filters.TodayDate ?? new Date().toISOString().slice(0, 10))
    }

    const sql = `
      SELECT
        pts.ID AS PoTyresSupplierID,
        NULL AS PoBatterySupplierID,
        pts.PoTyresID,
        NULL AS PoBatteriesID,
        'tyre' AS Category,
        pts.Qty AS AllocatedQty,
        COALESCE(accepted.AcceptedQty, 0) AS AcceptedToDateQty,
        MAX(pts.Qty - COALESCE(accepted.AcceptedQty, 0), 0) AS PendingQty,
        COALESCE(accepted.GoodsReceiptCount, 0) AS GoodsReceiptCount,
        pts.SupplierID,
        sm.SupplierCode,
        sm.Name AS SupplierName,
        pts.IsApproved,
        pts.ExpectedDeliveryDate,
        pts.ActualDeliveryDate,
        pt.POID,
        po.Date AS PODate,
        po.StatusID AS POStatusID,
        poStatus.StatusCode AS POStatusCode,
        po.IsAdminApproved AS POIsAdminApproved,
        po.IsSupplierApproved AS POIsSupplierApproved,
        tyreLineStatus.StatusCode AS TyreLineStatusCode,
        tyreLineStatus.StatusCode AS LineStatusCode,
        pt.TyreID,
        NULL AS BatteryID,
        t.Brand,
        t.Size,
        t.Pattern,
        NULL AS Model,
        NULL AS Capacity,
        NULL AS Voltage,
        pt.Price,
        pt.Discount,
        pta.LocationId AS AllocatedLocationId,
        slm.LocationCode AS AllocatedLocationCode,
        slm.LocationName AS AllocatedLocationName,
        NULL AS POItemId,
        NULL AS POItemSupplierId,
        NULL AS ProductId,
        NULL AS ProductTypeId,
        NULL AS ProductCode,
        NULL AS ProductName,
        NULL AS ProductTypeCode,
        NULL AS ProductTypeName,
        1 AS TrackBatch,
        0 AS TrackExpiry
      FROM PoTyresSuppliers pts
      INNER JOIN POTyres pt ON pt.ID = pts.PoTyresID
      INNER JOIN PO po ON po.ID = pt.POID
      INNER JOIN SupplierM sm ON sm.SupplierID = pts.SupplierID
      INNER JOIN TyreM t ON t.Id = pt.TyreID
      LEFT JOIN StatusM poStatus ON poStatus.Id = po.StatusID
      LEFT JOIN StatusM tyreLineStatus ON tyreLineStatus.Id = pt.StatusID
      LEFT JOIN PoTyreAllocations pta ON pta.POID = po.ID AND pta.PoTyresID = pt.ID
      LEFT JOIN StorageLocationM slm ON slm.Id = pta.LocationId
      LEFT JOIN (
        SELECT
          grl.PoTyresSupplierID,
          COALESCE(SUM(grl.AcceptedQty), 0) AS AcceptedQty,
          COUNT(DISTINCT grl.GoodsReceiptID) AS GoodsReceiptCount
        FROM POGoodsReceiptLines grl
        INNER JOIN POGoodsReceipts gr ON gr.ID = grl.GoodsReceiptID
        WHERE gr.Status = 'Posted' AND grl.PoTyresSupplierID IS NOT NULL
        GROUP BY grl.PoTyresSupplierID
      ) accepted ON accepted.PoTyresSupplierID = pts.ID
      WHERE ${conditions.join(" AND ")}
    `
    return { sql, params }
  }

  const buildBatteryQuery = () => {
    const conditions = [
      "pbs.IsApproved = 1",
      "pbs.Qty - COALESCE(accepted.AcceptedQty, 0) > 0",
      "batteryLineStatus.StatusCode = ?",
    ]
    const params = [STATUS_CODES.ARRIVING]

    if (filters.POID != null) {
      conditions.push("pb.POID = ?")
      params.push(filters.POID)
    }

    if (filters.SupplierID != null) {
      conditions.push("pbs.SupplierID = ?")
      params.push(filters.SupplierID)
    }

    if (filters.PoBatteriesID != null || filters.PoTyresID != null) {
      conditions.push("pbs.PoBatteriesID = ?")
      params.push(filters.PoBatteriesID ?? filters.PoTyresID)
    }

    if (filters.ExpectedFrom) {
      conditions.push("pbs.ExpectedDeliveryDate >= ?")
      params.push(filters.ExpectedFrom)
    }

    if (filters.ExpectedTo) {
      conditions.push("pbs.ExpectedDeliveryDate <= ?")
      params.push(filters.ExpectedTo)
    }

    if (filters.OverdueOnly) {
      conditions.push("pbs.ExpectedDeliveryDate < ?")
      params.push(filters.TodayDate ?? new Date().toISOString().slice(0, 10))
    }

    const sql = `
      SELECT
        pbs.ID AS PoTyresSupplierID,
        pbs.ID AS PoBatterySupplierID,
        pbs.PoBatteriesID AS PoTyresID,
        pbs.PoBatteriesID AS PoBatteriesID,
        'battery' AS Category,
        pbs.Qty AS AllocatedQty,
        COALESCE(accepted.AcceptedQty, 0) AS AcceptedToDateQty,
        MAX(pbs.Qty - COALESCE(accepted.AcceptedQty, 0), 0) AS PendingQty,
        COALESCE(accepted.GoodsReceiptCount, 0) AS GoodsReceiptCount,
        pbs.SupplierID,
        sm.SupplierCode,
        sm.Name AS SupplierName,
        pbs.IsApproved,
        pbs.ExpectedDeliveryDate,
        pbs.ActualDeliveryDate,
        pb.POID,
        po.Date AS PODate,
        po.StatusID AS POStatusID,
        poStatus.StatusCode AS POStatusCode,
        po.IsAdminApproved AS POIsAdminApproved,
        po.IsSupplierApproved AS POIsSupplierApproved,
        batteryLineStatus.StatusCode AS TyreLineStatusCode,
        batteryLineStatus.StatusCode AS LineStatusCode,
        NULL AS TyreID,
        pb.BatteryID AS BatteryID,
        b.Brand,
        COALESCE(b.Model, b.Voltage, '') AS Size,
        COALESCE(b.Capacity, b.Technology, '') AS Pattern,
        b.Model,
        b.Capacity,
        b.Voltage,
        pb.Price,
        pb.Discount,
        pba.LocationId AS AllocatedLocationId,
        COALESCE(blm.LocationCode, slm.LocationCode) AS AllocatedLocationCode,
        COALESCE(blm.LocationName, slm.LocationName) AS AllocatedLocationName,
        NULL AS POItemId,
        NULL AS POItemSupplierId,
        NULL AS ProductId,
        NULL AS ProductTypeId,
        NULL AS ProductCode,
        NULL AS ProductName,
        NULL AS ProductTypeCode,
        NULL AS ProductTypeName,
        1 AS TrackBatch,
        0 AS TrackExpiry
      FROM PoBatterySuppliers pbs
      INNER JOIN POBatteries pb ON pb.ID = pbs.PoBatteriesID
      INNER JOIN PO po ON po.ID = pb.POID
      INNER JOIN SupplierM sm ON sm.SupplierID = pbs.SupplierID
      INNER JOIN BatteryM b ON b.Id = pb.BatteryID
      LEFT JOIN StatusM poStatus ON poStatus.Id = po.StatusID
      LEFT JOIN StatusM batteryLineStatus ON batteryLineStatus.Id = pb.StatusID
      LEFT JOIN PoBatteryAllocations pba ON pba.POID = po.ID AND pba.PoBatteriesID = pb.ID
      LEFT JOIN BatteryLocationM blm ON blm.Id = pba.LocationId
      LEFT JOIN StorageLocationM slm ON slm.Id = pba.LocationId
      LEFT JOIN (
        SELECT
          grl.PoBatterySupplierID,
          COALESCE(SUM(grl.AcceptedQty), 0) AS AcceptedQty,
          COUNT(DISTINCT grl.GoodsReceiptID) AS GoodsReceiptCount
        FROM POGoodsReceiptLines grl
        INNER JOIN POGoodsReceipts gr ON gr.ID = grl.GoodsReceiptID
        WHERE gr.Status = 'Posted' AND grl.PoBatterySupplierID IS NOT NULL
        GROUP BY grl.PoBatterySupplierID
      ) accepted ON accepted.PoBatterySupplierID = pbs.ID
      WHERE ${conditions.join(" AND ")}
    `
    return { sql, params }
  }

  const buildUnifiedQuery = () => {
    const conditions = [
      "pis.IsApproved = 1",
      "pis.Qty - COALESCE(accepted.AcceptedQty, 0) > 0",
      "itemLineStatus.StatusCode = ?",
    ]
    const params = [STATUS_CODES.ARRIVING]

    if (filters.POID != null) {
      conditions.push("pi.POId = ?")
      params.push(filters.POID)
    }

    if (filters.SupplierID != null) {
      conditions.push("pis.SupplierId = ?")
      params.push(filters.SupplierID)
    }

    if (filters.POItemId != null) {
      conditions.push("pis.POItemId = ?")
      params.push(filters.POItemId)
    }

    if (filters.ProductTypeId != null) {
      conditions.push("pi.ProductTypeId = ?")
      params.push(Number(filters.ProductTypeId))
    } else if (cat === "tyre" || cat === "battery") {
      conditions.push("UPPER(ptm.Code) = ?")
      params.push(cat.toUpperCase())
    }

    if (filters.ExpectedFrom) {
      conditions.push("pis.ExpectedDeliveryDate >= ?")
      params.push(filters.ExpectedFrom)
    }

    if (filters.ExpectedTo) {
      conditions.push("pis.ExpectedDeliveryDate <= ?")
      params.push(filters.ExpectedTo)
    }

    if (filters.OverdueOnly) {
      conditions.push("pis.ExpectedDeliveryDate < ?")
      params.push(filters.TodayDate ?? new Date().toISOString().slice(0, 10))
    }

    const sql = `
      SELECT
        pis.Id AS PoTyresSupplierID,
        NULL AS PoBatterySupplierID,
        pis.POItemId AS PoTyresID,
        NULL AS PoBatteriesID,
        'unified' AS Category,
        pis.Qty AS AllocatedQty,
        COALESCE(accepted.AcceptedQty, 0) AS AcceptedToDateQty,
        MAX(pis.Qty - COALESCE(accepted.AcceptedQty, 0), 0) AS PendingQty,
        COALESCE(accepted.GoodsReceiptCount, 0) AS GoodsReceiptCount,
        pis.SupplierId AS SupplierID,
        sm.SupplierCode,
        sm.Name AS SupplierName,
        pis.IsApproved,
        pis.ExpectedDeliveryDate,
        pis.ActualDeliveryDate,
        pi.POId AS POID,
        po.Date AS PODate,
        po.StatusID AS POStatusID,
        poStatus.StatusCode AS POStatusCode,
        po.IsAdminApproved AS POIsAdminApproved,
        po.IsSupplierApproved AS POIsSupplierApproved,
        itemLineStatus.StatusCode AS TyreLineStatusCode,
        itemLineStatus.StatusCode AS LineStatusCode,
        NULL AS TyreID,
        NULL AS BatteryID,
        pm.Brand,
        pm.Code AS Size,
        pm.Model AS Pattern,
        pm.Model,
        NULL AS Capacity,
        NULL AS Voltage,
        COALESCE(pis.UnitCost, pi.UnitPrice) AS Price,
        pi.DiscountPercent AS Discount,
        pia.LocationId AS AllocatedLocationId,
        slm.LocationCode AS AllocatedLocationCode,
        slm.LocationName AS AllocatedLocationName,
        pi.Id AS POItemId,
        pis.Id AS POItemSupplierId,
        pi.ProductId,
        pi.ProductTypeId,
        pm.Code AS ProductCode,
        pm.Name AS ProductName,
        ptm.Code AS ProductTypeCode,
        ptm.Name AS ProductTypeName,
        ptm.TrackBatch,
        ptm.TrackExpiry
      FROM POItemSuppliers pis
      INNER JOIN POItems pi ON pi.Id = pis.POItemId
      INNER JOIN PO po ON po.ID = pi.POId
      INNER JOIN SupplierM sm ON sm.SupplierID = pis.SupplierId
      INNER JOIN ProductM pm ON pm.Id = pi.ProductId
      INNER JOIN ProductTypeM ptm ON ptm.Id = pi.ProductTypeId
      LEFT JOIN StatusM poStatus ON poStatus.Id = po.StatusID
      LEFT JOIN StatusM itemLineStatus ON itemLineStatus.Id = pi.StatusId
      LEFT JOIN POItemAllocations pia ON pia.POId = po.ID AND pia.POItemId = pi.Id
      LEFT JOIN StorageLocationM slm ON slm.Id = pia.LocationId
      LEFT JOIN (
        SELECT
          grl.POItemSupplierId,
          COALESCE(SUM(grl.AcceptedQty), 0) AS AcceptedQty,
          COUNT(DISTINCT grl.GoodsReceiptID) AS GoodsReceiptCount
        FROM POGoodsReceiptLines grl
        INNER JOIN POGoodsReceipts gr ON gr.ID = grl.GoodsReceiptID
        WHERE gr.Status = 'Posted' AND grl.POItemSupplierId IS NOT NULL
        GROUP BY grl.POItemSupplierId
      ) accepted ON accepted.POItemSupplierId = pis.Id
      WHERE ${conditions.join(" AND ")}
    `
    return { sql, params }
  }

  const branches = []
  if (includeTyres) branches.push(buildTyreQuery())
  if (includeBatteries) branches.push(buildBatteryQuery())
  if (includeUnified) branches.push(buildUnifiedQuery())

  if (branches.length === 0) return []

  const unionSql = branches.map((b) => b.sql).join("\nUNION ALL\n")
  const allParams = branches.flatMap((b) => b.params)

  const fullSql = `
    SELECT * FROM (
      ${unionSql}
    )
    ORDER BY
      ExpectedDeliveryDate IS NULL,
      ExpectedDeliveryDate ASC,
      POID DESC,
      PoTyresID ASC,
      SupplierName ASC
  `

  return db.prepare(fullSql).all(...allParams)
}

exports.getPendingGoodsReceiptsPaged = (filters = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(filters.limit ?? filters.Limit) || 25, 100))
  const safePage = Math.max(1, Number(filters.page ?? filters.Page) || 1)
  const all = exports.getPendingGoodsReceipts(filters)
  const search = String(filters.search ?? filters.Search ?? "").trim().toLowerCase()
  const filtered = search
    ? all.filter((row) =>
        [
          row.POID,
          row.SupplierName,
          row.SupplierCode,
          row.Brand,
          row.Size,
          row.Model,
          row.ProductCode,
          row.ProductName,
          row.ProductTypeName,
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(search)),
      )
    : all

  const total = filtered.length
  const offset = (safePage - 1) * safeLimit
  const items = filtered.slice(offset, offset + safeLimit)
  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  }
}