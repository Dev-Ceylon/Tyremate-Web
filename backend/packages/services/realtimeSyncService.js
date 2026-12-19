const db = require("../database/connection");
const realtimeEvents = require("../events/realtimeEvents");
const realtimeSyncRepository = require("../repositories/realtimeSyncRepository");
const { sessionStore } = require("../../apps/electron/auth/sessionStore");

const DEFAULT_POLL_INTERVAL_MS = 4000;
const BACKOFF_MAX_MS = 30000;
const ENTITY_KEYS = ["inquiry", "so", "po"];
const ACTIVITY_DEFER_MS = 1500;
const MAX_DEFER_MS = 15000;

let timerId = null;
let isRunning = false;
let isTabVisible = true;
let pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
let lastVersions = null;
let consecutiveErrors = 0;
let activeIpcCount = 0;
let lastActivityAtMs = 0;
let lastPollAtMs = 0;

function getSyncState() {
  return realtimeSyncRepository.getSyncState();
}

function shouldPollPeriodically() {
  return db.name !== "sqljs";
}

function clearScheduledPoll() {
  if (timerId) {
    clearTimeout(timerId);
    timerId = null;
  }
}

function beginActivity() {
  activeIpcCount += 1;
  lastActivityAtMs = Date.now();
}

function endActivity() {
  activeIpcCount = Math.max(0, activeIpcCount - 1);
  lastActivityAtMs = Date.now();
}

function getDeferralMs(nowMs) {
  if (activeIpcCount > 0) {
    return ACTIVITY_DEFER_MS;
  }
  const sinceActivity = nowMs - lastActivityAtMs;
  const sinceLastPoll = nowMs - lastPollAtMs;
  if (lastActivityAtMs > 0 && sinceActivity < ACTIVITY_DEFER_MS && sinceLastPoll < MAX_DEFER_MS) {
    return Math.max(1, ACTIVITY_DEFER_MS - sinceActivity);
  }
  return 0;
}

function pollNow({ emitIfChanged = true, reschedule = true } = {}) {
  if (!sessionStore.getUser()) {
    return null;
  }

  const state = realtimeSyncRepository.getSyncState();
  consecutiveErrors = 0;
  lastPollAtMs = Date.now();

  if (lastVersions === null) {
    lastVersions = {
      inquiry: state.inquiry.version,
      so: state.so.version,
      po: state.po.version,
    };
    if (reschedule && isRunning && isTabVisible) {
      scheduleNext();
    }
    return { changed: [], state };
  }

  const changed = ENTITY_KEYS.filter((key) => state[key].version !== lastVersions[key]);
  lastVersions = {
    inquiry: state.inquiry.version,
    so: state.so.version,
    po: state.po.version,
  };

  if (changed.length > 0 && emitIfChanged) {
    realtimeEvents.emit("entitiesChanged", {
      changed,
      state,
      timestamp: new Date().toISOString(),
    });
  }

  if (reschedule && isRunning && isTabVisible) {
    scheduleNext();
  }

  return { changed, state };
}

function scheduleNext(overrideDelayMs) {
  clearScheduledPoll();
  if (!isRunning || !isTabVisible || !shouldPollPeriodically()) {
    return;
  }

  const baseDelay = Math.min(pollIntervalMs * Math.pow(2, consecutiveErrors), BACKOFF_MAX_MS);
  const delay = typeof overrideDelayMs === "number" && overrideDelayMs >= 0 ? overrideDelayMs : baseDelay;

  timerId = setTimeout(() => {
    timerId = null;
    if (!isRunning || !isTabVisible) {
      return;
    }

    const deferMs = getDeferralMs(Date.now());
    if (deferMs > 0) {
      scheduleNext(deferMs);
      return;
    }

    try {
      pollNow({ reschedule: false });
    } catch {
      consecutiveErrors = Math.min(consecutiveErrors + 1, 4);
    } finally {
      scheduleNext();
    }
  }, delay);
}

function setVisibility(visible) {
  isTabVisible = Boolean(visible);
  if (!isTabVisible) {
    clearScheduledPoll();
    return;
  }

  if (isRunning) {
    try {
      pollNow({ reschedule: false });
    } catch {
      consecutiveErrors = Math.min(consecutiveErrors + 1, 4);
    }
    scheduleNext();
  }
}

function start(options = {}) {
  if (typeof options.pollIntervalMs === "number" && options.pollIntervalMs > 0) {
    pollIntervalMs = options.pollIntervalMs;
  }
  if (isRunning) {
    return;
  }
  isRunning = true;
  lastPollAtMs = Date.now();
  try {
    pollNow({ emitIfChanged: false, reschedule: false });
  } catch {
    consecutiveErrors = Math.min(consecutiveErrors + 1, 4);
  }
  scheduleNext();
}

function stop() {
  clearScheduledPoll();
  isRunning = false;
  lastVersions = null;
  consecutiveErrors = 0;
}

function resetState() {
  stop();
  isTabVisible = true;
  pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
  activeIpcCount = 0;
  lastActivityAtMs = 0;
  lastPollAtMs = 0;
}

module.exports = {
  DEFAULT_POLL_INTERVAL_MS,
  ACTIVITY_DEFER_MS,
  MAX_DEFER_MS,
  getSyncState,
  pollNow,
  beginActivity,
  endActivity,
  setVisibility,
  start,
  stop,
  resetState,
};
