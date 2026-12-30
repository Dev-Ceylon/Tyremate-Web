const db = require("../database/connection")

exports.listLeaveTypes = ({ activeOnly = false } = {}) => {
  const where = activeOnly ? "WHERE IsActive = 1" : ""
  return db
    .prepare(`
      SELECT Id, Code, Name, DefaultAnnualDays, RequiresDocument, IsPaid, IsActive
      FROM HRLeaveTypeM
      ${where}
      ORDER BY Id ASC
    `)
    .all()
}

exports.getLeaveTypeById = (id) => {
  return db
    .prepare("SELECT Id, Code, Name, DefaultAnnualDays, RequiresDocument, IsPaid, IsActive FROM HRLeaveTypeM WHERE Id = ?")
    .get(id)
}

exports.saveLeaveType = ({ id, code, name, defaultAnnualDays, requiresDocument, isPaid, isActive }) => {
  if (id) {
    db.prepare(`
      UPDATE HRLeaveTypeM
      SET Code = ?, Name = ?, DefaultAnnualDays = ?, RequiresDocument = ?, IsPaid = ?, IsActive = ?
      WHERE Id = ?
    `).run(
      code,
      name,
      Number(defaultAnnualDays ?? 0),
      requiresDocument ? 1 : 0,
      isPaid ? 1 : 0,
      isActive ? 1 : 0,
      id,
    )
    return exports.getLeaveTypeById(id)
  }
  const res = db
    .prepare(`
      INSERT INTO HRLeaveTypeM (Code, Name, DefaultAnnualDays, RequiresDocument, IsPaid, IsActive)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      code,
      name,
      Number(defaultAnnualDays ?? 0),
      requiresDocument ? 1 : 0,
      isPaid ? 1 : 0,
      isActive === undefined ? 1 : isActive ? 1 : 0,
    )
  return exports.getLeaveTypeById(Number(res.lastInsertRowid))
}

exports.getNextRequestNo = (year) => {
  const row = db
    .prepare("SELECT LastNumber FROM HRDocumentCounter WHERE DocType = 'LEAVE' AND Year = ?")
    .get(year)
  const next = (row ? Number(row.LastNumber) : 0) + 1
  db.prepare(`
    INSERT INTO HRDocumentCounter (DocType, Year, LastNumber)
    VALUES ('LEAVE', ?, ?)
    ON CONFLICT(DocType, Year) DO UPDATE SET LastNumber = excluded.LastNumber
  `).run(year, next)
  return `LR-${year}-${String(next).padStart(5, "0")}`
}

exports.getBalancesByEmployeeYear = (employeeId, year) => {
  return db
    .prepare(`
      SELECT
        lt.Id AS LeaveTypeId,
        lt.Code AS LeaveTypeCode,
        lt.Name AS LeaveTypeName,
        lt.DefaultAnnualDays,
        lt.IsPaid,
        COALESCE(b.AllocatedDays, lt.DefaultAnnualDays) AS AllocatedDays,
        COALESCE(b.UsedDays, 0) AS UsedDays,
        MAX(0, COALESCE(b.AllocatedDays, lt.DefaultAnnualDays) - COALESCE(b.UsedDays, 0)) AS RemainingDays
      FROM HRLeaveTypeM lt
      LEFT JOIN HRLeaveBalance b
        ON b.LeaveTypeId = lt.Id
        AND b.EmployeeId = ?
        AND b.Year = ?
      WHERE lt.IsActive = 1
      ORDER BY lt.Id ASC
    `)
    .all(employeeId, year)
}

exports.upsertBalance = ({ employeeId, leaveTypeId, year, allocatedDays, usedDays }) => {
  db.prepare(`
    INSERT INTO HRLeaveBalance (EmployeeId, LeaveTypeId, Year, AllocatedDays, UsedDays, UpdatedAt)
    VALUES (?, ?, ?, ?, ?, datetime('now', 'localtime'))
    ON CONFLICT(EmployeeId, LeaveTypeId, Year) DO UPDATE SET
      AllocatedDays = excluded.AllocatedDays,
      UsedDays = COALESCE(?, HRLeaveBalance.UsedDays),
      UpdatedAt = datetime('now', 'localtime')
  `).run(
    employeeId,
    leaveTypeId,
    year,
    Number(allocatedDays ?? 0),
    Number(usedDays ?? 0),
    usedDays === undefined ? null : Number(usedDays),
  )
}

exports.incrementUsedDays = (employeeId, leaveTypeId, year, delta, defaultAllocatedDays = 0) => {
  db.prepare(`
    INSERT INTO HRLeaveBalance (EmployeeId, LeaveTypeId, Year, AllocatedDays, UsedDays, UpdatedAt)
    VALUES (?, ?, ?, ?, MAX(0, ?), datetime('now', 'localtime'))
    ON CONFLICT(EmployeeId, LeaveTypeId, Year) DO UPDATE SET
      UsedDays = MAX(0, HRLeaveBalance.UsedDays + ?),
      UpdatedAt = datetime('now', 'localtime')
  `).run(employeeId, leaveTypeId, year, Number(defaultAllocatedDays ?? 0), delta, delta)
}

exports.getRequestById = (id) => {
  return db
    .prepare(`
      SELECT
        r.Id,
        r.RequestNo,
        r.EmployeeId,
        e.EmployeeCode,
        e.FullName AS EmployeeName,
        e.BranchId,
        b.BranchName,
        d.Name AS DepartmentName,
        r.LeaveTypeId,
        lt.Code AS LeaveTypeCode,
        lt.Name AS LeaveTypeName,
        r.FromDate,
        r.ToDate,
        r.Days,
        r.IsHalfDay,
        r.Reason,
        r.Status,
        r.ReviewedBy,
        r.ReviewedAt,
        r.ReviewNote,
        r.CreatedBy,
        r.CreatedAt
      FROM HRLeaveRequest r
      INNER JOIN HREmployee e ON e.Id = r.EmployeeId
      LEFT JOIN BranchM b ON b.Id = e.BranchId
      LEFT JOIN HRDepartmentM d ON d.Id = e.DepartmentId
      INNER JOIN HRLeaveTypeM lt ON lt.Id = r.LeaveTypeId
      WHERE r.Id = ?
    `)
    .get(id)
}

exports.hasOverlappingRequest = (employeeId, fromDate, toDate, excludeId = null) => {
  const params = [employeeId, toDate, fromDate]
  let excludeSql = ""
  if (excludeId) {
    excludeSql = "AND Id <> ?"
    params.push(excludeId)
  }
  const row = db
    .prepare(`
      SELECT Id
      FROM HRLeaveRequest
      WHERE EmployeeId = ?
        AND Status IN ('PENDING', 'APPROVED')
        AND FromDate <= ?
        AND ToDate >= ?
        ${excludeSql}
      LIMIT 1
    `)
    .get(...params)
  return Boolean(row)
}

exports.createRequest = (data) => {
  const res = db
    .prepare(`
      INSERT INTO HRLeaveRequest (
        RequestNo, EmployeeId, LeaveTypeId, FromDate, ToDate, Days, IsHalfDay, Reason, Status, CreatedBy
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
    `)
    .run(
      data.RequestNo,
      data.EmployeeId,
      data.LeaveTypeId,
      data.FromDate,
      data.ToDate,
      data.Days,
      data.IsHalfDay ? 1 : 0,
      data.Reason,
      data.CreatedBy ?? null,
    )
  return exports.getRequestById(Number(res.lastInsertRowid))
}

exports.updateRequestStatus = (id, { status, reviewedBy, reviewedAt, reviewNote }) => {
  db.prepare(`
    UPDATE HRLeaveRequest
    SET Status = ?, ReviewedBy = ?, ReviewedAt = ?, ReviewNote = ?
    WHERE Id = ?
  `).run(status, reviewedBy ?? null, reviewedAt ?? null, reviewNote ?? null, id)
  return exports.getRequestById(id)
}

exports.getPagedRequests = ({
  status = "ALL",
  employeeId = null,
  branchId = null,
  search = "",
  page = 1,
  limit = 25,
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const where = []
  const params = []

  if (status && status !== "ALL") {
    where.push("r.Status = ?")
    params.push(status)
  }
  if (employeeId) {
    where.push("r.EmployeeId = ?")
    params.push(Number(employeeId))
  }
  if (branchId) {
    where.push("e.BranchId = ?")
    params.push(Number(branchId))
  }
  const q = String(search || "").trim()
  if (q) {
    const pat = `%${q}%`
    where.push("(r.RequestNo LIKE ? OR e.EmployeeCode LIKE ? OR e.FullName LIKE ? OR lt.Name LIKE ?)")
    params.push(pat, pat, pat, pat)
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""
  const baseFrom = `
    FROM HRLeaveRequest r
    INNER JOIN HREmployee e ON e.Id = r.EmployeeId
    LEFT JOIN BranchM b ON b.Id = e.BranchId
    LEFT JOIN HRDepartmentM d ON d.Id = e.DepartmentId
    INNER JOIN HRLeaveTypeM lt ON lt.Id = r.LeaveTypeId
  `

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total ${baseFrom} ${whereSql}`)
    .get(...params)
  const totalCount = Number(countRow?.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit))

  const items = db
    .prepare(`
      SELECT
        r.Id,
        r.RequestNo,
        r.EmployeeId,
        e.EmployeeCode,
        e.FullName AS EmployeeName,
        e.BranchId,
        b.BranchName,
        d.Name AS DepartmentName,
        r.LeaveTypeId,
        lt.Code AS LeaveTypeCode,
        lt.Name AS LeaveTypeName,
        r.FromDate,
        r.ToDate,
        r.Days,
        r.IsHalfDay,
        r.Reason,
        r.Status,
        r.ReviewedBy,
        r.ReviewedAt,
        r.ReviewNote,
        r.CreatedBy,
        r.CreatedAt
      ${baseFrom}
      ${whereSql}
      ORDER BY r.Id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, offset)

  return {
    items,
    totalCount,
    page: safePage,
    limit: safeLimit,
    totalPages,
  }
}
