const db = require("../database/connection")

/**
 * Creates a new sales target.
 */
exports.createTarget = (data) => {
  const result = db
    .prepare(`
      INSERT INTO SalesTargets (
        SalesRepID,
        PeriodType,
        StartDate,
        EndDate,
        TargetAmount,
        TargetQty,
        Category,
        Notes,
        CreatedBy,
        CreatedAt,
        UpdatedAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'), datetime('now', 'localtime'))
    `)
    .run(
      data.SalesRepID,
      data.PeriodType,
      data.StartDate,
      data.EndDate,
      data.TargetAmount || 0,
      data.TargetQty || 0,
      data.Category || "all",
      data.Notes || null,
      data.CreatedBy || null
    )

  return exports.getTargetById(result.lastInsertRowid)
}

/**
 * Updates an existing sales target.
 */
exports.updateTarget = (id, data) => {
  const result = db
    .prepare(`
      UPDATE SalesTargets
      SET
        StartDate = COALESCE(?, StartDate),
        EndDate = COALESCE(?, EndDate),
        Category = COALESCE(?, Category),
        TargetAmount = COALESCE(?, TargetAmount),
        TargetQty = COALESCE(?, TargetQty),
        Notes = ?,
        UpdatedAt = datetime('now', 'localtime')
      WHERE TargetID = ?
    `)
    .run(
      data.StartDate !== undefined ? data.StartDate : null,
      data.EndDate !== undefined ? data.EndDate : null,
      data.Category !== undefined ? data.Category : null,
      data.TargetAmount !== undefined ? data.TargetAmount : null,
      data.TargetQty !== undefined ? data.TargetQty : null,
      data.Notes !== undefined ? data.Notes : null,
      id
    )

  if (result.changes === 0) return null
  return exports.getTargetById(id)
}

/**
 * Deletes a sales target.
 */
exports.deleteTarget = (id) => {
  return db.prepare("DELETE FROM SalesTargets WHERE TargetID = ?").run(id)
}

/**
 * Gets a sales target by ID with SalesRep and Creator metadata.
 */
exports.getTargetById = (id) => {
  return db
    .prepare(`
      SELECT
        t.*,
        u.displayName AS SalesRepName,
        u.username AS SalesRepUsername,
        creator.displayName AS CreatedByName
      FROM SalesTargets t
      JOIN users u ON u.id = t.SalesRepID
      LEFT JOIN users creator ON creator.id = t.CreatedBy
      WHERE t.TargetID = ?
    `)
    .get(id)
}

/**
 * Checks if a target with the same (SalesRepID, PeriodType, StartDate, Category) already exists.
 */
exports.findDuplicateTarget = (repId, periodType, startDate, category, excludeTargetId = null) => {
  let query = `
    SELECT TargetID
    FROM SalesTargets
    WHERE SalesRepID = ? AND PeriodType = ? AND StartDate = ? AND Category = ?
  `
  const params = [repId, periodType, startDate, category || "all"]
  if (excludeTargetId) {
    query += " AND TargetID != ?"
    params.push(excludeTargetId)
  }
  return db.prepare(query).get(...params)
}

/**
 * Retrieves all sales targets matching optional filters.
 */
exports.getAllTargets = ({ repId, periodType, category, fromDate, toDate, activeOnly } = {}) => {
  const conditions = ["1=1"]
  const params = []

  if (repId) {
    conditions.push("t.SalesRepID = ?")
    params.push(Number(repId))
  }

  if (periodType && periodType !== "all") {
    conditions.push("t.PeriodType = ?")
    params.push(periodType)
  }

  if (category && category !== "all") {
    conditions.push("t.Category = ?")
    params.push(category)
  }

  if (activeOnly === true || activeOnly === "true" || activeOnly === 1) {
    const today = formatLocalDate(new Date())
    conditions.push("t.StartDate <= ?")
    conditions.push("t.EndDate >= ?")
    params.push(today, today)
  }

  if (fromDate) {
    conditions.push("t.EndDate >= ?")
    params.push(fromDate)
  }

  if (toDate) {
    conditions.push("t.StartDate <= ?")
    params.push(toDate)
  }

  const query = `
    SELECT
      t.*,
      u.displayName AS SalesRepName,
      u.username AS SalesRepUsername,
      creator.displayName AS CreatedByName
    FROM SalesTargets t
    JOIN users u ON u.id = t.SalesRepID
    LEFT JOIN users creator ON creator.id = t.CreatedBy
    WHERE ${conditions.join(" AND ")}
    ORDER BY t.StartDate DESC, t.TargetID DESC
  `

  return db.prepare(query).all(...params)
}

function formatLocalDate(d = new Date()) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Retrieves prior targets for the same rep, period type, and category that ended
 * strictly before `beforeDate`, ordered chronologically for carry-forward calculation.
 */
exports.getPriorTargetsForChain = ({ repId, periodType, category = "all", beforeDate }) => {
  return db
    .prepare(`
      SELECT
        TargetID,
        SalesRepID,
        PeriodType,
        StartDate,
        EndDate,
        TargetAmount,
        TargetQty,
        Category
      FROM SalesTargets
      WHERE SalesRepID = ?
        AND PeriodType = ?
        AND Category = ?
        AND EndDate < ?
      ORDER BY StartDate ASC, TargetID ASC
    `)
    .all(Number(repId), periodType, category || "all", beforeDate)
}

/**
 * Retrieves active targets for a specific sales representative on a given date.
 */
exports.getActiveTargetsForRep = (repId, referenceDate) => {
  const date = referenceDate || formatLocalDate(new Date())
  return db
    .prepare(`
      SELECT
        t.*,
        u.displayName AS SalesRepName,
        u.username AS SalesRepUsername
      FROM SalesTargets t
      JOIN users u ON u.id = t.SalesRepID
      WHERE t.SalesRepID = ?
        AND t.StartDate <= ?
        AND t.EndDate >= ?
      ORDER BY
        CASE t.PeriodType
          WHEN 'daily' THEN 1
          WHEN 'weekly' THEN 2
          WHEN 'monthly' THEN 3
          WHEN 'annually' THEN 4
          ELSE 5
        END ASC,
        t.TargetID DESC
    `)
    .all(repId, date, date)
}

/**
 * Computes actual approved sales figures (revenue & unit quantity) achieved
 * by a sales rep within a date window.
 */
exports.getActualSalesForRep = ({ repId, startDate, endDate, category = "all" }) => {
  const normalizedCategory = String(category || "all").toLowerCase()
  const hasCategoryFilter = normalizedCategory !== "all"
  const categoryFilter = hasCategoryFilter
    ? `AND (
        LOWER(COALESCE(s.Category, 'tyre')) = ?
        OR (
          LOWER(COALESCE(s.Category, 'tyre')) = 'unified'
          AND EXISTS (
            SELECT 1 FROM SOItems si_cat
            INNER JOIN ProductTypeM pt_cat ON pt_cat.Id = si_cat.ProductTypeId
            WHERE si_cat.SOId = s.SoID AND LOWER(pt_cat.Code) = ?
          )
        )
      )`
    : ""
  const params = []
  if (hasCategoryFilter) {
    params.push(normalizedCategory, normalizedCategory)
  }
  params.push(repId, repId, repId, repId, repId, startDate, endDate)
  if (hasCategoryFilter) {
    params.push(normalizedCategory, normalizedCategory)
  }

  const unifiedAmountSql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(si.LineTotal), 0) FROM SOItems si INNER JOIN ProductTypeM pt ON pt.Id = si.ProductTypeId WHERE si.SOId = s.SoID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(si.LineTotal), 0) FROM SOItems si WHERE si.SOId = s.SoID)`
  const unifiedQtySql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(si.Quantity), 0) FROM SOItems si INNER JOIN ProductTypeM pt ON pt.Id = si.ProductTypeId WHERE si.SOId = s.SoID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(si.Quantity), 0) FROM SOItems si WHERE si.SOId = s.SoID)`

  const query = `
    SELECT
      COUNT(DISTINCT s.SoID) AS orderCount,
      COALESCE(SUM(
        CASE
          WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
            ${unifiedAmountSql}
          WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
            (SELECT COALESCE(SUM(sb.Price * sb.Qty * (1 - COALESCE(sb.Discount, 0) / 100.0)), 0) FROM SoBatteries sb WHERE sb.SoID = s.SoID)
          ELSE
            (SELECT COALESCE(SUM(st.Price * st.Qty * (1 - COALESCE(st.Discount, 0) / 100.0)), 0) FROM SoTyres st WHERE st.SoID = s.SoID)
        END
      ), 0) AS actualAmount,
      COALESCE(SUM(
        CASE
          WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
            ${unifiedQtySql}
          WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
            (SELECT COALESCE(SUM(sb.Qty), 0) FROM SoBatteries sb WHERE sb.SoID = s.SoID)
          ELSE
            (SELECT COALESCE(SUM(st.Qty), 0) FROM SoTyres st WHERE st.SoID = s.SoID)
        END
      ), 0) AS actualQty
    FROM SO s
    WHERE (
      s.SalesRepID = ?
      OR EXISTS (
        SELECT 1 FROM Inquiry i WHERE i.ConvertedSOID = s.SoID AND i.SalesRepID = ?
      )
      OR EXISTS (
        SELECT 1 FROM InquirySO iso
        INNER JOIN Inquiry i2 ON i2.InquiryID = iso.InquiryID
        WHERE iso.SOID = s.SoID AND i2.SalesRepID = ?
      )
      OR EXISTS (
        SELECT 1 FROM PreSale ps WHERE ps.ConvertedSOID = s.SoID AND ps.SalesRepID = ?
      )
      OR EXISTS (
        SELECT 1 FROM PreSaleSO pso
        INNER JOIN PreSale ps2 ON ps2.PreSaleID = pso.PreSaleID
        WHERE pso.SOID = s.SoID AND ps2.SalesRepID = ?
      )
    )
    AND (s.IsAdminApproved = 1 OR LOWER(COALESCE(s.Category, 'tyre')) = 'unified')
    AND substr(COALESCE(s.Date, s.CreatedDateTime), 1, 10) BETWEEN ? AND ?
    ${categoryFilter}
  `

  const result = db.prepare(query).get(...params)
  return {
    orderCount: result ? Number(result.orderCount) || 0 : 0,
    actualAmount: result ? Number(result.actualAmount) || 0 : 0,
    actualQty: result ? Number(result.actualQty) || 0 : 0,
  }
}

/**
 * Computes pending inquiry pipeline (open inquiries not yet counted as approved SOs)
 * for a sales rep within a target period so target cards can display a live forecast
 * without double-counting inquiries once their SO is approved.
 */
exports.getPendingInquiryPipelineForRep = ({ repId, startDate, endDate, category = "all" }) => {
  const normalizedCategory = String(category || "all").toLowerCase()
  const hasCategoryFilter = normalizedCategory !== "all"
  const categoryFilter = hasCategoryFilter
    ? `AND (
        LOWER(COALESCE(i.Category, 'tyre')) = ?
        OR (
          LOWER(COALESCE(i.Category, 'tyre')) = 'unified'
          AND EXISTS (
            SELECT 1 FROM InquiryItems ii_cat
            INNER JOIN ProductTypeM pt_cat ON pt_cat.Id = ii_cat.ProductTypeId
            WHERE ii_cat.InquiryID = i.InquiryID AND LOWER(pt_cat.Code) = ?
          )
        )
      )`
    : ""
  const params = []
  if (hasCategoryFilter) {
    params.push(normalizedCategory, normalizedCategory)
  }
  params.push(repId, startDate, endDate)
  if (hasCategoryFilter) {
    params.push(normalizedCategory, normalizedCategory)
  }

  const unifiedAmountSql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(ii.LineTotal), 0) FROM InquiryItems ii INNER JOIN ProductTypeM pt ON pt.Id = ii.ProductTypeId WHERE ii.InquiryID = i.InquiryID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(ii.LineTotal), 0) FROM InquiryItems ii WHERE ii.InquiryID = i.InquiryID)`
  const unifiedQtySql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(ii.Quantity), 0) FROM InquiryItems ii INNER JOIN ProductTypeM pt ON pt.Id = ii.ProductTypeId WHERE ii.InquiryID = i.InquiryID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(ii.Quantity), 0) FROM InquiryItems ii WHERE ii.InquiryID = i.InquiryID)`

  const query = `
    SELECT
      COUNT(DISTINCT i.InquiryID) AS pendingInquiryCount,
      COALESCE(SUM(
        CASE
          WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'unified' THEN
            ${unifiedAmountSql}
          WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'battery' THEN
            (SELECT COALESCE(SUM(ib.Price * ib.Qty * (1 - COALESCE(ib.Discount, 0) / 100.0)), 0) FROM InquiryBatteries ib WHERE ib.InquiryID = i.InquiryID)
          ELSE
            (SELECT COALESCE(SUM(it.Price * it.Qty * (1 - COALESCE(it.Discount, 0) / 100.0)), 0) FROM InquiryTyres it WHERE it.InquiryID = i.InquiryID)
        END
      ), 0) AS pendingInquiryAmount,
      COALESCE(SUM(
        CASE
          WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'unified' THEN
            ${unifiedQtySql}
          WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'battery' THEN
            (SELECT COALESCE(SUM(ib.Qty), 0) FROM InquiryBatteries ib WHERE ib.InquiryID = i.InquiryID)
          ELSE
            (SELECT COALESCE(SUM(it.Qty), 0) FROM InquiryTyres it WHERE it.InquiryID = i.InquiryID)
        END
      ), 0) AS pendingInquiryQty
    FROM Inquiry i
    WHERE i.SalesRepID = ?
      AND COALESCE(i.IsCompleted, 0) = 0
      AND substr(i.Date, 1, 10) BETWEEN ? AND ?
      AND NOT EXISTS (
        SELECT 1
        FROM SO s
        WHERE (
          s.SoID = i.ConvertedSOID
          OR EXISTS (SELECT 1 FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID AND iso.SOID = s.SoID)
        )
        AND (s.IsAdminApproved = 1 OR LOWER(COALESCE(s.Category, 'tyre')) = 'unified')
      )
      ${categoryFilter}
  `

  const result = db.prepare(query).get(...params)

  const psCategoryFilter = hasCategoryFilter
    ? `AND EXISTS (
        SELECT 1 FROM PreSaleItems psi_cat
        INNER JOIN ProductTypeM pt_cat ON pt_cat.Id = psi_cat.ProductTypeId
        WHERE psi_cat.PreSaleId = ps.PreSaleID AND LOWER(pt_cat.Code) = ?
      )`
    : ""
  const psParams = []
  if (hasCategoryFilter) {
    psParams.push(normalizedCategory, normalizedCategory)
  }
  psParams.push(repId, startDate, endDate)
  if (hasCategoryFilter) {
    psParams.push(normalizedCategory)
  }
  const psAmountSql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(psi.LineTotal), 0) FROM PreSaleItems psi INNER JOIN ProductTypeM pt ON pt.Id = psi.ProductTypeId WHERE psi.PreSaleId = ps.PreSaleID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(psi.LineTotal), 0) FROM PreSaleItems psi WHERE psi.PreSaleId = ps.PreSaleID)`
  const psQtySql = hasCategoryFilter
    ? `(SELECT COALESCE(SUM(psi.Quantity), 0) FROM PreSaleItems psi INNER JOIN ProductTypeM pt ON pt.Id = psi.ProductTypeId WHERE psi.PreSaleId = ps.PreSaleID AND LOWER(pt.Code) = ?)`
    : `(SELECT COALESCE(SUM(psi.Quantity), 0) FROM PreSaleItems psi WHERE psi.PreSaleId = ps.PreSaleID)`

  const psQuery = `
    SELECT
      COUNT(DISTINCT ps.PreSaleID) AS pendingCount,
      COALESCE(SUM(${psAmountSql}), 0) AS pendingAmount,
      COALESCE(SUM(${psQtySql}), 0) AS pendingQty
    FROM PreSale ps
    WHERE ps.SalesRepID = ?
      AND COALESCE(ps.IsCompleted, 0) = 0
      AND substr(ps.Date, 1, 10) BETWEEN ? AND ?
      AND NOT EXISTS (
        SELECT 1
        FROM SO s
        WHERE (
          s.SoID = ps.ConvertedSOID
          OR EXISTS (SELECT 1 FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID AND pso.SOID = s.SoID)
        )
        AND (s.IsAdminApproved = 1 OR LOWER(COALESCE(s.Category, 'tyre')) = 'unified')
      )
      ${psCategoryFilter}
  `
  const psResult = db.prepare(psQuery).get(...psParams)

  return {
    pendingInquiryCount: (result ? Number(result.pendingInquiryCount) || 0 : 0) + (psResult ? Number(psResult.pendingCount) || 0 : 0),
    pendingInquiryAmount: (result ? Number(result.pendingInquiryAmount) || 0 : 0) + (psResult ? Number(psResult.pendingAmount) || 0 : 0),
    pendingInquiryQty: (result ? Number(result.pendingInquiryQty) || 0 : 0) + (psResult ? Number(psResult.pendingQty) || 0 : 0),
  }
}

/**
 * Returns all active users eligible to receive sales targets (SalesRep role or view_own permission).
 * Excludes Administrators (Role 1) and Super Administrators (Role 0), as admins only assign targets and do not receive them.
 */
exports.getEligibleSalesReps = () => {
  return db
    .prepare(`
      SELECT DISTINCT
        u.id,
        u.username,
        u.displayName,
        u.isActive
      FROM users u
      JOIN userRoles ur ON ur.userId = u.id
      JOIN rolePermissions rp ON rp.roleId = ur.roleId
      JOIN permissions p ON p.permissionId = rp.permissionId
      WHERE (p.permissionKey = 'targets.view_own' OR ur.roleId = 4)
        AND u.id NOT IN (
          SELECT userId FROM userRoles WHERE roleId IN (0, 1)
        )
        AND u.isActive = 1
      ORDER BY COALESCE(u.displayName, u.username) ASC
    `)
    .all()
}

/**
 * Checks whether a user ID belongs to an active, eligible sales representative (non-admin).
 */
exports.isEligibleSalesRep = (userId) => {
  const row = db
    .prepare(`
      SELECT 1
      FROM users u
      JOIN userRoles ur ON ur.userId = u.id
      JOIN rolePermissions rp ON rp.roleId = ur.roleId
      JOIN permissions p ON p.permissionId = rp.permissionId
      WHERE u.id = ?
        AND (p.permissionKey = 'targets.view_own' OR ur.roleId = 4)
        AND u.id NOT IN (
          SELECT userId FROM userRoles WHERE roleId IN (0, 1)
        )
        AND u.isActive = 1
      LIMIT 1
    `)
    .get(Number(userId))
  return Boolean(row)
}
