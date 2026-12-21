const db = require("../database/connection")

const TRANSFER_HEADER_SELECT = `
  SELECT
    st.ID,
    st.TransferNo,
    st.Category,
    st.ProductTypeId,
    pt.Code AS ProductTypeCode,
    pt.Name AS ProductTypeName,
    st.FromBranchID,
    fb.BranchName AS FromBranchName,
    st.ToBranchID,
    tb.BranchName AS ToBranchName,
    st.FromLocationID,
    CASE
      WHEN st.ProductTypeId IS NOT NULL OR EXISTS (
        SELECT 1 FROM StockTransferLine stlp WHERE stlp.TransferID = st.ID AND stlp.ProductId IS NOT NULL
      ) THEN fsl.LocationName
      WHEN st.Category = 'battery' THEN fbl.LocationName
      ELSE fsl.LocationName
    END AS FromLocationName,
    CASE
      WHEN st.ProductTypeId IS NOT NULL OR EXISTS (
        SELECT 1 FROM StockTransferLine stlp WHERE stlp.TransferID = st.ID AND stlp.ProductId IS NOT NULL
      ) THEN fsl.LocationCode
      WHEN st.Category = 'battery' THEN fbl.LocationCode
      ELSE fsl.LocationCode
    END AS FromLocationCode,
    st.ToLocationID,
    CASE
      WHEN st.ProductTypeId IS NOT NULL OR EXISTS (
        SELECT 1 FROM StockTransferLine stlp WHERE stlp.TransferID = st.ID AND stlp.ProductId IS NOT NULL
      ) THEN tsl.LocationName
      WHEN st.Category = 'battery' THEN tbl.LocationName
      ELSE tsl.LocationName
    END AS ToLocationName,
    CASE
      WHEN st.ProductTypeId IS NOT NULL OR EXISTS (
        SELECT 1 FROM StockTransferLine stlp WHERE stlp.TransferID = st.ID AND stlp.ProductId IS NOT NULL
      ) THEN tsl.LocationCode
      WHEN st.Category = 'battery' THEN tbl.LocationCode
      ELSE tsl.LocationCode
    END AS ToLocationCode,
    st.Status,
    st.TransferDate,
    st.VehicleNo,
    st.DriverName,
    st.Notes,
    st.CreatedBy,
    st.DispatchedBy,
    st.DispatchedAt,
    st.ReceivedBy,
    st.ReceivedAt,
    st.CancelledBy,
    st.CancelledAt,
    st.CancelReason,
    st.CreatedAt,
    (SELECT COUNT(*) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS LineCount,
    (SELECT COALESCE(SUM(stl.RequestedQty), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS TotalRequestedQty,
    (SELECT COALESCE(SUM(stl.DispatchedQty), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS TotalDispatchedQty,
    (SELECT COALESCE(SUM(stl.ReceivedQty), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS TotalReceivedQty,
    (SELECT COALESCE(SUM(stl.VarianceQty), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS TotalVarianceQty,
    (SELECT COALESCE(SUM(stl.RequestedQty * stl.UnitCost), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID) AS TotalValue
  FROM StockTransfer st
  INNER JOIN BranchM fb ON fb.Id = st.FromBranchID
  INNER JOIN BranchM tb ON tb.Id = st.ToBranchID
  LEFT JOIN ProductTypeM pt ON pt.Id = st.ProductTypeId
  LEFT JOIN StorageLocationM fsl ON (st.Category = 'tyre' OR st.ProductTypeId IS NOT NULL) AND fsl.Id = st.FromLocationID
  LEFT JOIN StorageLocationM tsl ON (st.Category = 'tyre' OR st.ProductTypeId IS NOT NULL) AND tsl.Id = st.ToLocationID
  LEFT JOIN BatteryLocationM fbl ON st.Category = 'battery' AND st.ProductTypeId IS NULL AND fbl.Id = st.FromLocationID
  LEFT JOIN BatteryLocationM tbl ON st.Category = 'battery' AND st.ProductTypeId IS NULL AND tbl.Id = st.ToLocationID
`

exports.createTransfer = (data) => {
  const result = db
    .prepare(`
      INSERT INTO StockTransfer (
        TransferNo,
        Category,
        ProductTypeId,
        FromBranchID,
        ToBranchID,
        FromLocationID,
        ToLocationID,
        Status,
        TransferDate,
        VehicleNo,
        DriverName,
        Notes,
        CreatedBy
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.TransferNo,
      data.Category,
      data.ProductTypeId ?? null,
      data.FromBranchID,
      data.ToBranchID,
      data.FromLocationID,
      data.ToLocationID,
      data.Status ?? "DRAFT",
      data.TransferDate,
      data.VehicleNo ?? null,
      data.DriverName ?? null,
      data.Notes ?? null,
      data.CreatedBy ?? null,
    )

  return Number(result.lastInsertRowid)
}

exports.createTransferLine = (line) => {
  const result = db
    .prepare(`
      INSERT INTO StockTransferLine (
        TransferID,
        TyreID,
        BatteryID,
        ProductId,
        SourceStorageManagerID,
        SourceProductStorageId,
        SourceBatchID,
        SourceProductBatchId,
        DOT,
        DotOrSerial,
        BatchCode,
        MfgDate,
        ExpiryDate,
        RequestedQty,
        DispatchedQty,
        ReceivedQty,
        VarianceQty,
        UnitCost,
        VarianceReason,
        DestinationStorageManagerID,
        DestinationProductStorageId,
        DestinationBatchID,
        DestinationProductBatchId
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      line.TransferID,
      line.TyreID ?? null,
      line.BatteryID ?? null,
      line.ProductId ?? null,
      line.SourceStorageManagerID ?? null,
      line.SourceProductStorageId ?? null,
      line.SourceBatchID ?? null,
      line.SourceProductBatchId ?? null,
      line.DOT ?? null,
      line.DotOrSerial ?? null,
      line.BatchCode ?? null,
      line.MfgDate ?? null,
      line.ExpiryDate ?? null,
      line.RequestedQty,
      line.DispatchedQty ?? 0,
      line.ReceivedQty ?? 0,
      line.VarianceQty ?? 0,
      line.UnitCost ?? 0,
      line.VarianceReason ?? null,
      line.DestinationStorageManagerID ?? null,
      line.DestinationProductStorageId ?? null,
      line.DestinationBatchID ?? null,
      line.DestinationProductBatchId ?? null,
    )

  return Number(result.lastInsertRowid)
}

exports.getTransferLinesByTransferId = (transferId) => {
  return db
    .prepare(`
      SELECT
        stl.ID,
        stl.TransferID,
        stl.TyreID,
        stl.BatteryID,
        stl.ProductId,
        stl.SourceStorageManagerID,
        stl.SourceProductStorageId,
        stl.SourceBatchID,
        stl.SourceProductBatchId,
        stl.DOT,
        stl.DotOrSerial,
        stl.BatchCode,
        stl.MfgDate,
        stl.ExpiryDate,
        stl.RequestedQty,
        stl.DispatchedQty,
        stl.ReceivedQty,
        stl.VarianceQty,
        stl.UnitCost,
        stl.VarianceReason,
        stl.DestinationStorageManagerID,
        stl.DestinationProductStorageId,
        stl.DestinationBatchID,
        stl.DestinationProductBatchId,
        stl.CreatedAt,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        p.Brand AS ProductBrand,
        p.Model AS ProductModel,
        t.Brand AS TyreBrand,
        t.Size AS TyreSize,
        t.Pattern AS TyrePattern,
        b.Brand AS BatteryBrand,
        b.Model AS BatteryModel,
        b.Capacity AS BatteryCapacity,
        b.Voltage AS BatteryVoltage
      FROM StockTransferLine stl
      LEFT JOIN ProductM p ON p.Id = stl.ProductId
      LEFT JOIN TyreM t ON t.Id = stl.TyreID
      LEFT JOIN BatteryM b ON b.Id = stl.BatteryID
      WHERE stl.TransferID = ?
      ORDER BY stl.ID ASC
    `)
    .all(transferId)
}

exports.getTransferById = (id) => {
  const header = db
    .prepare(`${TRANSFER_HEADER_SELECT} WHERE st.ID = ?`)
    .get(id)

  if (!header) return null
  return {
    ...header,
    Lines: exports.getTransferLinesByTransferId(header.ID),
  }
}

exports.getTransfers = (filters = {}) => {
  const conditions = []
  const params = []

  if (filters.productTypeId) {
    conditions.push("st.ProductTypeId = ?")
    params.push(Number(filters.productTypeId))
  }
  if (filters.category && filters.category !== "all") {
    conditions.push("st.Category = ?")
    params.push(filters.category)
  }
  if (filters.status && filters.status !== "all") {
    conditions.push("st.Status = ?")
    params.push(filters.status)
  }
  if (filters.fromBranchId) {
    conditions.push("st.FromBranchID = ?")
    params.push(Number(filters.fromBranchId))
  }
  if (filters.toBranchId) {
    conditions.push("st.ToBranchID = ?")
    params.push(Number(filters.toBranchId))
  }
  if (filters.branchId) {
    conditions.push("(st.FromBranchID = ? OR st.ToBranchID = ?)")
    params.push(Number(filters.branchId), Number(filters.branchId))
  }
  if (filters.fromDate) {
    conditions.push("st.TransferDate >= ?")
    params.push(filters.fromDate)
  }
  if (filters.toDate) {
    conditions.push("st.TransferDate <= ?")
    params.push(filters.toDate)
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`
    conditions.push(`(
      LOWER(st.TransferNo) LIKE ?
      OR LOWER(COALESCE(st.VehicleNo, '')) LIKE ?
      OR LOWER(COALESCE(st.DriverName, '')) LIKE ?
      OR LOWER(fb.BranchName) LIKE ?
      OR LOWER(tb.BranchName) LIKE ?
      OR LOWER(COALESCE(st.Notes, '')) LIKE ?
    )`)
    params.push(q, q, q, q, q, q)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  return db
    .prepare(`${TRANSFER_HEADER_SELECT} ${whereClause} ORDER BY st.ID DESC`)
    .all(...params)
}

exports.markTransferDispatched = (id, { dispatchedBy, dispatchedAt, vehicleNo, driverName }) => {
  db.prepare(`
    UPDATE StockTransfer
    SET Status = 'IN_TRANSIT',
        DispatchedBy = ?,
        DispatchedAt = ?,
        VehicleNo = COALESCE(?, VehicleNo),
        DriverName = COALESCE(?, DriverName)
    WHERE ID = ?
  `).run(dispatchedBy ?? null, dispatchedAt, vehicleNo ?? null, driverName ?? null, id)
}

exports.updateTransferLineDispatched = (lineId, dispatchedQty) => {
  db.prepare(`
    UPDATE StockTransferLine
    SET DispatchedQty = ?
    WHERE ID = ?
  `).run(dispatchedQty, lineId)
}

exports.markTransferReceived = (id, { status, receivedBy, receivedAt }) => {
  db.prepare(`
    UPDATE StockTransfer
    SET Status = ?,
        ReceivedBy = ?,
        ReceivedAt = ?
    WHERE ID = ?
  `).run(status, receivedBy ?? null, receivedAt, id)
}

exports.updateTransferLineReceived = (lineId, {
  receivedQty,
  varianceQty,
  varianceReason,
  destinationStorageManagerId,
  destinationProductStorageId,
  destinationBatchId,
  destinationProductBatchId,
}) => {
  db.prepare(`
    UPDATE StockTransferLine
    SET ReceivedQty = ?,
        VarianceQty = ?,
        VarianceReason = ?,
        DestinationStorageManagerID = COALESCE(?, DestinationStorageManagerID),
        DestinationProductStorageId = COALESCE(?, DestinationProductStorageId),
        DestinationBatchID = COALESCE(?, DestinationBatchID),
        DestinationProductBatchId = COALESCE(?, DestinationProductBatchId)
    WHERE ID = ?
  `).run(
    receivedQty,
    varianceQty,
    varianceReason ?? null,
    destinationStorageManagerId ?? null,
    destinationProductStorageId ?? null,
    destinationBatchId ?? null,
    destinationProductBatchId ?? null,
    lineId,
  )
}

exports.markTransferCancelled = (id, { cancelledBy, cancelledAt, cancelReason }) => {
  db.prepare(`
    UPDATE StockTransfer
    SET Status = 'CANCELLED',
        CancelledBy = ?,
        CancelledAt = ?,
        CancelReason = ?
    WHERE ID = ?
  `).run(cancelledBy ?? null, cancelledAt, cancelReason ?? null, id)
}

exports.getTransferSummary = (filters = {}) => {
  const conditions = []
  const params = []

  if (filters.productTypeId) {
    conditions.push("st.ProductTypeId = ?")
    params.push(Number(filters.productTypeId))
  }
  if (filters.category && filters.category !== "all") {
    conditions.push("st.Category = ?")
    params.push(filters.category)
  }
  if (filters.branchId) {
    conditions.push("(st.FromBranchID = ? OR st.ToBranchID = ?)")
    params.push(Number(filters.branchId), Number(filters.branchId))
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS TotalCount,
        SUM(CASE WHEN st.Status = 'DRAFT' THEN 1 ELSE 0 END) AS DraftCount,
        SUM(CASE WHEN st.Status = 'IN_TRANSIT' THEN 1 ELSE 0 END) AS InTransitCount,
        SUM(CASE WHEN st.Status IN ('RECEIVED', 'PARTIAL_RECEIVED') THEN 1 ELSE 0 END) AS ReceivedCount,
        SUM(CASE WHEN st.Status = 'PARTIAL_RECEIVED' THEN 1 ELSE 0 END) AS PartialReceivedCount,
        SUM(CASE WHEN st.Status = 'CANCELLED' THEN 1 ELSE 0 END) AS CancelledCount,
        COALESCE(SUM(CASE WHEN st.Status = 'IN_TRANSIT' THEN (
          SELECT COALESCE(SUM(stl.DispatchedQty), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID
        ) ELSE 0 END), 0) AS InTransitUnits,
        COALESCE(SUM(CASE WHEN st.Status = 'IN_TRANSIT' THEN (
          SELECT COALESCE(SUM(stl.DispatchedQty * stl.UnitCost), 0) FROM StockTransferLine stl WHERE stl.TransferID = st.ID
        ) ELSE 0 END), 0) AS InTransitValue
      FROM StockTransfer st
      ${whereClause}
    `)
    .get(...params)

  return {
    totalCount: Number(row?.TotalCount ?? 0),
    draftCount: Number(row?.DraftCount ?? 0),
    inTransitCount: Number(row?.InTransitCount ?? 0),
    receivedCount: Number(row?.ReceivedCount ?? 0),
    partialReceivedCount: Number(row?.PartialReceivedCount ?? 0),
    cancelledCount: Number(row?.CancelledCount ?? 0),
    inTransitUnits: Number(row?.InTransitUnits ?? 0),
    inTransitValue: Math.round((Number(row?.InTransitValue ?? 0) + Number.EPSILON) * 100) / 100,
  }
}
