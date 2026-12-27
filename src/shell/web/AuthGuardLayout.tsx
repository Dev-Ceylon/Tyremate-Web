"use client"
import type { ReactNode } from "react"
import { Navigate, OutletProvider, useLocation } from "@/lib/router"
import { useAuthContext } from "../../features/auth/hooks/AuthProvider"
import { ReminderProvider } from "../../features/reminder/context/ReminderProvider"
import { FeatureFlagProvider, useFeatureFlags } from "../../features/feature-flags/context/FeatureFlagProvider"
import { FeatureDisabledNotice } from "../../features/feature-flags/components/FeatureDisabledNotice"
import { useAppInitializer } from "../../shared/state/useAppInitializer"
import AppLayout from "../layouts/AppLayout"
import { DevTempLockGate } from "../../features/dev-temp-lock/components/DevTempLockGate"

function UnlockedAppInitializer() {
  useAppInitializer()
  return null
}

function FeatureRouteOutlet({ children }: { children: ReactNode }) {
  const location = useLocation()
  const { getDisabledFeatureForPath } = useFeatureFlags()
  const disabledFeature = getDisabledFeatureForPath(location.pathname)
  const outlet = disabledFeature ? <FeatureDisabledNotice feature={disabledFeature} /> : children

  return (
    <OutletProvider outlet={outlet} base="/">
      <AppLayout />
    </OutletProvider>
  )
}

/** AuthGuard + AppLayout from the desktop routes, with the Next page as the outlet. */
export default function AuthGuardLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuthContext()

  if (loading) {
    return (
      <div className="tm-boot" role="status">
        <div className="tm-boot-spinner" aria-hidden="true" />
        <p>Loading…</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <DevTempLockGate>
      <FeatureFlagProvider>
        <ReminderProvider>
          <UnlockedAppInitializer />
          <FeatureRouteOutlet>{children}</FeatureRouteOutlet>
        </ReminderProvider>
      </FeatureFlagProvider>
    </DevTempLockGate>
  )
}
