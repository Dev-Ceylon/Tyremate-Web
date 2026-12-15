"use client"
import React, { type ReactNode } from "react"
import { BarChart3, ShieldAlert } from "lucide-react"
import { Link } from "@/lib/router"
import { useAuthContext } from "@/features/auth/hooks/AuthProvider"
import { useAuthorization } from "@/shared/hooks/auth/useAuthorization"
import { isAdminOrSuperAdminUser, isSalesRepUser } from "../utils/performanceFormatters"

interface SalesRepSelfGuardProps {
  children: ReactNode
}

export function SalesRepSelfGuard({ children }: SalesRepSelfGuardProps) {
  const { user, loading } = useAuthContext()
  const { hasPermission } = useAuthorization()

  if (loading) {
    return (
      <main className="app-shell tm-admin">
        <div className="panel srp-guard-panel" role="status">
          <p>Checking access permissions…</p>
        </div>
      </main>
    )
  }

  if (isAdminOrSuperAdminUser(user)) {
    return (
      <main className="app-shell tm-admin">
        <section className="panel srp-guard-panel" role="status">
          <div className="srp-guard-icon srp-guard-icon--info" aria-hidden="true">
            <BarChart3 size={28} />
          </div>
          <h1>Team Performance Dashboard</h1>
          <p className="srp-guard-message">
            Administrators view all representatives on the team Sales Rep Performance dashboard rather than a personal rep scorecard.
          </p>
          <div className="srp-guard-actions">
            <Link to="/sales-rep-performance" className="primary-button">
              Open Team Performance Dashboard
            </Link>
          </div>
        </section>
      </main>
    )
  }

  if (!isSalesRepUser(user) || !hasPermission("targets.view_own")) {
    return (
      <main className="app-shell tm-admin">
        <section className="panel srp-guard-panel" role="alert">
          <div className="srp-guard-icon" aria-hidden="true">
            <ShieldAlert size={28} />
          </div>
          <h1>Sales Rep Access Only</h1>
          <p className="srp-guard-message">
            My Performance is available only to Sales Representative accounts.
          </p>
          <div className="srp-guard-actions">
            <Link to="/" className="primary-button">
              Return to Dashboard
            </Link>
          </div>
        </section>
      </main>
    )
  }

  return <>{children}</>
}
