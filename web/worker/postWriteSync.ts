export interface PostWriteSyncScheduler {
  /** Schedules a deferred (macrotask) post-write sync; rapid calls coalesce into one. */
  schedule: (emitIfChanged: boolean) => void
  /** Cancels any pending scheduled sync (e.g. when the worker is frozen/reset). */
  cancel: () => void
}

export function createPostWriteSyncScheduler(
  onSync: (emitIfChanged: boolean) => void,
  scheduleTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout> = setTimeout,
  clearTimer: (id: ReturnType<typeof setTimeout>) => void = clearTimeout,
): PostWriteSyncScheduler {
  let timerId: ReturnType<typeof setTimeout> | null = null
  let pendingEmit = false

  return {
    schedule(emitIfChanged: boolean) {
      // Never downgrade a pending emit=true to false when coalescing.
      if (emitIfChanged) pendingEmit = true
      if (timerId !== null) return

      timerId = scheduleTimer(() => {
        const shouldEmit = pendingEmit
        timerId = null
        pendingEmit = false
        onSync(shouldEmit)
      }, 0)
    },

    cancel() {
      if (timerId !== null) {
        clearTimer(timerId)
        timerId = null
      }
      pendingEmit = false
    },
  }
}
