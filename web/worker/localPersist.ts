export interface CoalescedPersister {
  /** Requests a persistence run, coalescing overlapping calls into at most one follow-up run. */
  persist: () => Promise<void>
  /** Waits for any in-flight or pending persistence run to settle. */
  waitForIdle: () => Promise<void>
}

/**
 * Coalesces overlapping full-database IndexedDB snapshot writes so burst writes
 * trigger at most one follow-up export/put instead of N sequential snapshots.
 */
export function createCoalescedPersister(
  runPersist: () => Promise<void>,
  onError?: (error: unknown) => void,
): CoalescedPersister {
  let activeLoop: Promise<void> | null = null
  let pending = false
  let nextCycle: Promise<void> | null = null
  let resolveNextCycle: (() => void) | null = null

  const ensureLoop = (): Promise<void> => {
    if (activeLoop) return activeLoop
    activeLoop = (async () => {
      while (pending) {
        pending = false
        const resolveThisCycle = resolveNextCycle
        nextCycle = null
        resolveNextCycle = null
        try {
          await runPersist()
        } catch (error) {
          onError?.(error)
        } finally {
          resolveThisCycle?.()
        }
      }
      activeLoop = null
    })()
    return activeLoop
  }

  return {
    persist(): Promise<void> {
      pending = true
      if (!activeLoop) {
        return ensureLoop()
      }
      if (!nextCycle) {
        nextCycle = new Promise<void>((resolve) => {
          resolveNextCycle = resolve
        })
      }
      return nextCycle
    },

    async waitForIdle(): Promise<void> {
      while (activeLoop) {
        await activeLoop
      }
    },
  }
}
