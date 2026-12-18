const batteryExpiryReminderService = require("../batteryExpiryReminderService")
const { logError } = require("../../errors/errorLogger")
const { createMonitorScheduler } = require("./monitorScheduler")

const DEFAULT_POLL_INTERVAL_MS = 30000
const ENV_POLL_INTERVAL_MS = "BATTERY_REMINDER_MONITOR_INTERVAL_MS"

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
    const result = batteryExpiryReminderService.syncBatteryReminders()

    const totalCreated =
      (result.createdExpiry || 0) +
      (result.createdRecharge || 0) +
      (result.createdWarranty || 0)

    if (totalCreated > 0 || (result.completedCount || 0) > 0) {
      console.log(
        `Battery reminder monitor: created ${totalCreated} (exp: ${result.createdExpiry}, rec: ${result.createdRecharge}, war: ${result.createdWarranty}), completed ${result.completedCount}`
      )
    }
  } catch (error) {
    logError(error, { channel: "batteryReminderMonitor:sync" })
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
  syncNow: runSync,
}
