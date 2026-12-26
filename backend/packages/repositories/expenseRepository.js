const db = require("../database/connection")

const EXPENSE_SELECT = `
  SELECT
    e.Id,
    e.ExpenseNo,
    e.ExpenseType,
    e.CategoryId,
    c.Code AS CategoryCode,
    c.Name AS CategoryName,
    e.BranchId,
    b.BranchCode,
    b.BranchName,
    e.ExpenseDate,
    e.Title,
    e.VendorName,
    e.InvoiceNo,
    e.Amount,
    e.PaymentMethod,
    e.BankDetailId,
    bd.BankName,
    bd.AccountNumber AS BankAccountNumber,
    e.PaymentRef,
    e.Status,
    e.PaidDate,
    e.Notes,
    e.IsRecurring,
    e.RecurrenceInterval,
    e.NextDueDate,
    e.AssetName,
    e.AssetTag,
    e.UsefulLifeMonths,
    e.SalvageValue,
    e.DepreciationMethod,
    e.AssetStatus,
    e.CreatedBy,
    e.CreatedByName,
    e.ApprovedBy,
    e.ApprovedByName,
    e.ApprovedAt,
    e.CreatedAt,
    e.UpdatedAt
  FROM ExpenseEntry e
  INNER JOIN ExpenseCategory c ON c.Id = e.CategoryId
  LEFT JOIN BranchM b ON b.Id = e.BranchId
  LEFT JOIN Bankdetails bd ON bd.ID = e.BankDetailId
`

function buildFilters({ expenseType, status, categoryId, branchId, fromDate, toDate, search } = {}) {
  const clauses = []
  const params = []

  if (expenseType && expenseType !== "ALL") {
    clauses.push("e.ExpenseType = ?")
    params.push(String(expenseType).toUpperCase())
  }
  if (status && status !== "ALL") {
    clauses.push("e.Status = ?")
    params.push(String(status).toUpperCase())
  }
  if (categoryId !== undefined && categoryId !== null && categoryId !== "" && Number(categoryId) > 0) {
    clauses.push("e.CategoryId = ?")
    params.push(Number(categoryId))
  }
  if (branchId !== undefined && branchId !== null && branchId !== "" && Number(branchId) > 0) {
    clauses.push("e.BranchId = ?")
    params.push(Number(branchId))
  }
  if (fromDate) {
    clauses.push("e.ExpenseDate >= ?")
    params.push(String(fromDate).slice(0, 10))
  }
  if (toDate) {
    clauses.push("e.ExpenseDate <= ?")
    params.push(String(toDate).slice(0, 10))
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim().toLowerCase()}%`
    clauses.push(`(
      LOWER(e.ExpenseNo) LIKE ?
      OR LOWER(e.Title) LIKE ?
      OR LOWER(COALESCE(e.VendorName, '')) LIKE ?
      OR LOWER(COALESCE(e.InvoiceNo, '')) LIKE ?
      OR LOWER(COALESCE(e.AssetName, '')) LIKE ?
      OR LOWER(COALESCE(e.AssetTag, '')) LIKE ?
      OR LOWER(c.Name) LIKE ?
    )`)
    params.push(q, q, q, q, q, q, q)
  }

  return {
    whereSql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  }
}

exports.getById = (id) => {
  return db.prepare(`${EXPENSE_SELECT} WHERE e.Id = ?`).get(Number(id))
}

exports.getPaged = (filters = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(filters.limit) || 20, 100))
  const safePage = Math.max(1, Number(filters.page) || 1)
  const offset = (safePage - 1) * safeLimit
  const { whereSql, params } = buildFilters(filters)

  const countRow = db
    .prepare(`
      SELECT COUNT(*) AS total
      FROM ExpenseEntry e
      INNER JOIN ExpenseCategory c ON c.Id = e.CategoryId
      ${whereSql}
    `)
    .get(...params)

  const items = db
    .prepare(`
      ${EXPENSE_SELECT}
      ${whereSql}
      ORDER BY e.ExpenseDate DESC, e.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, offset)

  const totalCount = Number(countRow?.total || 0)
  return {
    items,
    totalCount,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(totalCount / safeLimit)),
  }
}

exports.getForExport = (filters = {}, maxRows = 1000) => {
  const safeLimit = Math.max(1, Math.min(Number(maxRows) || 1000, 2000))
  const { whereSql, params } = buildFilters(filters)
  return db
    .prepare(`
      ${EXPENSE_SELECT}
      ${whereSql}
      ORDER BY e.ExpenseDate DESC, e.Id DESC
      LIMIT ?
    `)
    .all(...params, safeLimit)
}

exports.getSummary = ({ branchId, fromDate, toDate } = {}) => {
  const { whereSql, params } = buildFilters({ branchId, fromDate, toDate })
  const row = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN e.ExpenseType = 'OPEX' AND e.Status NOT IN ('REJECTED', 'VOID') THEN e.Amount ELSE 0 END), 0) AS totalOpex,
        COALESCE(SUM(CASE WHEN e.ExpenseType = 'CAPEX' AND e.Status NOT IN ('REJECTED', 'VOID') THEN e.Amount ELSE 0 END), 0) AS totalCapex,
        COALESCE(SUM(CASE WHEN e.Status = 'PENDING' THEN e.Amount ELSE 0 END), 0) AS pendingAmount,
        COALESCE(SUM(CASE WHEN e.Status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pendingCount,
        COALESCE(SUM(CASE WHEN e.Status = 'APPROVED' THEN e.Amount ELSE 0 END), 0) AS approvedUnpaidAmount,
        COALESCE(SUM(CASE WHEN e.Status = 'APPROVED' THEN 1 ELSE 0 END), 0) AS approvedUnpaidCount,
        COALESCE(SUM(CASE WHEN e.Status = 'PAID' THEN e.Amount ELSE 0 END), 0) AS paidTotal,
        COALESCE(SUM(CASE WHEN e.ExpenseType = 'OPEX' AND e.Status NOT IN ('REJECTED', 'VOID') THEN 1 ELSE 0 END), 0) AS opexCount,
        COALESCE(SUM(CASE WHEN e.ExpenseType = 'CAPEX' AND e.Status NOT IN ('REJECTED', 'VOID') THEN 1 ELSE 0 END), 0) AS capexCount,
        COUNT(*) AS totalCount
      FROM ExpenseEntry e
      ${whereSql}
    `)
    .get(...params)

  return {
    totalOpex: Number(row?.totalOpex || 0),
    totalCapex: Number(row?.totalCapex || 0),
    pendingAmount: Number(row?.pendingAmount || 0),
    pendingCount: Number(row?.pendingCount || 0),
    approvedUnpaidAmount: Number(row?.approvedUnpaidAmount || 0),
    approvedUnpaidCount: Number(row?.approvedUnpaidCount || 0),
    paidTotal: Number(row?.paidTotal || 0),
    opexCount: Number(row?.opexCount || 0),
    capexCount: Number(row?.capexCount || 0),
    totalCount: Number(row?.totalCount || 0),
  }
}

exports.getActiveCapexAssets = ({ branchId } = {}) => {
  const clauses = [
    "e.ExpenseType = 'CAPEX'",
    "e.Status IN ('APPROVED', 'PAID')",
    "COALESCE(e.AssetStatus, 'ACTIVE') = 'ACTIVE'",
  ]
  const params = []
  if (branchId !== undefined && branchId !== null && branchId !== "" && Number(branchId) > 0) {
    clauses.push("e.BranchId = ?")
    params.push(Number(branchId))
  }
  return db
    .prepare(`
      SELECT Id, ExpenseDate, Amount, UsefulLifeMonths, SalvageValue, DepreciationMethod
      FROM ExpenseEntry e
      WHERE ${clauses.join(" AND ")}
    `)
    .all(...params)
}

exports.getNextSequenceForPrefix = (prefix) => {
  const rows = db
    .prepare("SELECT ExpenseNo FROM ExpenseEntry WHERE ExpenseNo LIKE ? ORDER BY Id DESC LIMIT 50")
    .all(`${prefix}%`)
  let maxSeq = 0
  for (const r of rows) {
    const tail = String(r.ExpenseNo || "").slice(prefix.length)
    const num = Number.parseInt(tail, 10)
    if (Number.isFinite(num) && num > maxSeq) maxSeq = num
  }
  return maxSeq + 1
}

exports.create = (data) => {
  const info = db
    .prepare(`
      INSERT INTO ExpenseEntry (
        ExpenseNo, ExpenseType, CategoryId, BranchId, ExpenseDate, Title,
        VendorName, InvoiceNo, Amount, PaymentMethod, BankDetailId, PaymentRef,
        Status, PaidDate, Notes,
        IsRecurring, RecurrenceInterval, NextDueDate,
        AssetName, AssetTag, UsefulLifeMonths, SalvageValue, DepreciationMethod, AssetStatus,
        CreatedBy, CreatedByName, ApprovedBy, ApprovedByName, ApprovedAt
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.ExpenseNo,
      data.ExpenseType,
      Number(data.CategoryId),
      data.BranchId ? Number(data.BranchId) : null,
      data.ExpenseDate,
      data.Title,
      data.VendorName ?? null,
      data.InvoiceNo ?? null,
      Number(data.Amount),
      data.PaymentMethod || "CASH",
      data.BankDetailId ? Number(data.BankDetailId) : null,
      data.PaymentRef ?? null,
      data.Status || "PENDING",
      data.PaidDate ?? null,
      data.Notes ?? null,
      data.IsRecurring ? 1 : 0,
      data.RecurrenceInterval ?? null,
      data.NextDueDate ?? null,
      data.AssetName ?? null,
      data.AssetTag ?? null,
      data.UsefulLifeMonths ? Number(data.UsefulLifeMonths) : null,
      Number(data.SalvageValue || 0),
      data.DepreciationMethod || "NONE",
      data.AssetStatus ?? null,
      data.CreatedBy ?? null,
      data.CreatedByName ?? null,
      data.ApprovedBy ?? null,
      data.ApprovedByName ?? null,
      data.ApprovedAt ?? null,
    )
  return exports.getById(info.lastInsertRowid)
}

exports.update = (id, data) => {
  db.prepare(`
    UPDATE ExpenseEntry
    SET
      CategoryId = ?,
      BranchId = ?,
      ExpenseDate = ?,
      Title = ?,
      VendorName = ?,
      InvoiceNo = ?,
      Amount = ?,
      PaymentMethod = ?,
      BankDetailId = ?,
      PaymentRef = ?,
      Status = ?,
      PaidDate = ?,
      Notes = ?,
      IsRecurring = ?,
      RecurrenceInterval = ?,
      NextDueDate = ?,
      AssetName = ?,
      AssetTag = ?,
      UsefulLifeMonths = ?,
      SalvageValue = ?,
      DepreciationMethod = ?,
      AssetStatus = ?,
      UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(
    Number(data.CategoryId),
    data.BranchId ? Number(data.BranchId) : null,
    data.ExpenseDate,
    data.Title,
    data.VendorName ?? null,
    data.InvoiceNo ?? null,
    Number(data.Amount),
    data.PaymentMethod || "CASH",
    data.BankDetailId ? Number(data.BankDetailId) : null,
    data.PaymentRef ?? null,
    data.Status,
    data.PaidDate ?? null,
    data.Notes ?? null,
    data.IsRecurring ? 1 : 0,
    data.RecurrenceInterval ?? null,
    data.NextDueDate ?? null,
    data.AssetName ?? null,
    data.AssetTag ?? null,
    data.UsefulLifeMonths ? Number(data.UsefulLifeMonths) : null,
    Number(data.SalvageValue || 0),
    data.DepreciationMethod || "NONE",
    data.AssetStatus ?? null,
    Number(id),
  )
  return exports.getById(id)
}

exports.updateStatus = (id, { status, paidDate = null, paymentMethod = null, bankDetailId = null, paymentRef = null, approvedBy = null, approvedByName = null, approvedAt = null }) => {
  db.prepare(`
    UPDATE ExpenseEntry
    SET
      Status = ?,
      PaidDate = COALESCE(?, PaidDate),
      PaymentMethod = COALESCE(?, PaymentMethod),
      BankDetailId = COALESCE(?, BankDetailId),
      PaymentRef = COALESCE(?, PaymentRef),
      ApprovedBy = COALESCE(?, ApprovedBy),
      ApprovedByName = COALESCE(?, ApprovedByName),
      ApprovedAt = COALESCE(?, ApprovedAt),
      UpdatedAt = datetime('now')
    WHERE Id = ?
  `).run(
    status,
    paidDate,
    paymentMethod,
    bankDetailId ? Number(bankDetailId) : null,
    paymentRef,
    approvedBy,
    approvedByName,
    approvedAt,
    Number(id),
  )
  return exports.getById(id)
}

exports.remove = (id) => {
  return db.prepare("DELETE FROM ExpenseEntry WHERE Id = ?").run(Number(id))
}
