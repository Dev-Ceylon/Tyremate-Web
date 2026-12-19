const tyreExpiryReminderService = require("../tyreExpiryReminderService")
const { logError } = require("../../errors/errorLogger")
const { createMonitorScheduler } = require("./monitorScheduler")

const DEFAULT_POLL_INTERVAL_MS = 30000

const ENV_POLL_INTERVAL_MS = "TYRE_EXPIRY_MONITOR_INTERVAL_MS"

let currentIntervalMs = DEFAULT_POLL_INTERVAL_MS

const parseIntervalMs = (value, fallback) => {
  const parsed = Math.floor(Number(value))

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback
  }

  return parsed
}

const resolveIntervalMs = (options = {}) => {
  if (options.intervalMs !== undefined) {
    return parseIntervalMs(options.intervalMs, DEFAULT_POLL_INTERVAL_MS)
  }

  if (process.env[ENV_POLL_INTERVAL_MS]) {
    return parseIntervalMs(process.env[ENV_POLL_INTERVAL_MS], DEFAULT_POLL_INTERVAL_MS)
  }

  return DEFAULT_POLL_INTERVAL_MS
}

const runSync = () => {
  try {
    const result = tyreExpiryReminderService.syncTyreExpiryReminders()

    if (result.created > 0 || result.completed > 0) {
      console.log(
        `Tyre expiry monitor: created ${result.created}, completed ${result.completed}, expiring ${result.expiring}`
      )
    }
  } catch (error) {
    logError(error, { channel: "tyreExpiryMonitor:sync" })
  }
}

const scheduler = createMonitorScheduler(runSync)

function start(options = {}) {
  if (scheduler.isRunning()) {
    return { started: false, intervalMs: currentIntervalMs }
  }

  currentIntervalMs = resolveIntervalMs(options)
  scheduler.start({
    intervalMs: currentIntervalMs,
    initialDelayMs: options.initialDelayMs || 0,
    requireAuth: Boolean(options.requireAuth),
    pauseWhenHidden: Boolean(options.pauseWhenHidden),
  })

  return { started: true, intervalMs: currentIntervalMs }
}

function stop() {
  scheduler.stop()
}

function setIntervalMs(intervalMs) {
  const nextMs = parseIntervalMs(intervalMs, currentIntervalMs)
  currentIntervalMs = nextMs
  scheduler.setIntervalMs(currentIntervalMs)
  return currentIntervalMs
}

function getIntervalMs() {
  return currentIntervalMs
}

module.exports = {
  DEFAULT_POLL_INTERVAL_MS,
  start,
  stop,
  setIntervalMs,
  getIntervalMs,
  syncNow: runSync
}