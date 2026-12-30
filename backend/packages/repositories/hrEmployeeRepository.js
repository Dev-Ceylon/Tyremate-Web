const db = require("../database/connection")

const EMPLOYEE_COLUMNS = `
  e.Id,
  e.EmployeeCode,
  e.UserId,
  u.username AS LinkedUsername,
  e.FullName,
  e.NicOrIdNo,
  e.DateOfBirth,
  e.Gender,
  e.Phone,
  e.SecondaryPhone,
  e.Email,
  e.Address,
  e.EmergencyContactName,
  e.EmergencyContactPhone,
  e.BranchId,
  b.BranchName,
  e.DepartmentId,
  d.Name AS DepartmentName,
  e.DesignationId,
  COALESCE(desig.Name, e.Designation) AS Designation,
  e.EmploymentType,
  e.Status,
  e.JoinDate,
  e.ProbationEndDate,
  e.ConfirmationDate,
  e.ExitDate,
  e.ExitReason,
  e.ReportingManagerId,
  mgr.FullName AS ReportingManagerName,
  e.Notes,
  e.CreatedBy,
  e.CreatedAt,
  e.UpdatedAt
`

const EMPLOYEE_JOINS = `
  FROM HREmployee e
  LEFT JOIN BranchM b ON b.Id = e.BranchId
  LEFT JOIN HRDepartmentM d ON d.Id = e.DepartmentId
  LEFT JOIN HRDesignationM desig ON desig.Id = e.DesignationId
  LEFT JOIN HREmployee mgr ON mgr.Id = e.ReportingManagerId
  LEFT JOIN users u ON u.id = e.UserId
`

exports.getNextEmployeeCode = () => {
  const row = db
    .prepare("SELECT LastNumber FROM HRDocumentCounter WHERE DocType = 'EMP' AND Year = 0")
    .get()
  const next = (row ? Number(row.LastNumber) : 0) + 1
  db.prepare(`
    INSERT INTO HRDocumentCounter (DocType, Year, LastNumber)
    VALUES ('EMP', 0, ?)
    ON CONFLICT(DocType, Year) DO UPDATE SET LastNumber = excluded.LastNumber
  `).run(next)
  return `EMP-${String(next).padStart(4, "0")}`
}

exports.listDepartments = ({ activeOnly = false } = {}) => {
  const where = activeOnly ? "WHERE IsActive = 1" : ""
  return db
    .prepare(`SELECT Id, Code, Name, Description, IsActive, CreatedAt FROM HRDepartmentM ${where} ORDER BY Name ASC`)
    .all()
}

exports.getDepartmentById = (id) => {
  return db
    .prepare("SELECT Id, Code, Name, Description, IsActive, CreatedAt FROM HRDepartmentM WHERE Id = ?")
    .get(id)
}

exports.saveDepartment = ({ id, code, name, description, isActive }) => {
  if (id) {
    db.prepare(`
      UPDATE HRDepartmentM
      SET Code = ?, Name = ?, Description = ?, IsActive = ?
      WHERE Id = ?
    `).run(code, name, description ?? null, isActive ? 1 : 0, id)
    return exports.getDepartmentById(id)
  }
  const res = db
    .prepare(`
      INSERT INTO HRDepartmentM (Code, Name, Description, IsActive)
      VALUES (?, ?, ?, ?)
    `)
    .run(code, name, description ?? null, isActive === undefined ? 1 : isActive ? 1 : 0)
  return exports.getDepartmentById(Number(res.lastInsertRowid))
}

exports.getPagedEmployees = ({
  branchId = null,
  departmentId = null,
  status = "ALL",
  employmentType = "ALL",
  search = "",
  page = 1,
  limit = 25,
} = {}) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 100))
  const safePage = Math.max(1, Number(page) || 1)
  const offset = (safePage - 1) * safeLimit

  const where = []
  const params = []

  if (branchId) {
    where.push("e.BranchId = ?")
    params.push(Number(branchId))
  }
  if (departmentId) {
    where.push("e.DepartmentId = ?")
    params.push(Number(departmentId))
  }
  if (status && status !== "ALL") {
    where.push("e.Status = ?")
    params.push(status)
  }
  if (employmentType && employmentType !== "ALL") {
    where.push("e.EmploymentType = ?")
    params.push(employmentType)
  }
  const q = String(search || "").trim()
  if (q) {
    const pat = `%${q}%`
    where.push("(e.EmployeeCode LIKE ? OR e.FullName LIKE ? OR e.Phone LIKE ? OR e.Designation LIKE ? OR e.NicOrIdNo LIKE ?)")
    params.push(pat, pat, pat, pat, pat)
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""
  const countRow = db
    .prepare(`SELECT COUNT(*) AS total ${EMPLOYEE_JOINS} ${whereSql}`)
    .get(...params)
  const totalCount = Number(countRow?.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit))

  const items = db
    .prepare(`
      SELECT ${EMPLOYEE_COLUMNS}
      ${EMPLOYEE_JOINS}
      ${whereSql}
      ORDER BY e.Id DESC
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

exports.getEmployeeById = (id) => {
  return db
    .prepare(`SELECT ${EMPLOYEE_COLUMNS} ${EMPLOYEE_JOINS} WHERE e.Id = ?`)
    .get(id)
}

exports.getEmployeeByUserId = (userId) => {
  return db
    .prepare(`SELECT ${EMPLOYEE_COLUMNS} ${EMPLOYEE_JOINS} WHERE e.UserId = ?`)
    .get(userId)
}

exports.createEmployee = (data) => {
  const res = db
    .prepare(`
      INSERT INTO HREmployee (
        EmployeeCode, UserId, FullName, NicOrIdNo, DateOfBirth, Gender,
        Phone, SecondaryPhone, Email, Address,
        EmergencyContactName, EmergencyContactPhone,
        BranchId, DepartmentId, DesignationId, Designation, EmploymentType, Status,
        JoinDate, ProbationEndDate, ConfirmationDate, ExitDate, ExitReason,
        ReportingManagerId, Notes, CreatedBy
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.EmployeeCode,
      data.UserId ?? null,
      data.FullName,
      data.NicOrIdNo ?? null,
      data.DateOfBirth ?? null,
      data.Gender ?? null,
      data.Phone ?? null,
      data.SecondaryPhone ?? null,
      data.Email ?? null,
      data.Address ?? null,
      data.EmergencyContactName ?? null,
      data.EmergencyContactPhone ?? null,
      data.BranchId ?? null,
      data.DepartmentId ?? null,
      data.DesignationId ?? null,
      data.Designation ?? null,
      data.EmploymentType || "FULL_TIME",
      data.Status || "ACTIVE",
      data.JoinDate,
      data.ProbationEndDate ?? null,
      data.ConfirmationDate ?? null,
      data.ExitDate ?? null,
      data.ExitReason ?? null,
      data.ReportingManagerId ?? null,
      data.Notes ?? null,
      data.CreatedBy ?? null,
    )
  return Number(res.lastInsertRowid)
}

exports.updateEmployee = (id, data) => {
  db.prepare(`
    UPDATE HREmployee
    SET
      UserId = ?,
      FullName = ?,
      NicOrIdNo = ?,
      DateOfBirth = ?,
      Gender = ?,
      Phone = ?,
      SecondaryPhone = ?,
      Email = ?,
      Address = ?,
      EmergencyContactName = ?,
      EmergencyContactPhone = ?,
      BranchId = ?,
      DepartmentId = ?,
      DesignationId = ?,
      Designation = ?,
      EmploymentType = ?,
      Status = ?,
      JoinDate = ?,
      ProbationEndDate = ?,
      ConfirmationDate = ?,
      ExitDate = ?,
      ExitReason = ?,
      ReportingManagerId = ?,
      Notes = ?,
      UpdatedAt = datetime('now', 'localtime')
    WHERE Id = ?
  `).run(
    data.UserId ?? null,
    data.FullName,
    data.NicOrIdNo ?? null,
    data.DateOfBirth ?? null,
    data.Gender ?? null,
    data.Phone ?? null,
    data.SecondaryPhone ?? null,
    data.Email ?? null,
    data.Address ?? null,
    data.EmergencyContactName ?? null,
    data.EmergencyContactPhone ?? null,
    data.BranchId ?? null,
    data.DepartmentId ?? null,
    data.DesignationId ?? null,
    data.Designation ?? null,
    data.EmploymentType || "FULL_TIME",
    data.Status || "ACTIVE",
    data.JoinDate,
    data.ProbationEndDate ?? null,
    data.ConfirmationDate ?? null,
    data.ExitDate ?? null,
    data.ExitReason ?? null,
    data.ReportingManagerId ?? null,
    data.Notes ?? null,
    id,
  )
  return exports.getEmployeeById(id)
}

exports.listEventsByEmployeeId = (employeeId, limit = 100) => {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 100, 200))
  return db
    .prepare(`
      SELECT Id, EmployeeId, EventType, EventDate, Title, Details, RecordedBy, CreatedAt
      FROM HREmployeeEvent
      WHERE EmployeeId = ?
      ORDER BY EventDate DESC, Id DESC
      LIMIT ?
    `)
    .all(employeeId, safeLimit)
}

exports.addEvent = ({ EmployeeId, EventType, EventDate, Title, Details, RecordedBy }) => {
  const res = db
    .prepare(`
      INSERT INTO HREmployeeEvent (EmployeeId, EventType, EventDate, Title, Details, RecordedBy)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(EmployeeId, EventType, EventDate, Title, Details ?? null, RecordedBy ?? null)
  return db
    .prepare("SELECT Id, EmployeeId, EventType, EventDate, Title, Details, RecordedBy, CreatedAt FROM HREmployeeEvent WHERE Id = ?")
    .get(Number(res.lastInsertRowid))
}

exports.getSummaryCounts = ({ today, expiryCutoff }) => {
  const empStats = db
    .prepare(`
      SELECT
        SUM(CASE WHEN Status IN ('ACTIVE', 'ON_LEAVE') THEN 1 ELSE 0 END) AS activeStaff,
        SUM(CASE WHEN Status = 'ACTIVE' AND ProbationEndDate IS NOT NULL AND ProbationEndDate >= ? AND ProbationEndDate <= ? THEN 1 ELSE 0 END) AS upcomingProbations
      FROM HREmployee
    `)
    .get(today, expiryCutoff)

  const attStats = db
    .prepare(`
      SELECT
        SUM(CASE WHEN Status IN ('PRESENT', 'LATE', 'HALF_DAY') THEN 1 ELSE 0 END) AS presentToday,
        SUM(CASE WHEN Status = 'ON_LEAVE' THEN 1 ELSE 0 END) AS onLeaveToday
      FROM HRAttendance
      WHERE AttendanceDate = ?
    `)
    .get(today)

  const leaveStats = db
    .prepare("SELECT COUNT(*) AS pendingLeaves FROM HRLeaveRequest WHERE Status = 'PENDING'")
    .get()

  const docStats = db
    .prepare(`
      SELECT COUNT(*) AS expiringDocs
      FROM HREmployeeDocument
      WHERE ExpiryDate IS NOT NULL AND ExpiryDate >= ? AND ExpiryDate <= ?
    `)
    .get(today, expiryCutoff)

  return {
    activeStaff: Number(empStats?.activeStaff ?? 0),
    presentToday: Number(attStats?.presentToday ?? 0),
    onLeaveToday: Number(attStats?.onLeaveToday ?? 0),
    pendingLeaves: Number(leaveStats?.pendingLeaves ?? 0),
    upcomingProbations: Number(empStats?.upcomingProbations ?? 0),
    expiringDocs: Number(docStats?.expiringDocs ?? 0),
  }
}

exports.listUsersForLinking = () => {
  return db
    .prepare(`
      SELECT u.id AS Id, u.username AS Username, u.displayName AS DisplayName, e.Id AS LinkedEmployeeId
      FROM users u
      LEFT JOIN HREmployee e ON e.UserId = u.id
      WHERE u.isActive = 1
      ORDER BY u.username ASC
    `)
    .all()
}

exports.isEmployeeCodeTaken = (employeeCode) => {
  if (!employeeCode) return false
  return Boolean(db.prepare("SELECT 1 FROM HREmployee WHERE EmployeeCode = ? LIMIT 1").get(employeeCode))
}

exports.getUserWithProfileForHr = (userId) => {
  return db
    .prepare(`
      SELECT
        u.id AS UserId,
        u.username AS Username,
        u.displayName AS DisplayName,
        u.isActive AS IsActive,
        u.createdAt AS CreatedAt,
        up.Email,
        up.Phone,
        up.SecondaryPhone,
        up.JobTitle,
        up.EmployeeCode AS ProfileEmployeeCode,
        up.BranchId,
        up.Address,
        up.NicOrIdNo,
        up.EmergencyContactName,
        up.EmergencyContactPhone,
        up.Bio,
        (
          SELECT r.roleName
          FROM userRoles ur
          INNER JOIN roles r ON r.roleId = ur.roleId
          WHERE ur.userId = u.id
          ORDER BY ur.roleId ASC
          LIMIT 1
        ) AS PrimaryRoleName
      FROM users u
      LEFT JOIN UserProfile up ON up.UserId = u.id
      WHERE u.id = ?
    `)
    .get(userId)
}

exports.listUnlinkedNonAdminUsers = () => {
  return db
    .prepare(`
      SELECT
        u.id AS UserId,
        u.username AS Username,
        u.displayName AS DisplayName,
        u.isActive AS IsActive,
        u.createdAt AS CreatedAt,
        up.Email,
        up.Phone,
        up.SecondaryPhone,
        up.JobTitle,
        up.EmployeeCode AS ProfileEmployeeCode,
        up.BranchId,
        up.Address,
        up.NicOrIdNo,
        up.EmergencyContactName,
        up.EmergencyContactPhone,
        up.Bio,
        (
          SELECT r.roleName
          FROM userRoles ur
          INNER JOIN roles r ON r.roleId = ur.roleId
          WHERE ur.userId = u.id
          ORDER BY ur.roleId ASC
          LIMIT 1
        ) AS PrimaryRoleName
      FROM users u
      LEFT JOIN UserProfile up ON up.UserId = u.id
      WHERE NOT EXISTS (SELECT 1 FROM HREmployee e WHERE e.UserId = u.id)
        AND EXISTS (SELECT 1 FROM userRoles ur WHERE ur.userId = u.id)
        AND NOT EXISTS (
          SELECT 1 FROM userRoles urAdmin
          WHERE urAdmin.userId = u.id AND urAdmin.roleId IN (0, 1)
        )
      ORDER BY u.id ASC
    `)
    .all()
}
