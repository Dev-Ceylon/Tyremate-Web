import type { FeatureFlagsState } from "../models/featureFlags"

export const FEATURE_FLAGS_UPDATED_EVENT = "tyremate:feature-flags-updated"

export const featureFlagClient = {
  getAll(): Promise<FeatureFlagsState> {
    return window.api.featureFlags.getAll()
  },
  setFlag(key: string, enabled: boolean): Promise<FeatureFlagsState> {
    return window.api.featureFlags.setFlag(key, enabled)
  },
  setFlags(updates: Record<string, boolean>): Promise<FeatureFlagsState> {
    return window.api.featureFlags.setFlags(updates)
  },
}
