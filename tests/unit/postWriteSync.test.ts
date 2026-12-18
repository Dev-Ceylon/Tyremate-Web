import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createPostWriteSyncScheduler } from "../../web/worker/postWriteSync"

describe("createPostWriteSyncScheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("defers execution to a macrotask and passes emitIfChanged=false for remote mode", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(false)
    expect(onSync).not.toHaveBeenCalled()

    vi.runAllTimers()
    expect(onSync).toHaveBeenCalledTimes(1)
    expect(onSync).toHaveBeenCalledWith(false)
  })

  it("passes emitIfChanged=true for local sql.js mode", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(true)
    vi.runAllTimers()

    expect(onSync).toHaveBeenCalledTimes(1)
    expect(onSync).toHaveBeenCalledWith(true)
  })

  it("coalesces rapid schedule calls in the same tick into a single sync", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(false)
    scheduler.schedule(false)
    scheduler.schedule(false)
    expect(onSync).not.toHaveBeenCalled()

    vi.runAllTimers()
    expect(onSync).toHaveBeenCalledTimes(1)
    expect(onSync).toHaveBeenCalledWith(false)
  })

  it("preserves emitIfChanged=true when coalesced with false", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(true)
    scheduler.schedule(false)
    vi.runAllTimers()

    expect(onSync).toHaveBeenCalledTimes(1)
    expect(onSync).toHaveBeenCalledWith(true)

    onSync.mockClear()
    scheduler.schedule(false)
    scheduler.schedule(true)
    vi.runAllTimers()

    expect(onSync).toHaveBeenCalledTimes(1)
    expect(onSync).toHaveBeenCalledWith(true)
  })

  it("cancels pending sync when cancel() is called", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(true)
    scheduler.cancel()
    vi.runAllTimers()

    expect(onSync).not.toHaveBeenCalled()
  })

  it("re-arms cleanly after execution without carrying over previous flags", () => {
    const onSync = vi.fn()
    const scheduler = createPostWriteSyncScheduler(onSync)

    scheduler.schedule(true)
    vi.runAllTimers()
    expect(onSync).toHaveBeenLastCalledWith(true)

    scheduler.schedule(false)
    vi.runAllTimers()
    expect(onSync).toHaveBeenCalledTimes(2)
    expect(onSync).toHaveBeenLastCalledWith(false)
  })
})
