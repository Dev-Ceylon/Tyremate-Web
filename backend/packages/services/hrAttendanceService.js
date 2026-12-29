const db = require("../database/connection")
const hrAttendanceRepo = require("../repositories/hrAttendanceRepository")
const hrEmployeeRepo = require("../repositories/hrEmployeeRepository")

const VALID_ATTENDANCE_STATUSES = new Set([
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "LATE",
  "ON_LEAVE",
  "HOLIDAY",
])

function trimOrNull(val) {
  if (val === undefined || val === null) return null
  const s = String(val).trim()
  return s === "" ? null : s
}

exports.getDaily = (params = {}) => {
  const attendanceDate = String(params.attendanceDate || "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate)) {
    throw new Error("Attendance date must be in YYYY-MM-DD format")
  }
  const branchId = params.branchId ? Number(params.branchId) : null
  return hrAttendanceRepo.getDailyByDate({ attendanceDate, branchId })
}

exports.markBulk = (payload = {}, ctx = {}) => {
  const attendanceDate = String(payload.attendanceDate || "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate)) {
    throw new Error("Attendance date must be in YYYY-MM-DD format")
  }
  const entries = Array.isArray(payload.entries) ? payload.entries : []
  if (entries.length === 0) {
    throw new Error("At least one attendance entry is required")
  }

  const markedBy = ctx?.user?.username || ctx?.changedBy || "system"
  const runTx = db.transaction(() => {
    for (const entry of entries) {
      const employeeId = Number(entry.EmployeeId)
      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        throw new Error("Invalid employee ID in attendance entry")
      }
      const status = String(entry.Status || "").toUpperCase()
      if (!VALID_ATTENDANCE_STATUSES.has(status)) {
        throw new Error(`Invalid attendance status "${entry.Status}"`)
      }
      hrAttendanceRepo.upsertAttendance({
        EmployeeId: employeeId,
        BranchId: entry.BranchId ? Number(entry.BranchId) : null,
        AttendanceDate: attendanceDate,
        Status: status,
        CheckInTime: trimOrNull(entry.CheckInTime),
        CheckOutTime: trimOrNull(entry.CheckOutTime),
        Notes: trimOrNull(entry.Notes),
        MarkedBy: markedBy,
      })
    }
  })

  runTx()
  return exports.getDaily({
    attendanceDate,
    branchId: payload.branchId ? Number(payload.branchId) : null,
  })
}

exports.getEmployeeHistory = (employeeId) => {
  const emp = hrEmployeeRepo.getEmployeeById(Number(employeeId))
  if (!emp) throw new Error("Employee not found")
  return hrAttendanceRepo.getEmployeeAttendanceHistory(emp.Id)
}

exports.getMonthlySummary = (params = {}) => {
  const yearMonth = String(params.yearMonth || "").trim()
  if (!/^\d{4}-\d{2}$/.test(yearMonth)) {
    throw new Error("Month must be in YYYY-MM format")
  }
  const branchId = params.branchId ? Number(params.branchId) : null
  return hrAttendanceRepo.getMonthlySummary({ yearMonth, branchId })
}
