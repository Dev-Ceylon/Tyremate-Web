import type { UserProfileRecord } from "../models/userProfile"
import { getAvatarColorClass } from "../hooks/useUserProfile"

function getInitials(name: string): string {
  const parts = String(name || "U").trim().split(/\s+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase()
}

export function ProfileHeroCard({ profile }: { profile: UserProfileRecord }) {
  const displayTitle = profile.DisplayName || profile.Username
  const initials = getInitials(displayTitle)
  const colorClass = getAvatarColorClass(profile.AvatarColor)

  return (
    <section className={`panel panel-strong tm-profile-hero tm-profile-hero--${colorClass.replace("tm-avatar-swatch--", "")}`}>
      <div className="tm-profile-hero-main">
        <div className={`tm-profile-avatar ${colorClass}`} aria-hidden="true">
          {initials}
        </div>
        <div className="tm-profile-identity">
          <div className="tm-profile-name-row">
            <h1>{displayTitle}</h1>
            <span className={`status-badge ${profile.IsActive ? "status-completed" : "status-cancelled"}`}>
              {profile.IsActive ? "Active" : "Inactive"}
            </span>
          </div>
          <p className="tm-profile-subtitle">
            @{profile.Username}
            {profile.JobTitle ? ` · ${profile.JobTitle}` : ""}
            {profile.Department ? ` (${profile.Department})` : ""}
          </p>
          <div className="tm-profile-role-pills">
            {profile.Roles.map((r) => (
              <span key={r.roleId} className="catalog-cap-pill">
                {r.roleName}
              </span>
            ))}
            {profile.EmployeeCode ? <span className="opex-kpi-tag">ID: {profile.EmployeeCode}</span> : null}
            {profile.BranchName ? <span className="opex-kpi-tag">{profile.BranchName}</span> : null}
            {profile.Email ? <span className="opex-kpi-tag">{profile.Email}</span> : null}
            {profile.Phone ? <span className="opex-kpi-tag">{profile.Phone}</span> : null}
          </div>
        </div>
      </div>

      <div className="tm-profile-hero-meta">
        <div className="tm-profile-meta-pill">
          <span className="section-label">Member Since</span>
          <p>{profile.CreatedAt ? String(profile.CreatedAt).slice(0, 10) : "-"}</p>
        </div>
        <div className="tm-profile-meta-pill">
          <span className="section-label">Last Updated</span>
          <p>{profile.ProfileUpdatedAt ? String(profile.ProfileUpdatedAt).slice(0, 10) : "Not yet"}</p>
        </div>
      </div>
    </section>
  )
}
