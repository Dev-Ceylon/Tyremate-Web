import { useEffect, useRef } from "react"
import { useRealtimeContext } from "./RealtimeProvider"
import type { RealtimeEntityKey } from "./types"

export interface UseRealtimeRefreshOptions {
  enabled?: boolean
  debounceMs?: number
}

export function useRealtimeRefresh(
  entities: RealtimeEntityKey[],
  onRefresh: () => void | Promise<void>,
  options: UseRealtimeRefreshOptions = {},
): void {
  const { enabled = true, debounceMs = 250 } = options
  const { subscribe } = useRealtimeContext()
  const onRefreshRef = useRef(onRefresh)
  const inFlightRef = useRef(false)
  const pendingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    onRefreshRef.current = onRefresh
  }, [onRefresh])

  const entitiesKey = entities.join(",")

  useEffect(() => {
    if (!enabled || !entitiesKey) {
      return
    }

    const entityList = entitiesKey.split(",") as RealtimeEntityKey[]

    const runRefresh = async () => {
      if (inFlightRef.current) {
        pendingRef.current = true
        return
      }
      inFlightRef.current = true
      try {
        await Promise.resolve(onRefreshRef.current())
      } catch {
        // Background refreshes keep existing UI state on transient failures.
      } finally {
        inFlightRef.current = false
        if (pendingRef.current) {
          pendingRef.current = false
          void runRefresh()
        }
      }
    }

    const scheduleRefresh = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        void runRefresh()
      }, debounceMs)
    }

    const unsubscribe = subscribe(entityList, scheduleRefresh)

    return () => {
      unsubscribe()
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [enabled, entitiesKey, debounceMs, subscribe])
}
