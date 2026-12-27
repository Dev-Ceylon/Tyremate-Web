const db = require("../database/connection")
const userProfileRepo = require("../repositories/userProfileRepository")
const authRepo = require("../repositories/authRepository")
const branchRepo = require("../repositories/branchRepository")
const { sessionStore } = require("../../apps/electron/auth/sessionStore")
const { NotFoundError, UnauthorizedError, ValidationError } = require("../errors/appErrors")

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function cleanStr(value, maxLen, label) {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  if (!trimmed) return null
  if (trimmed.length > maxLen) {
    throw new ValidationError(`${label} must be ${maxLen} characters or fewer`)
  }
  return trimmed
}

function hydrateProfile(row) {
  if (!row) return null
  const roles = authRepo.getRolesByUserId(row.UserId)
  const permissions = authRepo.getPermissionsByUserId(row.UserId)
  return {
    ...row,
    Roles: roles,
    Permissions: permissions,
  }
}

exports.getProfileByUserId = (userId) => {
  const id = Number(userId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Valid userId is required")
  }
  const row = userProfileRepo.getByUserId(id)
  if (!row) {
    throw new NotFoundError("User not found")
  }
  return hydrateProfile(row)
}

exports.getMyProfile = (ctx = {}) => {
  const user = ctx.user || sessionStore.getUser()
  if (!user || !user.id) {
    throw new UnauthorizedError("Unauthorized")
  }
  return exports.getProfileByUserId(user.id)
}

exports.updateMyProfile = (payload = {}, ctx = {}) => {
  const user = ctx.user || sessionStore.getUser()
  if (!user || !user.id) {
    throw new UnauthorizedError("Unauthorized")
  }

  const displayName = cleanStr(payload.displayName ?? payload.DisplayName, 100, "Display name")
  const email = cleanStr(payload.email ?? payload.Email, 120, "Email")
  if (email && !EMAIL_RE.test(email)) {
    throw new ValidationError("Please enter a valid email address")
  }

  const phone = cleanStr(payload.phone ?? payload.Phone, 40, "Primary phone")
  const secondaryPhone = cleanStr(payload.secondaryPhone ?? payload.SecondaryPhone, 40, "Secondary phone")
  const jobTitle = cleanStr(payload.jobTitle ?? payload.JobTitle, 80, "Job title")
  const department = cleanStr(payload.department ?? payload.Department, 80, "Department")
  const employeeCode = cleanStr(payload.employeeCode ?? payload.EmployeeCode, 40, "Employee code")
  const address = cleanStr(payload.address ?? payload.Address, 250, "Address")
  const nicOrIdNo = cleanStr(payload.nicOrIdNo ?? payload.NicOrIdNo, 40, "NIC / ID number")
  const emergencyContactName = cleanStr(
    payload.emergencyContactName ?? payload.EmergencyContactName,
    100,
    "Emergency contact name",
  )
  const emergencyContactPhone = cleanStr(
    payload.emergencyContactPhone ?? payload.EmergencyContactPhone,
    40,
    "Emergency contact phone",
  )
  const bio = cleanStr(payload.bio ?? payload.Bio, 400, "Bio")

  const rawAvatarColor = String(payload.avatarColor ?? payload.AvatarColor ?? "#2563eb").trim()
  if (!HEX_COLOR_RE.test(rawAvatarColor)) {
    throw new ValidationError("Avatar color must be a valid 6-digit hex color")
  }

  const rawBranchId = payload.branchId ?? payload.BranchId
  let branchId = null
  if (rawBranchId !== undefined && rawBranchId !== null && rawBranchId !== "") {
    const parsedBranchId = Number(rawBranchId)
    if (!Number.isInteger(parsedBranchId) || parsedBranchId <= 0 || !branchRepo.getBranchById(parsedBranchId)) {
      throw new NotFoundError("Selected branch not found")
    }
    branchId = parsedBranchId
  }

  const runTx = db.transaction(() => {
    userProfileRepo.updateDisplayName(user.id, displayName)
    return userProfileRepo.upsert(user.id, {
      Email: email,
      Phone: phone,
      SecondaryPhone: secondaryPhone,
      JobTitle: jobTitle,
      Department: department,
      EmployeeCode: employeeCode,
      BranchId: branchId,
      Address: address,
      NicOrIdNo: nicOrIdNo,
      EmergencyContactName: emergencyContactName,
      EmergencyContactPhone: emergencyContactPhone,
      Bio: bio,
      AvatarColor: rawAvatarColor,
    })
  })

  const updatedRow = runTx()

  // Keep live session displayName in sync so the top-nav updates immediately.
  const currentSession = sessionStore.getUser()
  if (currentSession && Number(currentSession.id) === Number(user.id)) {
    sessionStore.setUser({
      ...currentSession,
      displayName: updatedRow.DisplayName,
    })
  }

  return hydrateProfile(updatedRow)
}
