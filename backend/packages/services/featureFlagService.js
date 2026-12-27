const db = require("../database/connection")
const appSettingsRepo = require("../repositories/appSettingsRepository")
const { FEATURE_DEFINITIONS, FEATURE_KEY_SET } = require("../constants/featureFlagConstants")
const { ForbiddenError, ValidationError } = require("../errors/appErrors")

const SETTING_PREFIX = "feature."

let cachedFlags = null
let cachedUpdatedAt = null

function isSuperAdminUser(user) {
  if (!user) return false
  if (
    Array.isArray(user.roles) &&
    user.roles.some((r) => Number(r.roleId) === 0 || r.roleName === "Super Admin")
  ) {
    return true
  }
  if (Array.isArray(user.roleIds) && user.roleIds.some((id) => Number(id) === 0)) {
    return true
  }
  return user.username === "superadmin"
}

function assertSuperAdmin(user) {
  if (!isSuperAdminUser(user)) {
    throw new ForbiddenError("Only Super Admin can enable or disable system features")
  }
}

function loadFlagsFromDb() {
  const rows = appSettingsRepo.getMany(SETTING_PREFIX)
  const rowMap = new Map(rows.map((r) => [r.SettingKey, r]))
  const flags = {}

  for (const def of FEATURE_DEFINITIONS) {
    const row = rowMap.get(`${SETTING_PREFIX}${def.key}`)
    flags[def.key] = row ? row.SettingValue !== "0" : true
  }

  cachedFlags = flags
  cachedUpdatedAt =
    rows
      .map((r) => r.UpdatedAt)
      .filter(Boolean)
      .sort()
      .pop() || null
}

function ensureCache() {
  if (!cachedFlags) {
    loadFlagsFromDb()
  }
}

exports.resetCache = () => {
  cachedFlags = null
  cachedUpdatedAt = null
}

exports.getFeatureFlags = () => {
  ensureCache()
  return {
    definitions: FEATURE_DEFINITIONS,
    flags: { ...cachedFlags },
    updatedAt: cachedUpdatedAt,
  }
}

exports.isFeatureEnabled = (key) => {
  if (!key || !FEATURE_KEY_SET.has(key)) return true
  ensureCache()
  return cachedFlags[key] !== false
}

exports.setFeatureFlag = (key, enabled, ctx = {}) => {
  assertSuperAdmin(ctx.user)
  const cleanKey = String(key || "").trim()
  if (!FEATURE_KEY_SET.has(cleanKey)) {
    throw new ValidationError(`Unknown feature key: ${cleanKey}`)
  }

  appSettingsRepo.set(
    `${SETTING_PREFIX}${cleanKey}`,
    enabled ? "1" : "0",
    ctx.changedBy || (ctx.user?.id ? String(ctx.user.id) : null),
  )
  exports.resetCache()
  return exports.getFeatureFlags()
}

exports.setFeatureFlags = (updates = {}, ctx = {}) => {
  assertSuperAdmin(ctx.user)
  if (!updates || typeof updates !== "object") {
    throw new ValidationError("Updates object is required")
  }

  const entries = Object.entries(updates)
  for (const [key] of entries) {
    if (!FEATURE_KEY_SET.has(key)) {
      throw new ValidationError(`Unknown feature key: ${key}`)
    }
  }

  const changedBy = ctx.changedBy || (ctx.user?.id ? String(ctx.user.id) : null)
  const runTx = db.transaction(() => {
    for (const [key, enabled] of entries) {
      appSettingsRepo.set(`${SETTING_PREFIX}${key}`, enabled ? "1" : "0", changedBy)
    }
  })
  runTx()

  exports.resetCache()
  return exports.getFeatureFlags()
}
