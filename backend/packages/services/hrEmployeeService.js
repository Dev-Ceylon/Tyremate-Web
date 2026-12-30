const db = require("../database/connection")
const hrEmployeeRepo = require("../repositories/hrEmployeeRepository")
const hrDesignationRepo = require("../repositories/hrDesignationRepository")

const VALID_EMPLOYMENT_TYPES = new Set(["FULL_TIME", "PART_TIME", "CONTRACT", "PROBATION", "INTERN"])
const VALID_STATUSES = new Set(["ACTIVE", "ON_LEAVE", "SUSPENDED", "RESIGNED", "TERMINATED"])
const VALID_EVENT_TYPES = new Set([
  "JOINED",
  "CONFIRMED",
  "PROMOTION",
  "BRANCH_TRANSFER",
  "WARNING",
  "COMMENDATION",
  "EXIT",
  "NOTE",
])

let departmentCache = null
let designationCache = null

function resetCache() {
  departmentCache = null
  designationCache = null
}

function localToday() {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return [
    dt.getUTCFullYear(),
    String(dt.getUTCMonth() + 1).padStart(2, "0"),
    String(dt.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

function trimOrNull(val) {
  if (val === undefined || val === null) return null
  const s = String(val).trim()
  return s === "" ? null : s
}

function normalizeDate(val, label, required = false) {
  const s = trimOrNull(val)
  if (!s) {
    if (required) throw new Error(`${label} is required`)
    return null
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new Error(`${label} must be in YYYY-MM-DD format`)
  }
  return s
}

function actorName(ctx) {
  return ctx?.user?.username || ctx?.changedBy || "system"
}

exports.resetCache = resetCache

exports.getSummary = () => {
  const today = localToday()
  const expiryCutoff = addDaysIso(today, 30)
  return hrEmployeeRepo.getSummaryCounts({ today, expiryCutoff })
}

exports.listDepartments = (options = {}) => {
  if (!departmentCache) {
    departmentCache = hrEmployeeRepo.listDepartments({ activeOnly: false })
  }
  const rows = departmentCache.map((d) => ({ ...d }))
  return options.activeOnly ? rows.filter((d) => Number(d.IsActive) === 1) : rows
}

exports.saveDepartment = (payload = {}) => {
  const id = payload.Id ? Number(payload.Id) : null
  const code = String(payload.Code || "").trim().toUpperCase()
  const name = String(payload.Name || "").trim()
  if (!code) throw new Error("Department code is required")
  if (!name) throw new Error("Department name is required")
  const saved = hrEmployeeRepo.saveDepartment({
    id,
    code,
    name,
    description: trimOrNull(payload.Description),
    isActive: payload.IsActive === undefined ? true : Boolean(payload.IsActive),
  })
  departmentCache = null
  return saved
}

exports.listDesignations = (options = {}) => {
  if (!designationCache) {
    designationCache = hrDesignationRepo.listDesignations({ activeOnly: false })
  }
  const rows = designationCache.map((d) => ({ ...d }))
  return options.activeOnly ? rows.filter((d) => Number(d.IsActive) === 1) : rows
}

exports.saveDesignation = (payload = {}) => {
  const id = payload.Id ? Number(payload.Id) : null
  const code = String(payload.Code || "").trim().toUpperCase()
  const name = String(payload.Name || "").trim()
  if (!code) throw new Error("Designation code is required")
  if (!name) throw new Error("Designation name is required")
  const runTx = db.transaction(() =>
    hrDesignationRepo.saveDesignation({
      id,
      code,
      name,
      description: trimOrNull(payload.Description),
      isActive: payload.IsActive === undefined ? true : Boolean(payload.IsActive),
    }),
  )
  const saved = runTx()
  designationCache = null
  return saved
}

exports.syncNonAdminRolesToDesignations = () => {
  const result = hrDesignationRepo.syncNonAdminRolesToDesignations()
  if (result.created > 0) {
    designationCache = null
  }
  return result
}

function resolveDesignationFields(designationIdInput, designationTextInput) {
  if (designationIdInput !== undefined && designationIdInput !== null && designationIdInput !== "") {
    const numericId = Number(designationIdInput)
    if (!Number.isInteger(numericId) || numericId <= 0) {
      throw new Error("Invalid designation ID")
    }
    const master = hrDesignationRepo.getDesignationById(numericId)
    if (!master) {
      throw new Error("Designation not found")
    }
    return { DesignationId: master.Id, Designation: master.Name }
  }
  const text = trimOrNull(designationTextInput)
  if (!text) {
    return { DesignationId: null, Designation: null }
  }
  const matched = hrDesignationRepo.getDesignationByName(text)
  return {
    DesignationId: matched ? matched.Id : null,
    Designation: matched ? matched.Name : text,
  }
}

exports.listUsersForLinking = () => {
  return hrEmployeeRepo.listUsersForLinking()
}

exports.getPagedEmployees = (filters = {}) => {
  return hrEmployeeRepo.getPagedEmployees(filters)
}

exports.getEmployeeById = (id) => {
  const numericId = Number(id)
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error("Employee ID must be a valid positive integer")
  }
  const emp = hrEmployeeRepo.getEmployeeById(numericId)
  if (!emp) {
    throw new Error("Employee not found")
  }
  return emp
}

exports.getMyEmployee = (ctx) => {
  const userId = Number(ctx?.user?.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return null
  }
  return hrEmployeeRepo.getEmployeeByUserId(userId) || null
}

exports.createEmployee = (payload = {}, ctx = {}) => {
  const fullName = String(payload.FullName || "").trim()
  if (!fullName) throw new Error("Full name is required")

  const employmentType = String(payload.EmploymentType || "FULL_TIME").toUpperCase()
  if (!VALID_EMPLOYMENT_TYPES.has(employmentType)) {
    throw new Error("Invalid employment type")
  }

  const status = String(payload.Status || "ACTIVE").toUpperCase()
  if (!VALID_STATUSES.has(status)) {
    throw new Error("Invalid employee status")
  }

  const joinDate = normalizeDate(payload.JoinDate || localToday(), "Join date", true)
  const userId = payload.UserId ? Number(payload.UserId) : null
  if (userId !== null) {
    const existingLinked = hrEmployeeRepo.getEmployeeByUserId(userId)
    if (existingLinked) {
      throw new Error(`That ERP user is already linked to ${existingLinked.FullName} (${existingLinked.EmployeeCode})`)
    }
  }

  const by = actorName(ctx)
  const resolvedDesignation = resolveDesignationFields(payload.DesignationId, payload.Designation)
  const runTx = db.transaction(() => {
    const employeeCode = trimOrNull(payload.EmployeeCode) || hrEmployeeRepo.getNextEmployeeCode()
    const newId = hrEmployeeRepo.createEmployee({
      EmployeeCode: employeeCode,
      UserId: userId,
      FullName: fullName,
      NicOrIdNo: trimOrNull(payload.NicOrIdNo),
      DateOfBirth: normalizeDate(payload.DateOfBirth, "Date of birth"),
      Gender: trimOrNull(payload.Gender),
      Phone: trimOrNull(payload.Phone),
      SecondaryPhone: trimOrNull(payload.SecondaryPhone),
      Email: trimOrNull(payload.Email),
      Address: trimOrNull(payload.Address),
      EmergencyContactName: trimOrNull(payload.EmergencyContactName),
      EmergencyContactPhone: trimOrNull(payload.EmergencyContactPhone),
      BranchId: payload.BranchId ? Number(payload.BranchId) : null,
      DepartmentId: payload.DepartmentId ? Number(payload.DepartmentId) : null,
      DesignationId: resolvedDesignation.DesignationId,
      Designation: resolvedDesignation.Designation,
      EmploymentType: employmentType,
      Status: status,
      JoinDate: joinDate,
      ProbationEndDate: normalizeDate(payload.ProbationEndDate, "Probation end date"),
      ConfirmationDate: normalizeDate(payload.ConfirmationDate, "Confirmation date"),
      ExitDate: normalizeDate(payload.ExitDate, "Exit date"),
      ExitReason: trimOrNull(payload.ExitReason),
      ReportingManagerId: payload.ReportingManagerId ? Number(payload.ReportingManagerId) : null,
      Notes: trimOrNull(payload.Notes),
      CreatedBy: by,
    })

    hrEmployeeRepo.addEvent({
      EmployeeId: newId,
      EventType: "JOINED",
      EventDate: joinDate,
      Title: "Employee onboarded",
      Details: resolvedDesignation.Designation ? `Joined as ${resolvedDesignation.Designation}` : null,
      RecordedBy: by,
    })

    return hrEmployeeRepo.getEmployeeById(newId)
  })

  return runTx()
}

exports.updateEmployee = (id, payload = {}, ctx = {}) => {
  const existing = exports.getEmployeeById(id)
  const fullName = String(payload.FullName ?? existing.FullName).trim()
  if (!fullName) throw new Error("Full name is required")

  const employmentType = String(payload.EmploymentType ?? existing.EmploymentType).toUpperCase()
  if (!VALID_EMPLOYMENT_TYPES.has(employmentType)) {
    throw new Error("Invalid employment type")
  }

  const status = String(payload.Status ?? existing.Status).toUpperCase()
  if (!VALID_STATUSES.has(status)) {
    throw new Error("Invalid employee status")
  }

  const joinDate = normalizeDate(payload.JoinDate ?? existing.JoinDate, "Join date", true)
  const userId = payload.UserId === undefined ? existing.UserId : payload.UserId ? Number(payload.UserId) : null
  if (userId !== null && userId !== existing.UserId) {
    const other = hrEmployeeRepo.getEmployeeByUserId(userId)
    if (other && other.Id !== existing.Id) {
      throw new Error(`That ERP user is already linked to ${other.FullName} (${other.EmployeeCode})`)
    }
  }

  const nextBranchId = payload.BranchId === undefined ? existing.BranchId : payload.BranchId ? Number(payload.BranchId) : null
  const resolvedDesignation =
    payload.DesignationId !== undefined || payload.Designation !== undefined
      ? resolveDesignationFields(
          payload.DesignationId === undefined ? null : payload.DesignationId,
          payload.Designation === undefined ? null : payload.Designation,
        )
      : { DesignationId: existing.DesignationId ?? null, Designation: existing.Designation ?? null }
  const by = actorName(ctx)
  const today = localToday()

  const runTx = db.transaction(() => {
    const updated = hrEmployeeRepo.updateEmployee(existing.Id, {
      UserId: userId,
      FullName: fullName,
      NicOrIdNo: payload.NicOrIdNo !== undefined ? trimOrNull(payload.NicOrIdNo) : existing.NicOrIdNo,
      DateOfBirth: payload.DateOfBirth !== undefined ? normalizeDate(payload.DateOfBirth, "Date of birth") : existing.DateOfBirth,
      Gender: payload.Gender !== undefined ? trimOrNull(payload.Gender) : existing.Gender,
      Phone: payload.Phone !== undefined ? trimOrNull(payload.Phone) : existing.Phone,
      SecondaryPhone: payload.SecondaryPhone !== undefined ? trimOrNull(payload.SecondaryPhone) : existing.SecondaryPhone,
      Email: payload.Email !== undefined ? trimOrNull(payload.Email) : existing.Email,
      Address: payload.Address !== undefined ? trimOrNull(payload.Address) : existing.Address,
      EmergencyContactName: payload.EmergencyContactName !== undefined ? trimOrNull(payload.EmergencyContactName) : existing.EmergencyContactName,
      EmergencyContactPhone: payload.EmergencyContactPhone !== undefined ? trimOrNull(payload.EmergencyContactPhone) : existing.EmergencyContactPhone,
      BranchId: nextBranchId,
      DepartmentId: payload.DepartmentId === undefined ? existing.DepartmentId : payload.DepartmentId ? Number(payload.DepartmentId) : null,
      DesignationId: resolvedDesignation.DesignationId,
      Designation: resolvedDesignation.Designation,
      EmploymentType: employmentType,
      Status: status,
      JoinDate: joinDate,
      ProbationEndDate: payload.ProbationEndDate !== undefined ? normalizeDate(payload.ProbationEndDate, "Probation end date") : existing.ProbationEndDate,
      ConfirmationDate: payload.ConfirmationDate !== undefined ? normalizeDate(payload.ConfirmationDate, "Confirmation date") : existing.ConfirmationDate,
      ExitDate: payload.ExitDate !== undefined ? normalizeDate(payload.ExitDate, "Exit date") : existing.ExitDate,
      ExitReason: payload.ExitReason !== undefined ? trimOrNull(payload.ExitReason) : existing.ExitReason,
      ReportingManagerId: payload.ReportingManagerId === undefined ? existing.ReportingManagerId : payload.ReportingManagerId ? Number(payload.ReportingManagerId) : null,
      Notes: payload.Notes !== undefined ? trimOrNull(payload.Notes) : existing.Notes,
    })

    if (nextBranchId && existing.BranchId && nextBranchId !== existing.BranchId) {
      hrEmployeeRepo.addEvent({
        EmployeeId: existing.Id,
        EventType: "BRANCH_TRANSFER",
        EventDate: today,
        Title: `Transferred to ${updated.BranchName || "new branch"}`,
        Details: `Previous branch: ${existing.BranchName || existing.BranchId}`,
        RecordedBy: by,
      })
    }

    if ((status === "RESIGNED" || status === "TERMINATED") && existing.Status !== status) {
      hrEmployeeRepo.addEvent({
        EmployeeId: existing.Id,
        EventType: "EXIT",
        EventDate: updated.ExitDate || today,
        Title: status === "RESIGNED" ? "Employee resigned" : "Employment terminated",
        Details: updated.ExitReason || null,
        RecordedBy: by,
      })
    }

    return updated
  })

  return runTx()
}

exports.listEvents = (employeeId) => {
  const emp = exports.getEmployeeById(employeeId)
  return hrEmployeeRepo.listEventsByEmployeeId(emp.Id)
}

exports.addEvent = (payload = {}, ctx = {}) => {
  const emp = exports.getEmployeeById(payload.EmployeeId)
  const eventType = String(payload.EventType || "NOTE").toUpperCase()
  if (!VALID_EVENT_TYPES.has(eventType)) {
    throw new Error("Invalid lifecycle event type")
  }
  const title = String(payload.Title || "").trim()
  if (!title) throw new Error("Event title is required")
  const eventDate = normalizeDate(payload.EventDate || localToday(), "Event date", true)

  return hrEmployeeRepo.addEvent({
    EmployeeId: emp.Id,
    EventType: eventType,
    EventDate: eventDate,
    Title: title,
    Details: trimOrNull(payload.Details),
    RecordedBy: actorName(ctx),
  })
}

exports.exportCsv = (filters = {}) => {
  const result = hrEmployeeRepo.getPagedEmployees({ ...filters, page: 1, limit: 100 })
  const headers = [
    "Employee Code",
    "Full Name",
    "Branch",
    "Department",
    "Designation",
    "Employment Type",
    "Status",
    "Phone",
    "Join Date",
  ]
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const rows = result.items.map((e) =>
    [
      e.EmployeeCode,
      e.FullName,
      e.BranchName || "",
      e.DepartmentName || "",
      e.Designation || "",
      e.EmploymentType,
      e.Status,
      e.Phone || "",
      e.JoinDate,
    ]
      .map(esc)
      .join(","),
  )
  return [headers.map(esc).join(","), ...rows].join("\n")
}

exports.isAdminOrSuperAdminRoleIds = (roleIds = []) => {
  if (!Array.isArray(roleIds)) return false
  return roleIds.some((id) => {
    const n = Number(id)
    return n === 0 || n === 1
  })
}

function createEmployeeFromUserRow(row, createdBy) {
  const fullName = trimOrNull(row.DisplayName) || trimOrNull(row.Username) || `User ${row.UserId}`
  const profileCode = trimOrNull(row.ProfileEmployeeCode)
  const employeeCode =
    profileCode && !hrEmployeeRepo.isEmployeeCodeTaken(profileCode)
      ? profileCode
      : hrEmployeeRepo.getNextEmployeeCode()

  const rawCreated = trimOrNull(row.CreatedAt)
  const joinDate = rawCreated && /^\d{4}-\d{2}-\d{2}/.test(rawCreated) ? rawCreated.slice(0, 10) : localToday()
  const rawDesignation = trimOrNull(row.JobTitle) || trimOrNull(row.PrimaryRoleName) || "Staff"
  const resolvedDesignation = resolveDesignationFields(null, rawDesignation)

  const newId = hrEmployeeRepo.createEmployee({
    EmployeeCode: employeeCode,
    UserId: Number(row.UserId),
    FullName: fullName,
    NicOrIdNo: trimOrNull(row.NicOrIdNo),
    Phone: trimOrNull(row.Phone),
    SecondaryPhone: trimOrNull(row.SecondaryPhone),
    Email: trimOrNull(row.Email),
    Address: trimOrNull(row.Address),
    EmergencyContactName: trimOrNull(row.EmergencyContactName),
    EmergencyContactPhone: trimOrNull(row.EmergencyContactPhone),
    BranchId: row.BranchId ? Number(row.BranchId) : null,
    DesignationId: resolvedDesignation.DesignationId,
    Designation: resolvedDesignation.Designation,
    EmploymentType: "FULL_TIME",
    Status: "ACTIVE",
    JoinDate: joinDate,
    Notes: trimOrNull(row.Bio),
    CreatedBy: createdBy || "system",
  })

  hrEmployeeRepo.addEvent({
    EmployeeId: newId,
    EventType: "JOINED",
    EventDate: joinDate,
    Title: "Employee onboarded",
    Details: `Auto-created from ERP user "${row.Username}" (${resolvedDesignation.Designation || rawDesignation})`,
    RecordedBy: createdBy || "system",
  })

  return newId
}

exports.ensureEmployeeForUserInTx = (userId, options = {}) => {
  const numericUserId = Number(userId)
  if (!Number.isInteger(numericUserId) || numericUserId <= 0) return null
  const existing = hrEmployeeRepo.getEmployeeByUserId(numericUserId)
  if (existing) return existing.Id

  const row = hrEmployeeRepo.getUserWithProfileForHr(numericUserId)
  if (!row) return null
  return createEmployeeFromUserRow(row, options.createdBy || "system")
}

exports.syncNonAdminUsersToEmployees = (ctx = {}) => {
  const pending = hrEmployeeRepo.listUnlinkedNonAdminUsers()
  if (!pending || pending.length === 0) {
    return { created: 0 }
  }
  const by = actorName(ctx)
  const runTx = db.transaction(() => {
    let created = 0
    for (const row of pending) {
      createEmployeeFromUserRow(row, by)
      created += 1
    }
    return { created }
  })
  return runTx()
}
