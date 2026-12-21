const db = require("../../database/connection")
const productStorageBatchRepo = require("../../repositories/productStorageBatchRepository")
const { getReminderTypeId, REMINDER_TYPE_CODES } = require("../../constants/reminderTypeConstants")
const { logError } = require("../../errors/errorLogger")
const { createMonitorScheduler } = require("./monitorScheduler")

const DEFAULT_EXPIRY_LEAD_DAYS = 30
const DEFAULT_RECHARGE_DAYS = 30
const DEFAULT_POLL_INTERVAL_MS = 30000
const ENV_POLL_INTERVAL_MS = "PRODUCT_LIFECYCLE_MONITOR_INTERVAL_MS"

let currentIntervalMs = DEFAULT_POLL_INTERVAL_MS

const toIsoDate = (date) => date.toISOString().slice(0, 10)

const addDays = (isoDate, days) => {
  const d = new Date(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + days)
  return toIsoDate(d)
}

function syncProductLifecycleReminders({
  expiryLeadDays = DEFAULT_EXPIRY_LEAD_DAYS,
  rechargeIntervalDays = DEFAULT_RECHARGE_DAYS,
  today = toIsoDate(new Date()),
} = {}) {
  const expiryCutoff = addDays(today, expiryLeadDays)
  const batches = productStorageBatchRepo.getBatchesForLifecycleSync()

  const expiryTypeId =
    getReminderTypeId("TYRE_EXPIRY") ||
    getReminderTypeId("BATTERY_EXPIRY")
  const rechargeTypeId = getReminderTypeId("BATTERY_RECHARGE")

  let createdExpiry = 0
  let createdRecharge = 0
  let completed = 0

  const runTx = db.transaction(() => {
    const selectExisting = db.prepare(`
      SELECT Id, ReminderId
      FROM ProductLifecycleReminder
      WHERE ProductStorageBatchId = ? AND ReminderKind = ? AND IsDone = 0
      LIMIT 1
    `)
    const insertReminder = db.prepare(`
      INSERT INTO Reminders (ReminderTypeID, ReminderDate, IsCompleted)
      VALUES (?, ?, 0)
    `)
    const insertLink = db.prepare(`
      INSERT INTO ProductLifecycleReminder (
        ProductStorageBatchId, ProductId, ProductTypeId, LocationId,
        ReminderId, ReminderKind, DueDate, IsDone
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `)

    for (const batch of batches) {
      if (Number(batch.TrackExpiry) === 1 && batch.ExpiryDate && expiryCutoff && batch.ExpiryDate <= expiryCutoff && expiryTypeId) {
        const existing = selectExisting.get(batch.BatchId, "EXPIRY")
        if (!existing) {
          const r = insertReminder.run(expiryTypeId, batch.ExpiryDate)
          insertLink.run(
            batch.BatchId,
            batch.ProductId,
            batch.ProductTypeId,
            batch.LocationId,
            r.lastInsertRowid,
            "EXPIRY",
            batch.ExpiryDate,
          )
          createdExpiry += 1
        }
      }

      if (Number(batch.TrackRecharge) === 1 && rechargeTypeId) {
        const baselineDate = (batch.LastRechargedDate || batch.CreatedAt || "").slice(0, 10)
        const dueDate = baselineDate ? addDays(baselineDate, rechargeIntervalDays) : null
        if (dueDate && dueDate <= today) {
          const existing = selectExisting.get(batch.BatchId, "RECHARGE")
          if (!existing) {
            const r = insertReminder.run(rechargeTypeId, dueDate)
            insertLink.run(
              batch.BatchId,
              batch.ProductId,
              batch.ProductTypeId,
              batch.LocationId,
              r.lastInsertRowid,
              "RECHARGE",
              dueDate,
            )
            createdRecharge += 1
          }
        }
      }
    }

    // Complete reminders for depleted batches or recharged batches
    const pendingLinks = db
      .prepare(`
        SELECT plr.Id, plr.ReminderId, plr.ReminderKind, plr.DueDate, b.Quantity, b.LastRechargedDate
        FROM ProductLifecycleReminder plr
        INNER JOIN ProductStorageBatch b ON b.Id = plr.ProductStorageBatchId
        WHERE plr.IsDone = 0
      `)
      .all()

    const markLinkDone = db.prepare("UPDATE ProductLifecycleReminder SET IsDone = 1 WHERE Id = ?")
    const markReminderDone = db.prepare("UPDATE Reminders SET IsCompleted = 1 WHERE ID = ?")

    for (const link of pendingLinks) {
      const depleted = Number(link.Quantity || 0) <= 0
      const rechargedRecently =
        link.ReminderKind === "RECHARGE" &&
        link.LastRechargedDate &&
        link.DueDate &&
        link.LastRechargedDate > link.DueDate

      if (depleted || rechargedRecently) {
        markLinkDone.run(link.Id)
        markReminderDone.run(link.ReminderId)
        completed += 1
      }
    }
  })

  runTx()
  return { createdExpiry, createdRecharge, completed }
}

const runSync = () => {
  try {
    const result = syncProductLifecycleReminders()
    if (result.createdExpiry > 0 || result.createdRecharge > 0 || result.completed > 0) {
      console.log(
        `Product lifecycle monitor: created ${result.createdExpiry} expiry, ${result.createdRecharge} recharge, completed ${result.completed}`,
      )
    }
  } catch (error) {
    logError(error, { channel: "productLifecycleMonitor:sync" })
  }
}

const scheduler = createMonitorScheduler(runSync)

function start(options = {}) {
  if (scheduler.isRunning()) {
    return { started: false, intervalMs: currentIntervalMs }
  }
  const parsed = Number(options.intervalMs ?? process.env[ENV_POLL_INTERVAL_MS] ?? DEFAULT_POLL_INTERVAL_MS)
  currentIntervalMs = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_POLL_INTERVAL_MS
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

module.exports = {
  syncProductLifecycleReminders,
  start,
  stop,
}
