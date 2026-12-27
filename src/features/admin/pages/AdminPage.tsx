"use client"
import { useState } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import { Navigate, useSearchParams } from "@/lib/router"
import { DatabaseMaintenanceCard } from "../components/DatabaseMaintenanceCard"
import { SchemaStatusCard } from "../components/SchemaStatusCard"
import { CloudinarySettingsCard } from "../components/CloudinarySettingsCard"
import { UsersCard } from "../components/UsersCard"
import { SystemLockCard } from "../components/SystemLockCard"
import { BusinessConfigCard } from "../components/BusinessConfigCard"
import { FeaturesCard } from "../components/FeaturesCard"
import { isSuperAdmin as checkIsSuperAdmin } from "../../../shared/auth/permissions"

type TabDefinition =
  | { id: "business" | "users"; label: string; permission: string }
  | { id: "database" | "storage" | "system-lock" | "features"; label: string; superAdminOnly: true }

const TABS: readonly TabDefinition[] = [
  { id: "database", label: "Database", superAdminOnly: true },
  { id: "storage", label: "File storage", superAdminOnly: true },
  { id: "users", label: "Users", permission: "user.manage" },
  { id: "system-lock", label: "System lock", superAdminOnly: true },
  { id: "features", label: "Features", superAdminOnly: true },
  { id: "business", label: "Business profile", permission: "settings.manage" },
] as const

type TabId = (typeof TABS)[number]["id"]

/** Web edition admin panel: database, Cloudinary and user administration. */
export default function AdminPage() {
  const { hasPermission } = useAuthorization()
  const { user } = useAuthContext()
  const isSuperAdmin = checkIsSuperAdmin(user)
  const [searchParams, setSearchParams] = useSearchParams()
  const visible = TABS.filter((t) => {
    if ("superAdminOnly" in t && t.superAdminOnly) {
      return isSuperAdmin
    }
    return "permission" in t ? hasPermission(t.permission) : false
  })
  const requested = searchParams.get("tab") as TabId | null
  const [active, setActive] = useState<TabId | undefined>(
    visible.find((t) => t.id === requested)?.id ?? visible[0]?.id,
  )

  if (visible.length === 0) return <Navigate to="/" replace />

  const activeTab = visible.find((t) => t.id === active)?.id ?? visible[0]?.id

  const select = (id: TabId) => {
    setActive(id)
    setSearchParams({ tab: id }, { replace: true })
  }

  return (
    <main className="app-shell tm-admin">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Admin panel</h1>
          <p className="hero-text">
            {isSuperAdmin
              ? "Configure business identity, database, file storage, security lock, and user access for this TyreMate installation."
              : hasPermission("settings.manage")
                ? "Configure business identity and manage user access for this TyreMate installation."
                : "Manage user access and staff accounts for this TyreMate installation."}
          </p>
        </div>
      </section>

      {visible.length > 1 ? (
        <div className="tm-tabs" role="tablist" aria-label="Admin sections">
          {visible.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`admin-panel-${tab.id}`}
              className="tm-tab"
              onClick={() => select(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      ) : null}

      <div role="tabpanel" id={`admin-panel-${activeTab}`} aria-labelledby={`admin-tab-${activeTab}`} className="tm-admin">
        {activeTab === "business" && hasPermission("settings.manage") ? <BusinessConfigCard /> : null}
        {activeTab === "database" && isSuperAdmin ? (
          <>
            <SchemaStatusCard />
            <DatabaseMaintenanceCard />
          </>
        ) : null}
        {activeTab === "storage" && isSuperAdmin ? <CloudinarySettingsCard /> : null}
        {activeTab === "users" ? <UsersCard /> : null}
        {activeTab === "system-lock" && isSuperAdmin ? <SystemLockCard /> : null}
        {activeTab === "features" && isSuperAdmin ? <FeaturesCard /> : null}
      </div>
    </main>
  )
}
