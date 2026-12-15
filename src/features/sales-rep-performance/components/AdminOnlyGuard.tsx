"use client"
import React, { type ReactNode } from "react"
import { ShieldAlert } from "lucide-react"
import { Link } from "@/lib/router"
import { useAuthContext } from "@/features/auth/hooks/AuthProvider"
import { isAdminOrSuperAdminUser } from "../utils/performanceFormatters"

interface AdminOnlyGuardProps {
  children: ReactNode
}

export function AdminOnlyGuard({ children }: AdminOnlyGuardProps) {
  const { user, loading } = useAuthContext()

  if (loading) {
    return (
      <main className="app-shell tm-admin">
        <div className="panel srp-guard-panel" role="status">
          <p>Checking access permissions…</p>
        </div>
      </main>
    )
  }

  if (!isAdminOrSuperAdminUser(user)) {
    return (
      <main className="app-shell tm-admin">
        <section className="panel srp-guard-panel" role="alert">
          <div className="srp-guard-icon" aria-hidden="true">
            <ShieldAlert size={28} />
          </div>
          <h1>Admin Access Required</h1>
          <p className="srp-guard-message">
            Sales Representative Performance Analytics is restricted to Admin and Super Admin accounts.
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
