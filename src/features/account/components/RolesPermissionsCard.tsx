import { useState } from "react"
import type { UserRole } from "../../auth/models/user"

type RolesPermissionsCardProps = {
  roles: UserRole[]
  permissions: string[]
}

const PREVIEW_LIMIT = 10

export function RolesPermissionsCard({ roles, permissions }: RolesPermissionsCardProps) {
  const [expanded, setExpanded] = useState(false)
  const isGod = permissions.includes("god")
  const hasMore = !isGod && permissions.length > PREVIEW_LIMIT
  const visiblePermissions = expanded ? permissions : permissions.slice(0, PREVIEW_LIMIT)

  return (
    <section className="panel panel-strong tm-profile-card">
      <div className="tm-profile-card-header">
        <h2>Roles &amp; Access</h2>
        <span className="opex-kpi-tag">{isGod ? "Full Access" : `${permissions.length} permissions`}</span>
      </div>

      <div className="tm-profile-roles-list">
        {roles.map((role) => (
          <div key={role.roleId} className="tm-profile-role-box">
            <strong>{role.roleName}</strong>
            {role.description ? <p className="secondary-text">{role.description}</p> : null}
          </div>
        ))}
      </div>

      {!isGod && permissions.length > 0 && (
        <div className="tm-profile-perms-wrap">
          <div className="tm-profile-perms-head">
            <span className="section-label">Granted Permissions</span>
            {hasMore && (
              <button
                type="button"
                className="table-link-button"
                onClick={() => setExpanded((prev) => !prev)}
              >
                {expanded ? "Show less" : `Show all (${permissions.length})`}
              </button>
            )}
          </div>
          <div className="tm-profile-perms-list">
            {visiblePermissions.map((perm) => (
              <span key={perm} className="tm-profile-perm-chip">
                {perm}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
