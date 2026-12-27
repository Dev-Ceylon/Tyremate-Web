"use client"
import { Link } from "@/lib/router"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import { isSuperAdmin } from "../../../shared/auth/permissions"
import type { FeatureDefinition } from "../models/featureFlags"

export function FeatureDisabledNotice({ feature }: { feature: FeatureDefinition }) {
  const { user } = useAuthContext()
  const superAdmin = isSuperAdmin(user)

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Feature Unavailable</p>
          <h1>{feature.label} is disabled</h1>
          <p className="hero-text">
            This module has been disabled by the Super Admin. Contact your Super Admin if you need access.
          </p>
        </div>
        <div className="header-actions">
          {superAdmin && (
            <Link className="primary-action" to="/admin?tab=features">
              Manage Features
            </Link>
          )}
          <Link className="secondary-action" to="/">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </main>
  )
}
