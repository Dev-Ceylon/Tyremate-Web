import { useCallback, useEffect, useMemo, useState } from "react"
import type { FeatureDefinition, FeatureFlagsState } from "../../feature-flags/models/featureFlags"
import { FEATURE_FLAGS_UPDATED_EVENT, featureFlagClient } from "../../feature-flags/services/featureFlagClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

export function useFeaturesCard() {
  const { showToast } = useToast()
  const [state, setState] = useState<FeatureFlagsState>({
    definitions: [],
    flags: {},
    updatedAt: null,
  })
  const [loading, setLoading] = useState<boolean>(true)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [search, setSearch] = useState<string>("")
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const next = await featureFlagClient.getAll()
      setState(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load feature flags")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const broadcastUpdate = useCallback((next: FeatureFlagsState) => {
    setState(next)
    window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_UPDATED_EVENT, { detail: next }))
  }, [])

  const handleToggle = useCallback(
    async (feature: FeatureDefinition) => {
      const currentlyEnabled = state.flags[feature.key] !== false
      const nextEnabled = !currentlyEnabled
      setBusyKey(feature.key)
      try {
        const next = await featureFlagClient.setFlag(feature.key, nextEnabled)
        broadcastUpdate(next)
        showToast({
          title: `${feature.label} ${nextEnabled ? "enabled" : "disabled"}`,
          variant: nextEnabled ? "success" : "info",
        })
      } catch (err) {
        showToast({
          title: err instanceof Error ? err.message : "Failed to update feature",
          variant: "error",
        })
      } finally {
        setBusyKey(null)
      }
    },
    [state.flags, broadcastUpdate, showToast],
  )

  const handleEnableAll = useCallback(async () => {
    setBusyKey("__all__")
    try {
      const updates: Record<string, boolean> = {}
      for (const def of state.definitions) {
        updates[def.key] = true
      }
      const next = await featureFlagClient.setFlags(updates)
      broadcastUpdate(next)
      showToast({ title: "All features enabled", variant: "success" })
    } catch (err) {
      showToast({
        title: err instanceof Error ? err.message : "Failed to enable all features",
        variant: "error",
      })
    } finally {
      setBusyKey(null)
    }
  }, [state.definitions, broadcastUpdate, showToast])

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = q
      ? state.definitions.filter(
          (d) =>
            d.label.toLowerCase().includes(q) ||
            d.description.toLowerCase().includes(q) ||
            d.group.toLowerCase().includes(q) ||
            d.key.toLowerCase().includes(q),
        )
      : state.definitions

    const map = new Map<string, FeatureDefinition[]>()
    for (const def of filtered) {
      const list = map.get(def.group) || []
      list.push(def)
      map.set(def.group, list)
    }
    return Array.from(map.entries())
  }, [state.definitions, search])

  const enabledCount = useMemo(
    () => state.definitions.filter((d) => state.flags[d.key] !== false).length,
    [state.definitions, state.flags],
  )

  const disabledCount = state.definitions.length - enabledCount

  return {
    definitions: state.definitions,
    flags: state.flags,
    grouped,
    enabledCount,
    disabledCount,
    loading,
    busyKey,
    search,
    setSearch,
    error,
    handleToggle,
    handleEnableAll,
  }
}
