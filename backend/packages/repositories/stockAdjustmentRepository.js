const db = require("../database/connection")

const ADJUSTMENT_HEADER_SELECT = `
  SELECT
    sa.ID,
    sa.AdjustmentNo,
    sa.Category,
    sa.BranchID,
    br.BranchName,
    sa.LocationID,
    CASE
      WHEN sa.Category = 'battery' THEN bl.LocationName
      ELSE sl.LocationName
    END AS LocationName,
    CASE
      WHEN sa.Category = 'battery' THEN bl.LocationCode
      ELSE sl.LocationCode
    END AS LocationCode,
    sa.ReasonCode,
    sa.Status,
    sa.AdjustmentDate,
    sa.ReferenceNo,
    sa.Notes,
    sa.TotalValueImpact,
    sa.RequestedBy,
    sa.ApprovedBy,
    sa.ApprovedAt,
    sa.ReviewNote,
    sa.CreatedAt,
    (SELECT COUNT(*) FROM StockAdjustmentLine sal WHERE sal.AdjustmentID = sa.ID) AS LineCount,
    (SELECT COALESCE(SUM(sal.AdjustmentQty), 0) FROM StockAdjustmentLine sal WHERE sal.AdjustmentID = sa.ID) AS NetQtyDelta
  FROM StockAdjustment sa
  INNER JOIN BranchM br ON br.Id = sa.BranchID
  LEFT JOIN StorageLocationM sl ON sa.Category = 'tyre' AND sl.Id = sa.LocationID
  LEFT JOIN BatteryLocationM bl ON sa.Category = 'battery' AND bl.Id = sa.LocationID
`

exports.createAdjustment = (data) => {
  const result = db
    .prepare(`
      INSERT INTO StockAdjustment (
        AdjustmentNo,
        Category,
        BranchID,
        LocationID,
        ReasonCode,
        Status,
        AdjustmentDate,
        ReferenceNo,
        Notes,
        TotalValueImpact,
        RequestedBy,
        ApprovedBy,
        ApprovedAt,
        ReviewNote
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.AdjustmentNo,
      data.Category,
      data.BranchID,
      data.LocationID,
      data.ReasonCode,
      data.Status ?? "PENDING",
      data.AdjustmentDate,
      data.ReferenceNo ?? null,
      data.Notes,
      data.TotalValueImpact ?? 0,
      data.RequestedBy ?? null,
      data.ApprovedBy ?? null,
      data.ApprovedAt ?? null,
      data.ReviewNote ?? null,
    )

  return Number(result.lastInsertRowid)
}

exports.createAdjustmentLine = (line) => {
  const result = db
    .prepare(`
      INSERT INTO StockAdjustmentLine (
        AdjustmentID,
        TyreID,
        BatteryID,
        StorageManagerID,
        BatchID,
        DOT,
        BatchCode,
        MfgDate,
        ExpiryDate,
        SystemQtyBefore,
        AdjustmentQty,
        SystemQtyAfter,
        UnitCost,
        LineValueImpact,
        LineNote
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      line.AdjustmentID,
      line.TyreID ?? null,
      line.BatteryID ?? null,
      line.StorageManagerID ?? null,
      line.BatchID ?? null,
      line.DOT ?? null,
      line.BatchCode ?? null,
      line.MfgDate ?? null,
      line.ExpiryDate ?? null,
      line.SystemQtyBefore,
      line.AdjustmentQty,
      line.SystemQtyAfter,
      line.UnitCost ?? 0,
      line.LineValueImpact ?? 0,
      line.LineNote ?? null,
    )

  return Number(result.lastInsertRowid)
}

exports.getAdjustmentLinesByAdjustmentId = (adjustmentId) => {
  return db
    .prepare(`
      SELECT
        sal.ID,
        sal.AdjustmentID,
        sal.TyreID,
        sal.BatteryID,
        sal.StorageManagerID,
        sal.BatchID,
        sal.DOT,
        sal.BatchCode,
        sal.MfgDate,
        sal.ExpiryDate,
        sal.SystemQtyBefore,
        sal.AdjustmentQty,
        sal.SystemQtyAfter,
        sal.UnitCost,
        sal.LineValueImpact,
        sal.LineNote,
        sal.CreatedAt,
        t.Brand AS TyreBrand,
        t.Size AS TyreSize,
        t.Pattern AS TyrePattern,
        b.Brand AS BatteryBrand,
        b.Model AS BatteryModel,
        b.Capacity AS BatteryCapacity,
        b.Voltage AS BatteryVoltage
      FROM StockAdjustmentLine sal
      LEFT JOIN TyreM t ON t.Id = sal.TyreID
      LEFT JOIN BatteryM b ON b.Id = sal.BatteryID
      WHERE sal.AdjustmentID = ?
      ORDER BY sal.ID ASC
    `)
    .all(adjustmentId)
}

exports.getAdjustmentById = (id) => {
  const header = db
    .prepare(`${ADJUSTMENT_HEADER_SELECT} WHERE sa.ID = ?`)
    .get(id)

  if (!header) return null
  return {
    ...header,
    Lines: exports.getAdjustmentLinesByAdjustmentId(header.ID),
  }
}

exports.getAdjustments = (filters = {}) => {
  const conditions = []
  const params = []

  if (filters.category && filters.category !== "all") {
    conditions.push("sa.Category = ?")
    params.push(filters.category)
  }
  if (filters.status && filters.status !== "all") {
    conditions.push("sa.Status = ?")
    params.push(filters.status)
  }
  if (filters.reasonCode && filters.reasonCode !== "all") {
    conditions.push("sa.ReasonCode = ?")
    params.push(filters.reasonCode)
  }
  if (filters.branchId) {
    conditions.push("sa.BranchID = ?")
    params.push(Number(filters.branchId))
  }
  if (filters.fromDate) {
    conditions.push("sa.AdjustmentDate >= ?")
    params.push(filters.fromDate)
  }
  if (filters.toDate) {
    conditions.push("sa.AdjustmentDate <= ?")
    params.push(filters.toDate)
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`
    conditions.push(`(
      LOWER(sa.AdjustmentNo) LIKE ?
      OR LOWER(COALESCE(sa.ReferenceNo, '')) LIKE ?
      OR LOWER(sa.Notes) LIKE ?
      OR LOWER(br.BranchName) LIKE ?
    )`)
    params.push(q, q, q, q)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  return db
    .prepare(`${ADJUSTMENT_HEADER_SELECT} ${whereClause} ORDER BY sa.ID DESC`)
    .all(...params)
}

exports.updateAdjustmentLineApplied = (lineId, {
  storageManagerId,
  batchId,
  systemQtyBefore,
  systemQtyAfter,
}) => {
  db.prepare(`
    UPDATE StockAdjustmentLine
    SET StorageManagerID = COALESCE(?, StorageManagerID),
        BatchID = COALESCE(?, BatchID),
        SystemQtyBefore = ?,
        SystemQtyAfter = ?
    WHERE ID = ?
  `).run(storageManagerId ?? null, batchId ?? null, systemQtyBefore, systemQtyAfter, lineId)
}

exports.markAdjustmentApproved = (id, { approvedBy, approvedAt, reviewNote }) => {
  db.prepare(`
    UPDATE StockAdjustment
    SET Status = 'APPROVED',
        ApprovedBy = ?,
        ApprovedAt = ?,
        ReviewNote = ?
    WHERE ID = ?
  `).run(approvedBy ?? null, approvedAt, reviewNote ?? null, id)
}

exports.markAdjustmentRejected = (id, { approvedBy, approvedAt, reviewNote }) => {
  db.prepare(`
    UPDATE StockAdjustment
    SET Status = 'REJECTED',
        ApprovedBy = ?,
        ApprovedAt = ?,
        ReviewNote = ?
    WHERE ID = ?
  `).run(approvedBy ?? null, approvedAt, reviewNote ?? null, id)
}

exports.getAdjustmentSummary = (filters = {}) => {
  const conditions = []
  const params = []

  if (filters.category && filters.category !== "all") {
    conditions.push("sa.Category = ?")
    params.push(filters.category)
  }
  if (filters.branchId) {
    conditions.push("sa.BranchID = ?")
    params.push(Number(filters.branchId))
  }
  if (filters.fromDate) {
    conditions.push("sa.AdjustmentDate >= ?")
    params.push(filters.fromDate)
  }
  if (filters.toDate) {
    conditions.push("sa.AdjustmentDate <= ?")
    params.push(filters.toDate)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""

  const totals = db
    .prepare(`
      SELECT
        COUNT(*) AS TotalCount,
        SUM(CASE WHEN sa.Status = 'PENDING' THEN 1 ELSE 0 END) AS PendingCount,
        SUM(CASE WHEN sa.Status = 'APPROVED' THEN 1 ELSE 0 END) AS ApprovedCount,
        SUM(CASE WHEN sa.Status = 'REJECTED' THEN 1 ELSE 0 END) AS RejectedCount,
        COALESCE(SUM(CASE WHEN sa.Status = 'APPROVED' AND sa.TotalValueImpact < 0 THEN ABS(sa.TotalValueImpact) ELSE 0 END), 0) AS ApprovedShrinkageValue,
        COALESCE(SUM(CASE WHEN sa.Status = 'APPROVED' AND sa.TotalValueImpact > 0 THEN sa.TotalValueImpact ELSE 0 END), 0) AS ApprovedGainValue,
        COALESCE(SUM(CASE WHEN sa.Status = 'APPROVED' THEN sa.TotalValueImpact ELSE 0 END), 0) AS NetApprovedImpact
      FROM StockAdjustment sa
      ${whereClause}
    `)
    .get(...params)

  const byReasonRows = db
    .prepare(`
      SELECT
        sa.ReasonCode,
        COUNT(*) AS Count,
        COALESCE(SUM(sa.TotalValueImpact), 0) AS NetImpact
      FROM StockAdjustment sa
      ${whereClause ? `${whereClause} AND sa.Status = 'APPROVED'` : "WHERE sa.Status = 'APPROVED'"}
      GROUP BY sa.ReasonCode
      ORDER BY ABS(NetImpact) DESC
    `)
    .all(...params)

  const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100

  return {
    totalCount: Number(totals?.TotalCount ?? 0),
    pendingCount: Number(totals?.PendingCount ?? 0),
    approvedCount: Number(totals?.ApprovedCount ?? 0),
    rejectedCount: Number(totals?.RejectedCount ?? 0),
    approvedShrinkageValue: round2(totals?.ApprovedShrinkageValue ?? 0),
    approvedGainValue: round2(totals?.ApprovedGainValue ?? 0),
    netApprovedImpact: round2(totals?.NetApprovedImpact ?? 0),
    byReason: byReasonRows.map((r) => ({
      reasonCode: r.ReasonCode,
      count: Number(r.Count ?? 0),
      netImpact: round2(r.NetImpact ?? 0),
    })),
  }
}
