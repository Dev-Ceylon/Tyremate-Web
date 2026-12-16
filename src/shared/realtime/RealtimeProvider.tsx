import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { useAuthContext } from "../../features/auth/hooks/AuthProvider"
import type { RealtimeEntitiesChangedPayload, RealtimeEntityKey } from "./types"

type RealtimeListener = () => void

interface RealtimeContextValue {
  subscribe: (entities: RealtimeEntityKey[], listener: RealtimeListener) => () => void
  lastSyncedAt: string | null
}

const RealtimeContext = createContext<RealtimeContextValue>({
  subscribe: () => () => {},
  lastSyncedAt: null,
})

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthContext()
  const isAuthenticated = Boolean(user)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const listenersRef = useRef<Map<RealtimeEntityKey, Set<RealtimeListener>>>(
    new Map([
      ["inquiry", new Set()],
      ["so", new Set()],
      ["po", new Set()],
    ]),
  )

  const subscribe = useCallback((entities: RealtimeEntityKey[], listener: RealtimeListener) => {
    const map = listenersRef.current
    for (const entity of entities) {
      let set = map.get(entity)
      if (!set) {
        set = new Set()
        map.set(entity, set)
      }
      set.add(listener)
    }

    return () => {
      for (const entity of entities) {
        map.get(entity)?.delete(listener)
      }
    }
  }, [])

  useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined" || !window.api?.realtime) {
      return
    }

    const realtimeApi = window.api.realtime

    const unsubscribe = realtimeApi.onEntitiesChanged((payload: RealtimeEntitiesChangedPayload) => {
      if (!payload || !Array.isArray(payload.changed) || payload.changed.length === 0) {
        return
      }
      setLastSyncedAt(payload.timestamp ?? new Date().toISOString())

      const toNotify = new Set<RealtimeListener>()
      for (const entity of payload.changed) {
        const set = listenersRef.current.get(entity)
        if (set) {
          set.forEach((fn) => toNotify.add(fn))
        }
      }

      toNotify.forEach((fn) => {
        try {
          fn()
        } catch (error) {
          console.error("Realtime listener error", error)
        }
      })
    })

    const syncVisibility = (visible: boolean) => {
      realtimeApi.setVisibility(visible).catch(() => {})
    }

    syncVisibility(typeof document !== "undefined" ? !document.hidden : true)

    const onVisibilityChange = () => {
      syncVisibility(!document.hidden)
    }
    const onFocus = () => {
      syncVisibility(true)
    }

    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("focus", onFocus)

    return () => {
      unsubscribe?.()
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("focus", onFocus)
    }
  }, [isAuthenticated])

  const value = useMemo(
    () => ({
      subscribe,
      lastSyncedAt,
    }),
    [subscribe, lastSyncedAt],
  )

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
}

export function useRealtimeContext(): RealtimeContextValue {
  return useContext(RealtimeContext)
}
