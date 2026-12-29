const db = require("../database/connection")
const hrLeaveRepo = require("../repositories/hrLeaveRepository")
const hrEmployeeRepo = require("../repositories/hrEmployeeRepository")
const hrAttendanceRepo = require("../repositories/hrAttendanceRepository")

let leaveTypeCache = null

function resetCache() {
  leaveTypeCache = null
}

function enumerateIsoDates(fromDate, toDate) {
  const out = []
  const [fy, fm, fd] = fromDate.split("-").map(Number)
  const [ty, tm, td] = toDate.split("-").map(Number)
  let cur = Date.UTC(fy, fm - 1, fd)
  const end = Date.UTC(ty, tm - 1, td)
  while (cur <= end && out.length < 180) {
    const dt = new Date(cur)
    out.push([
      dt.getUTCFullYear(),
      String(dt.getUTCMonth() + 1).padStart(2, "0"),
      String(dt.getUTCDate()).padStart(2, "0"),
    ].join("-"))
    cur += 86_400_000
  }
  return out
}

function nowIsoLocal() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function actorName(ctx) {
  return ctx?.user?.username || ctx?.changedBy || "system"
}

exports.resetCache = resetCache

exports.listLeaveTypes = (options = {}) => {
  if (!leaveTypeCache) {
    leaveTypeCache = hrLeaveRepo.listLeaveTypes({ activeOnly: false })
  }
  const rows = leaveTypeCache.map((t) => ({ ...t }))
  return options.activeOnly ? rows.filter((t) => Number(t.IsActive) === 1) : rows
}

exports.saveLeaveType = (payload = {}) => {
  const id = payload.Id ? Number(payload.Id) : null
  const code = String(payload.Code || "").trim().toUpperCase()
  const name = String(payload.Name || "").trim()
  if (!code) throw new Error("Leave type code is required")
  if (!name) throw new Error("Leave type name is required")
  const defaultAnnualDays = Number(payload.DefaultAnnualDays ?? 0)
  if (!Number.isFinite(defaultAnnualDays) || defaultAnnualDays < 0) {
    throw new Error("Default annual days must be zero or positive")
  }
  const saved = hrLeaveRepo.saveLeaveType({
    id,
    code,
    name,
    defaultAnnualDays,
    requiresDocument: Boolean(payload.RequiresDocument),
    isPaid: payload.IsPaid === undefined ? true : Boolean(payload.IsPaid),
    isActive: payload.IsActive === undefined ? true : Boolean(payload.IsActive),
  })
  leaveTypeCache = null
  return saved
}

exports.getBalances = ({ employeeId, year }) => {
  const emp = hrEmployeeRepo.getEmployeeById(Number(employeeId))
  if (!emp) throw new Error("Employee not found")
  const y = Number(year) || new Date().getFullYear()
  return hrLeaveRepo.getBalancesByEmployeeYear(emp.Id, y)
}

exports.setBalance = (payload = {}) => {
  const emp = hrEmployeeRepo.getEmployeeById(Number(payload.EmployeeId))
  if (!emp) throw new Error("Employee not found")
  const leaveType = hrLeaveRepo.getLeaveTypeById(Number(payload.LeaveTypeId))
  if (!leaveType) throw new Error("Leave type not found")
  const year = Number(payload.Year) || new Date().getFullYear()
  const allocatedDays = Number(payload.AllocatedDays)
  if (!Number.isFinite(allocatedDays) || allocatedDays < 0) {
    throw new Error("Allocated days must be zero or positive")
  }
  hrLeaveRepo.upsertBalance({
    employeeId: emp.Id,
    leaveTypeId: leaveType.Id,
    year,
    allocatedDays,
  })
  return hrLeaveRepo.getBalancesByEmployeeYear(emp.Id, year)
}

exports.getPagedRequests = (filters = {}) => {
  return hrLeaveRepo.getPagedRequests(filters)
}

exports.createRequest = (payload = {}, ctx = {}) => {
  let employeeId = payload.EmployeeId ? Number(payload.EmployeeId) : null
  if (!employeeId && ctx?.user?.id) {
    const linked = hrEmployeeRepo.getEmployeeByUserId(Number(ctx.user.id))
    if (linked) employeeId = linked.Id
  }
  if (!employeeId) {
    throw new Error("Your user account is not linked to an HR employee record")
  }
  const emp = hrEmployeeRepo.getEmployeeById(employeeId)
  if (!emp) throw new Error("Employee not found")

  const leaveType = hrLeaveRepo.getLeaveTypeById(Number(payload.LeaveTypeId))
  if (!leaveType || Number(leaveType.IsActive) !== 1) {
    throw new Error("Valid active leave type is required")
  }

  const fromDate = String(payload.FromDate || "").trim()
  const toDate = String(payload.ToDate || fromDate).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    throw new Error("From and To dates must be in YYYY-MM-DD format")
  }
  if (toDate < fromDate) {
    throw new Error("To date cannot be before From date")
  }

  const isHalfDay = Boolean(payload.IsHalfDay)
  if (isHalfDay && fromDate !== toDate) {
    throw new Error("Half-day leave must start and end on the same date")
  }
  const days = isHalfDay ? 0.5 : enumerateIsoDates(fromDate, toDate).length
  if (days <= 0) {
    throw new Error("Leave duration must be greater than 0")
  }

  const reason = String(payload.Reason || "").trim()
  if (!reason) throw new Error("Leave reason is required")

  if (hrLeaveRepo.hasOverlappingRequest(emp.Id, fromDate, toDate)) {
    throw new Error("Employee already has an overlapping pending or approved leave request for these dates")
  }

  const year = Number(fromDate.slice(0, 4))
  if (Number(leaveType.IsPaid) === 1 && Number(leaveType.DefaultAnnualDays) > 0) {
    const balances = hrLeaveRepo.getBalancesByEmployeeYear(emp.Id, year)
    const bal = balances.find((b) => b.LeaveTypeId === leaveType.Id)
    if (bal && Number(bal.RemainingDays) < days) {
      throw new Error(`Insufficient ${leaveType.Name} balance (${bal.RemainingDays} days remaining)`)
    }
  }

  const runTx = db.transaction(() => {
    const requestNo = hrLeaveRepo.getNextRequestNo(year)
    return hrLeaveRepo.createRequest({
      RequestNo: requestNo,
      EmployeeId: emp.Id,
      LeaveTypeId: leaveType.Id,
      FromDate: fromDate,
      ToDate: toDate,
      Days: days,
      IsHalfDay: isHalfDay,
      Reason: reason,
      CreatedBy: actorName(ctx),
    })
  })

  return runTx()
}

exports.reviewRequest = (id, payload = {}, ctx = {}) => {
  const reqRow = hrLeaveRepo.getRequestById(Number(id))
  if (!reqRow) throw new Error("Leave request not found")
  if (reqRow.Status !== "PENDING") {
    throw new Error(`Cannot review a leave request that is already ${reqRow.Status}`)
  }

  const decision = String(payload.decision || payload.Status || "").toUpperCase()
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new Error("Review decision must be APPROVED or REJECTED")
  }

  const reviewer = actorName(ctx)
  const reviewedAt = nowIsoLocal()
  const reviewNote = payload.reviewNote ? String(payload.reviewNote).trim() : null

  if (decision === "REJECTED") {
    return hrLeaveRepo.updateRequestStatus(reqRow.Id, {
      status: "REJECTED",
      reviewedBy: reviewer,
      reviewedAt,
      reviewNote,
    })
  }

  const leaveType = hrLeaveRepo.getLeaveTypeById(reqRow.LeaveTypeId)
  const emp = hrEmployeeRepo.getEmployeeById(reqRow.EmployeeId)
  const year = Number(reqRow.FromDate.slice(0, 4))
  const dates = enumerateIsoDates(reqRow.FromDate, reqRow.ToDate)

  const runTx = db.transaction(() => {
    const updated = hrLeaveRepo.updateRequestStatus(reqRow.Id, {
      status: "APPROVED",
      reviewedBy: reviewer,
      reviewedAt,
      reviewNote,
    })
    hrLeaveRepo.incrementUsedDays(
      reqRow.EmployeeId,
      reqRow.LeaveTypeId,
      year,
      Number(reqRow.Days),
      leaveType ? leaveType.DefaultAnnualDays : 0,
    )
    const attStatus = Number(reqRow.IsHalfDay) === 1 ? "HALF_DAY" : "ON_LEAVE"
    for (const d of dates) {
      hrAttendanceRepo.upsertAttendance({
        EmployeeId: reqRow.EmployeeId,
        BranchId: emp ? emp.BranchId : null,
        AttendanceDate: d,
        Status: attStatus,
        CheckInTime: null,
        CheckOutTime: null,
        Notes: `${reqRow.RequestNo}: ${reqRow.LeaveTypeName}`,
        MarkedBy: reviewer,
      })
    }
    return updated
  })

  return runTx()
}

exports.cancelRequest = (id, ctx = {}) => {
  const reqRow = hrLeaveRepo.getRequestById(Number(id))
  if (!reqRow) throw new Error("Leave request not found")
  if (reqRow.Status !== "PENDING") {
    throw new Error("Only pending leave requests can be cancelled")
  }
  return hrLeaveRepo.updateRequestStatus(reqRow.Id, {
    status: "CANCELLED",
    reviewedBy: actorName(ctx),
    reviewedAt: nowIsoLocal(),
    reviewNote: "Cancelled by requester",
  })
}
