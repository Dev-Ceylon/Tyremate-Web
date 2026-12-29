const db = require("../database/connection")

exports.getDailyByDate = ({ attendanceDate, branchId = null }) => {
  const params = [attendanceDate]
  let branchWhere = ""
  if (branchId) {
    branchWhere = "AND e.BranchId = ?"
    params.push(Number(branchId))
  }

  return db
    .prepare(`
      SELECT
        e.Id AS EmployeeId,
        e.EmployeeCode,
        e.FullName,
        e.Designation,
        e.BranchId,
        b.BranchName,
        d.Name AS DepartmentName,
        a.Id AS AttendanceId,
        ? AS AttendanceDate,
        COALESCE(a.Status, '') AS Status,
        a.CheckInTime,
        a.CheckOutTime,
        a.Notes,
        a.MarkedBy,
        a.UpdatedAt
      FROM HREmployee e
      LEFT JOIN BranchM b ON b.Id = e.BranchId
      LEFT JOIN HRDepartmentM d ON d.Id = e.DepartmentId
      LEFT JOIN HRAttendance a ON a.EmployeeId = e.Id AND a.AttendanceDate = ?
      WHERE e.Status IN ('ACTIVE', 'ON_LEAVE')
        ${branchWhere}
      ORDER BY e.FullName ASC
    `)
    .all(attendanceDate, ...params)
}

exports.upsertAttendance = ({ EmployeeId, BranchId, AttendanceDate, Status, CheckInTime, CheckOutTime, Notes, MarkedBy }) => {
  db.prepare(`
    INSERT INTO HRAttendance (
      EmployeeId, BranchId, AttendanceDate, Status, CheckInTime, CheckOutTime, Notes, MarkedBy, UpdatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
    ON CONFLICT(EmployeeId, AttendanceDate) DO UPDATE SET
      BranchId = COALESCE(excluded.BranchId, HRAttendance.BranchId),
      Status = excluded.Status,
      CheckInTime = excluded.CheckInTime,
      CheckOutTime = excluded.CheckOutTime,
      Notes = excluded.Notes,
      MarkedBy = excluded.MarkedBy,
      UpdatedAt = datetime('now', 'localtime')
  `).run(
    EmployeeId,
    BranchId ?? null,
    AttendanceDate,
    Status,
    CheckInTime ?? null,
    CheckOutTime ?? null,
    Notes ?? null,
    MarkedBy ?? null,
  )
}

exports.getEmployeeAttendanceHistory = (employeeId, { limit = 60 } = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 60, 200))
  return db
    .prepare(`
      SELECT
        a.Id,
        a.EmployeeId,
        a.BranchId,
        b.BranchName,
        a.AttendanceDate,
        a.Status,
        a.CheckInTime,
        a.CheckOutTime,
        a.Notes,
        a.MarkedBy,
        a.UpdatedAt
      FROM HRAttendance a
      LEFT JOIN BranchM b ON b.Id = a.BranchId
      WHERE a.EmployeeId = ?
      ORDER BY a.AttendanceDate DESC
      LIMIT ?
    `)
    .all(employeeId, safeLimit)
}

exports.getMonthlySummary = ({ yearMonth, branchId = null }) => {
  const fromDate = `${yearMonth}-01`
  const toDate = `${yearMonth}-31`
  const params = [fromDate, toDate]
  let branchWhere = ""
  if (branchId) {
    branchWhere = "AND e.BranchId = ?"
    params.push(Number(branchId))
  }

  return db
    .prepare(`
      SELECT
        e.Id AS EmployeeId,
        e.EmployeeCode,
        e.FullName,
        b.BranchName,
        d.Name AS DepartmentName,
        SUM(CASE WHEN a.Status = 'PRESENT' THEN 1 ELSE 0 END) AS PresentDays,
        SUM(CASE WHEN a.Status = 'LATE' THEN 1 ELSE 0 END) AS LateDays,
        SUM(CASE WHEN a.Status = 'HALF_DAY' THEN 1 ELSE 0 END) AS HalfDays,
        SUM(CASE WHEN a.Status = 'ABSENT' THEN 1 ELSE 0 END) AS AbsentDays,
        SUM(CASE WHEN a.Status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS LeaveDays,
        SUM(CASE WHEN a.Status = 'HOLIDAY' THEN 1 ELSE 0 END) AS HolidayDays
      FROM HREmployee e
      LEFT JOIN BranchM b ON b.Id = e.BranchId
      LEFT JOIN HRDepartmentM d ON d.Id = e.DepartmentId
      LEFT JOIN HRAttendance a
        ON a.EmployeeId = e.Id
        AND a.AttendanceDate >= ?
        AND a.AttendanceDate <= ?
      WHERE e.Status IN ('ACTIVE', 'ON_LEAVE')
        ${branchWhere}
      GROUP BY e.Id, e.EmployeeCode, e.FullName, b.BranchName, d.Name
      ORDER BY e.FullName ASC
    `)
    .all(...params)
}
