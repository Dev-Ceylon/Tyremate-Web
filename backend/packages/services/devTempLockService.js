const repository = require("../repositories/devTempLockRepository")
const appSettingsRepository = require("../repositories/appSettingsRepository")
const config = require("../config/devTempLockConfig")

const SETTING_ENABLED = "dev_temp_lock_enabled"
const SETTING_DURATION_DAYS = "dev_temp_lock_duration_days"
const STATUS_CACHE_TTL_MS = 60 * 1000

let statusCache = null

const invalidateCache = () => {
  statusCache = null
}

const isCacheValid = (entry, nowMs) => {
  if (!entry) return false
  if (nowMs - entry.cachedAtMs >= STATUS_CACHE_TTL_MS) return false
  if (entry.configEnabled !== Boolean(config.DEV_TEMP_LOCK_ENABLED)) return false
  if (entry.configDurationDays !== config.DEV_TEMP_LOCK_DURATION_DAYS) return false

  // If the lock is enabled and currently unlocked, never serve a cached
  // unlocked status once its expiry timestamp has been reached.
  if (entry.status.enabled && !entry.status.locked && entry.status.expiresAtUtc) {
    const expiryMs = Date.parse(entry.status.expiresAtUtc)
    if (!Number.isFinite(expiryMs) || nowMs >= expiryMs) {
      return false
    }
  }

  return true
}

const isEnabled = () => {
  try {
    const val = appSettingsRepository.get(SETTING_ENABLED)
    if (val !== null && val !== undefined) {
      return val === "true" || val === "1"
    }
  } catch (_e) {
    // AppSettings table might not exist yet during initial boot
  }
  return Boolean(config.DEV_TEMP_LOCK_ENABLED)
}

const getDurationDays = () => {
  try {
    const val = appSettingsRepository.get(SETTING_DURATION_DAYS)
    if (val !== null && val !== undefined) {
      const parsed = parseInt(val, 10)
      if (Number.isFinite(parsed) && parsed > 0) return parsed
    }
  } catch (_e) {
    // fallback
  }
  return Number.isFinite(config.DEV_TEMP_LOCK_DURATION_DAYS) ? config.DEV_TEMP_LOCK_DURATION_DAYS : 14
}

const initialize = () => {
  if (!isEnabled()) return null

  const current = repository.get()
  if (current) return current

  const durationDays = getDurationDays()
  const firstStartedAt = new Date()
  const expiresAt = new Date(
    firstStartedAt.getTime() + durationDays * 24 * 60 * 60 * 1000,
  )

  const created = repository.initialize({
    firstStartedAtUtc: firstStartedAt.toISOString(),
    expiresAtUtc: expiresAt.toISOString(),
  })
  invalidateCache()
  return created
}

const readStatusFromDb = () => {
  const enabled = isEnabled()
  const durationDays = getDurationDays()

  if (!enabled) {
    const current = repository.get()
    return {
      enabled: false,
      locked: false,
      durationDays,
      firstStartedAtUtc: current ? current.FirstStartedAtUtc : null,
      expiresAtUtc: current ? current.ExpiresAtUtc : null,
      lockedAtUtc: current ? current.LockedAtUtc : null,
    }
  }

  const state = repository.get() || initialize()
  if (!state) throw new Error("Development lock state could not be initialized")

  const now = new Date()
  const expiry = Date.parse(state.ExpiresAtUtc)
  const invalidExpiry = !Number.isFinite(expiry)
  const isExpired = invalidExpiry || now.getTime() >= expiry
  const lockedState = state.LockedAtUtc || (isExpired ? now.toISOString() : null)
  const finalState = isExpired && !state.LockedAtUtc
    ? repository.markLocked(lockedState)
    : state

  return {
    enabled: true,
    locked: Boolean(finalState.LockedAtUtc) || invalidExpiry,
    durationDays,
    firstStartedAtUtc: finalState.FirstStartedAtUtc,
    expiresAtUtc: finalState.ExpiresAtUtc,
    lockedAtUtc: finalState.LockedAtUtc || null,
  }
}

const getStatus = (options = {}) => {
  const forceRefresh = Boolean(options && options.forceRefresh)
  const nowMs = Date.now()

  if (!forceRefresh && isCacheValid(statusCache, nowMs)) {
    return { ...statusCache.status }
  }

  const fresh = readStatusFromDb()
  statusCache = {
    status: { ...fresh },
    cachedAtMs: nowMs,
    configEnabled: Boolean(config.DEV_TEMP_LOCK_ENABLED),
    configDurationDays: config.DEV_TEMP_LOCK_DURATION_DAYS,
  }
  return { ...fresh }
}

const configure = (payload = {}, user = null) => {
  invalidateCache()
  try {
  const username = user && user.username ? user.username : "superadmin"

  if (typeof payload.enabled === "boolean") {
    appSettingsRepository.set(SETTING_ENABLED, String(payload.enabled), username)
  }

  let durationDays = getDurationDays()
  if (typeof payload.durationDays === "number" && payload.durationDays > 0) {
    durationDays = Math.floor(payload.durationDays)
    appSettingsRepository.set(SETTING_DURATION_DAYS, String(durationDays), username)
  }

  const enabled = isEnabled()
  const now = new Date()

  if (enabled) {
    const current = repository.get()
    const isCurrentlyExpired = current && Date.parse(current.ExpiresAtUtc) <= now.getTime()
    const isCurrentlyLocked = Boolean(current && current.LockedAtUtc)
    const shouldReset = Boolean(payload.restartPeriod) || !current || isCurrentlyLocked || isCurrentlyExpired

    if (payload.expiresAtUtc && Number.isFinite(Date.parse(payload.expiresAtUtc))) {
      const explicitExpiry = new Date(payload.expiresAtUtc)
      const isPast = explicitExpiry.getTime() <= now.getTime()
      repository.setLockPeriod({
        expiresAtUtc: explicitExpiry.toISOString(),
        lockedAtUtc: isPast ? now.toISOString() : null,
      })
    } else if (shouldReset) {
      const newExpiry = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000)
      repository.setLockPeriod({
        expiresAtUtc: newExpiry.toISOString(),
        lockedAtUtc: null,
      })
    } else if (current && typeof payload.durationDays === "number") {
      const start = Date.parse(current.FirstStartedAtUtc)
      const baseTime = Number.isFinite(start) ? start : now.getTime()
      const newExpiry = new Date(baseTime + durationDays * 24 * 60 * 60 * 1000)
      const isPast = newExpiry.getTime() <= now.getTime()
      repository.setLockPeriod({
        expiresAtUtc: newExpiry.toISOString(),
        lockedAtUtc: isPast ? now.toISOString() : null,
      })
    }
  } else {
    if (payload.clearLocked) {
      repository.clearLocked()
    }
  }

    invalidateCache()
    return getStatus({ forceRefresh: true })
  } catch (error) {
    invalidateCache()
    throw error
  }
}

module.exports = {
  initialize,
  getStatus,
  configure,
  invalidateCache,
  STATUS_CACHE_TTL_MS,
}
