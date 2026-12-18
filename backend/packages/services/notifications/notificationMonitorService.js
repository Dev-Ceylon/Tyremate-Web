const reminderRepo = require("../../repositories/reminderRepository");
const notificationEvents = require("../../events/notificationEvents");
const notificationService = require("../notificationService");
const { enrichReminder, batchEnrichReminders } = require("./reminderEnrichmentService");
const { buildNotificationPayload } = require("./reminderNotificationPayloadService");
const { createMonitorScheduler } = require("./monitorScheduler");

const POLL_INTERVAL_MS = 60000;
//const POLL_INTERVAL_MS = 2000;

let lastSnapshotKey = null;

const syncPendingReminderNotifications = () => {
  let pendingReminders = [];
  try {
    pendingReminders = reminderRepo.getPendingReminders();
  } catch (error) {
    console.error("Notification monitor: failed to fetch pending reminders", error);
    return { count: 0, reminders: [] };
  }

  let enrichedReminders = [];
  try {
    enrichedReminders = batchEnrichReminders(pendingReminders);
  } catch (error) {
    console.error("Notification monitor: failed to enrich reminders", error);
    enrichedReminders = pendingReminders;
  }

  const snapshotKey = enrichedReminders
    .map((reminder) => `${reminder.ReminderTypeCode}:${reminder.ID}:${reminder.Date || ""}`)
    .sort()
    .join("|");

  let payloads = [];
  for (const reminder of enrichedReminders) {
    try {
      payloads.push(buildNotificationPayload(reminder));
    } catch (error) {
      console.error(`Notification monitor: failed to build payload for reminder ${reminder.ID}`, error);
    }
  }

  try {
    notificationService.createNotificationsBatch(payloads);
  } catch (error) {
    console.error("Notification monitor: failed to create notifications batch", error);
  }

  let existingNotifications = [];
  try {
    existingNotifications = notificationService.getAllNotifications();
  } catch (error) {
    console.error("Notification monitor: failed to fetch existing notifications", error);
  }

  if (existingNotifications.length > 0 ) {
    const randomIndex = Math.floor(Math.random() * existingNotifications.length);

    try {
      notificationEvents.emit("inquiry-notification", {
        action: "pending-found",
        count: enrichedReminders.length,
        reminders: enrichedReminders,
        existingNotifications: [existingNotifications[randomIndex]],
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Notification monitor: failed to emit inquiry-notification event", error);
    }
  }

  lastSnapshotKey = snapshotKey || null;

  return {
    count: enrichedReminders.length,
    reminders: enrichedReminders
  };
};

const scheduler = createMonitorScheduler(() => {
  try {
    syncPendingReminderNotifications();
  } catch (error) {
    console.error("Notification monitor error", error);
  }
});

function start(options = {}) {
  if (scheduler.isRunning()) {
    return;
  }

  const intervalMs =
    typeof options.intervalMs === "number" && options.intervalMs > 0
      ? Math.floor(options.intervalMs)
      : POLL_INTERVAL_MS;

  scheduler.start({
    intervalMs,
    initialDelayMs: options.initialDelayMs || 0,
    requireAuth: Boolean(options.requireAuth),
    pauseWhenHidden: Boolean(options.pauseWhenHidden),
  });
}

function stop() {
  if (!scheduler.isRunning()) {
    return;
  }

  scheduler.stop();
  lastSnapshotKey = null;
}

module.exports = {
  buildNotificationPayload,
  enrichReminder,
  syncPendingReminderNotifications,
  start,
  stop
};
