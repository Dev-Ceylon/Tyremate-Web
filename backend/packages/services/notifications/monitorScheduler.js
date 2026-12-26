const { sessionStore } = require("../../../apps/electron/auth/sessionStore")

const AUTH_RETRY_INTERVAL_MS = 15000
const DEFAULT_RESUME_DELAY_MS = 2000
const DEFAULT_ACTIVITY_DEFER_MS = 1500

let globalVisible = true
const visibilityListeners = new Set()

function setVisibility(visible) {
  const next = Boolean(visible)
  if (next === globalVisible) return
  globalVisible = next
  for (const listener of visibilityListeners) {
    try {
      listener(globalVisible)
    } catch {
      // ignore listener errors
    }
  }
}

function isVisible() {
  return globalVisible
}

function resetVisibility() {
  globalVisible = true
}

/**
 * Creates a non-overlapping setTimeout-based monitor scheduler with optional
 * initial startup delay, authentication gating, and tab-visibility pausing.
 */
function createMonitorScheduler(onTick) {
  let timerId = null
  let running = false
  let intervalMs = 60000
  let initialDelayMs = 0
  let requireAuth = false
  let pauseWhenHidden = false
  let shouldDefer = null
  let deferMs = DEFAULT_ACTIVITY_DEFER_MS
  let lastRunAtMs = null

  const clearTimer = () => {
    if (timerId !== null) {
      clearTimeout(timerId)
      timerId = null
    }
  }

  const scheduleIn = (delayMs) => {
    clearTimer()
    if (!running) return
    if (pauseWhenHidden && !globalVisible) return
    const safeDelay = Math.max(0, Math.floor(delayMs))
    timerId = setTimeout(executeTick, safeDelay)
  }

  const executeTick = () => {
    timerId = null
    if (!running) return
    if (pauseWhenHidden && !globalVisible) return

    if (requireAuth && !sessionStore.getUser()) {
      // Pure in-memory check (0 DB queries) until the user logs in.
      scheduleIn(Math.min(intervalMs, AUTH_RETRY_INTERVAL_MS))
      return
    }

    if (typeof shouldDefer === "function" && shouldDefer()) {
      scheduleIn(deferMs)
      return
    }

    try {
      onTick()
    } finally {
      lastRunAtMs = Date.now()
      scheduleIn(intervalMs)
    }
  }

  const onVisibilityChange = (visible) => {
    if (!running || !pauseWhenHidden) return
    if (!visible) {
      clearTimer()
      return
    }
    // Tab became visible: avoid slamming the DB on rapid tab switches.
    if (lastRunAtMs === null) {
      scheduleIn(initialDelayMs > 0 ? initialDelayMs : DEFAULT_RESUME_DELAY_MS)
      return
    }
    const elapsed = Date.now() - lastRunAtMs
    const remaining = intervalMs - elapsed
    scheduleIn(remaining <= 0 ? DEFAULT_RESUME_DELAY_MS : remaining)
  }

  function start(options = {}) {
    if (running) return false
    intervalMs = Math.max(1, Math.floor(Number(options.intervalMs) || intervalMs))
    initialDelayMs = Math.max(0, Math.floor(Number(options.initialDelayMs) || 0))
    requireAuth = Boolean(options.requireAuth)
    pauseWhenHidden = Boolean(options.pauseWhenHidden)
    shouldDefer = typeof options.shouldDefer === "function" ? options.shouldDefer : null
    deferMs = Math.max(1, Math.floor(Number(options.deferMs) || DEFAULT_ACTIVITY_DEFER_MS))
    lastRunAtMs = null
    running = true
    visibilityListeners.add(onVisibilityChange)

    if (pauseWhenHidden && !globalVisible) {
      return true
    }

    if (initialDelayMs > 0) {
      scheduleIn(initialDelayMs)
    } else if (requireAuth && !sessionStore.getUser()) {
      scheduleIn(Math.min(intervalMs, AUTH_RETRY_INTERVAL_MS))
    } else {
      executeTick()
    }
    return true
  }

  function stop() {
    if (!running) return
    running = false
    clearTimer()
    visibilityListeners.delete(onVisibilityChange)
    lastRunAtMs = null
  }

  function setIntervalMs(nextMs) {
    intervalMs = Math.max(1, Math.floor(Number(nextMs) || intervalMs))
    if (running && (!pauseWhenHidden || globalVisible)) {
      scheduleIn(intervalMs)
    }
    return intervalMs
  }

  function getIntervalMs() {
    return intervalMs
  }

  function isRunning() {
    return running
  }

  return { start, stop, setIntervalMs, getIntervalMs, isRunning }
}

module.exports = {
  AUTH_RETRY_INTERVAL_MS,
  DEFAULT_RESUME_DELAY_MS,
  createMonitorScheduler,
  setVisibility,
  isVisible,
  resetVisibility,
}
