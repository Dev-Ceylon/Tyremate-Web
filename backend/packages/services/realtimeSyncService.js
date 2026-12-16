const db = require("../database/connection");
const realtimeEvents = require("../events/realtimeEvents");
const realtimeSyncRepository = require("../repositories/realtimeSyncRepository");
const { sessionStore } = require("../../apps/electron/auth/sessionStore");

const DEFAULT_POLL_INTERVAL_MS = 4000;
const BACKOFF_MAX_MS = 30000;
const ENTITY_KEYS = ["inquiry", "so", "po"];

let timerId = null;
let isRunning = false;
let isTabVisible = true;
let pollIntervalMs = DEFAULT_POLL_INTERVAL_MS;
let lastVersions = null;
let consecutiveErrors = 0;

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

function pollNow({ emitIfChanged = true } = {}) {
  if (!sessionStore.getUser()) {
    return null;
  }

  const state = realtimeSyncRepository.getSyncState();
  consecutiveErrors = 0;

  if (lastVersions === null) {
    lastVersions = {
      inquiry: state.inquiry.version,
      so: state.so.version,
      po: state.po.version,
    };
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

  return { changed, state };
}

function scheduleNext() {
  clearScheduledPoll();
  if (!isRunning || !isTabVisible || !shouldPollPeriodically()) {
    return;
  }

  const delay = Math.min(pollIntervalMs * Math.pow(2, consecutiveErrors), BACKOFF_MAX_MS);
  timerId = setTimeout(() => {
    timerId = null;
    if (!isRunning || !isTabVisible) {
      return;
    }
    try {
      pollNow();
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
      pollNow();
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
  try {
    pollNow({ emitIfChanged: false });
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
}

module.exports = {
  getSyncState,
  pollNow,
  setVisibility,
  start,
  stop,
  resetState,
};
