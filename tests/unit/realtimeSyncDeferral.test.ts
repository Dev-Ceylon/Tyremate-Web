import { createRequire } from "node:module"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)
const root = path.resolve(__dirname, "../..")

const runtime = require(path.join(root, "backend/platform/runtime"))
runtime.setDatabase({
  name: "libsql",
  pragma: () => {},
  exec: () => {},
  transaction: (fn: (...args: unknown[]) => unknown) => fn,
  prepare: () => ({ all: () => [], get: () => undefined, run: () => ({}) }),
})

const { sessionStore } = require(path.join(root, "backend/apps/electron/auth/sessionStore"))
const realtimeSyncRepository = require(path.join(root, "backend/packages/repositories/realtimeSyncRepository"))
const realtimeSyncService = require(path.join(root, "backend/packages/services/realtimeSyncService"))

function makeState(version = 1) {
  return {
    inquiry: { version, lastEntityId: null, lastAction: null, updatedAt: null },
    so: { version, lastEntityId: null, lastAction: null, updatedAt: null },
    po: { version, lastEntityId: null, lastAction: null, updatedAt: null },
  }
}

describe("realtimeSyncService IPC deferral", () => {
  let getSyncStateSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-18T10:00:00.000Z"))
    realtimeSyncService.resetState()
    sessionStore.setUser({ id: 1, username: "admin" })
    getSyncStateSpy = vi.spyOn(realtimeSyncRepository, "getSyncState").mockImplementation(() => makeState(1))
  })

  afterEach(() => {
    realtimeSyncService.resetState()
    getSyncStateSpy.mockRestore()
    sessionStore.clearUser()
    vi.useRealTimers()
  })

  it("pauses due poll while an IPC call is active and runs after cooldown", () => {
    realtimeSyncService.start({ pollIntervalMs: 4000 })
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    realtimeSyncService.beginActivity()
    vi.advanceTimersByTime(4000)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(realtimeSyncService.ACTIVITY_DEFER_MS)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    realtimeSyncService.endActivity()
    vi.advanceTimersByTime(realtimeSyncService.ACTIVITY_DEFER_MS - 1)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(2)
  })

  it("defers due poll by remaining cooldown after recent IPC completion", () => {
    realtimeSyncService.start({ pollIntervalMs: 4000 })
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(3500)
    realtimeSyncService.beginActivity()
    realtimeSyncService.endActivity()

    vi.advanceTimersByTime(500)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(999)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(2)
  })

  it("enforces MAX_DEFER_MS starvation guard when clicks happen continuously", () => {
    realtimeSyncService.start({ pollIntervalMs: 4000 })
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    // Simulate a click every 1000ms for 15s (never leaving a 1500ms quiet gap)
    for (let elapsed = 1000; elapsed <= 14000; elapsed += 1000) {
      vi.advanceTimersByTime(1000)
      realtimeSyncService.beginActivity()
      realtimeSyncService.endActivity()
      expect(getSyncStateSpy).toHaveBeenCalledTimes(1)
    }

    // Next deferred timer fires at t = 15500ms (>= MAX_DEFER_MS), so starvation guard allows it
    vi.advanceTimersByTime(1500)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(2)
  })

  it("resets the 4s timer after an external pollNow() call", () => {
    realtimeSyncService.start({ pollIntervalMs: 4000 })
    expect(getSyncStateSpy).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(3900)
    realtimeSyncService.pollNow({ emitIfChanged: false })
    expect(getSyncStateSpy).toHaveBeenCalledTimes(2)

    // Old 4000ms mark (100ms later) and +600ms must NOT trigger a redundant poll
    vi.advanceTimersByTime(600)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(2)

    // Full 4000ms after external pollNow() -> polls once
    vi.advanceTimersByTime(3400)
    expect(getSyncStateSpy).toHaveBeenCalledTimes(3)
  })
})
