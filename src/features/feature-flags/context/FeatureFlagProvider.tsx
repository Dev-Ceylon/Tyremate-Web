"use client"
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import type { FeatureDefinition, FeatureFlagsState } from "../models/featureFlags"
import { FEATURE_FLAGS_UPDATED_EVENT, featureFlagClient } from "../services/featureFlagClient"

interface FeatureFlagContextValue {
  definitions: FeatureDefinition[]
  flags: Record<string, boolean>
  loading: boolean
  isEnabled: (key: string) => boolean
  getDisabledFeatureForPath: (pathname: string) => FeatureDefinition | null
  refresh: () => Promise<void>
}

const FeatureFlagContext = createContext<FeatureFlagContextValue>({
  definitions: [],
  flags: {},
  loading: false,
  isEnabled: () => true,
  getDisabledFeatureForPath: () => null,
  refresh: async () => {},
})

export function FeatureFlagProvider({ children }: { children: ReactNode }) {
  const { user } = useAuthContext()
  const [state, setState] = useState<FeatureFlagsState>({
    definitions: [],
    flags: {},
    updatedAt: null,
  })
  const [loading, setLoading] = useState<boolean>(false)

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const next = await featureFlagClient.getAll()
      setState(next)
    } catch {
      // Keep defaults (all enabled) on transient failure
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setState({ definitions: [], flags: {}, updatedAt: null })
      return
    }
    void refresh()
  }, [user, refresh])

  useEffect(() => {
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<FeatureFlagsState>).detail
      if (detail && detail.flags) {
        setState(detail)
      } else {
        void refresh()
      }
    }
    window.addEventListener(FEATURE_FLAGS_UPDATED_EVENT, onUpdated)
    return () => window.removeEventListener(FEATURE_FLAGS_UPDATED_EVENT, onUpdated)
  }, [refresh])

  const isEnabled = useCallback(
    (key: string) => {
      if (!key) return true
      return state.flags[key] !== false
    },
    [state.flags],
  )

  const getDisabledFeatureForPath = useCallback(
    (pathname: string): FeatureDefinition | null => {
      const clean = (pathname || "/").replace(/\/+$/, "") || "/"
      for (const def of state.definitions) {
        if (state.flags[def.key] !== false) continue
        for (const prefix of def.routes) {
          if (clean === prefix || clean.startsWith(`${prefix}/`)) {
            return def
          }
        }
      }
      return null
    },
    [state.definitions, state.flags],
  )

  const value = useMemo(
    () => ({
      definitions: state.definitions,
      flags: state.flags,
      loading,
      isEnabled,
      getDisabledFeatureForPath,
      refresh,
    }),
    [state.definitions, state.flags, loading, isEnabled, getDisabledFeatureForPath, refresh],
  )

  return <FeatureFlagContext.Provider value={value}>{children}</FeatureFlagContext.Provider>
}

export function useFeatureFlags(): FeatureFlagContextValue {
  return useContext(FeatureFlagContext)
}
