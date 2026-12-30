import { Icons } from "../../../shared/ui/icons/icon"
import type { HrEmployeeRecord } from "../models/hr"
import {
  formatTenureLabel,
  getEmployeeAvatarSwatchClass,
  getEmployeeHeroAccentClass,
  getEmployeeInitials,
  getEmployeeStatusBadgeClass,
} from "../utils/hrDisplay"

type EmployeeProfileHeroProps = {
  employee: HrEmployeeRecord
  canManage: boolean
  canManageDocs: boolean
  onBack: () => void
  onOpenUpload: () => void
  onOpenEvent: () => void
}

export function EmployeeProfileHero({
  employee,
  canManage,
  canManageDocs,
  onBack,
  onOpenUpload,
  onOpenEvent,
}: EmployeeProfileHeroProps) {
  const initials = getEmployeeInitials(employee.FullName)
  const heroAccent = getEmployeeHeroAccentClass(employee.Status)
  const avatarSwatch = getEmployeeAvatarSwatchClass(employee.Status)
  const subtitle =
    [employee.Designation, employee.DepartmentName, employee.BranchName].filter(Boolean).join(" • ") ||
    "Staff Profile"

  return (
    <section className={`panel panel-strong tm-profile-hero ${heroAccent}`}>
      <div className="tm-profile-hero-main">
        <div className={`tm-profile-avatar ${avatarSwatch}`} aria-hidden="true">
          {initials}
        </div>
        <div className="tm-profile-identity">
          <div className="tm-profile-name-row">
            <h1>{employee.FullName}</h1>
            <span className="opex-kpi-tag">{employee.EmployeeCode}</span>
            <span className={getEmployeeStatusBadgeClass(employee.Status)}>
              {employee.Status.replace(/_/g, " ")}
            </span>
          </div>
          <p className="tm-profile-subtitle">{subtitle}</p>
          <div className="tm-profile-role-pills">
            <span className="tm-profile-perm-chip">
              {employee.EmploymentType.replace(/_/g, " ")}
            </span>
            {employee.LinkedUsername ? (
              <span className="tm-profile-perm-chip">ERP: @{employee.LinkedUsername}</span>
            ) : (
              <span className="tm-profile-perm-chip">No ERP Login</span>
            )}
          </div>
        </div>
      </div>

      <div className="tm-profile-hero-meta">
        <div className="tm-profile-meta-pill">
          <span className="section-label">Tenure</span>
          <p>{formatTenureLabel(employee.JoinDate)}</p>
        </div>
        <div className="tm-profile-meta-pill">
          <span className="section-label">Probation End</span>
          <p>{employee.ProbationEndDate || "Confirmed"}</p>
        </div>
      </div>

      <div className="header-actions">
        {canManageDocs && (
          <button type="button" className="secondary-action" onClick={onOpenUpload}>
            <Icons.FileText size={16} />
            <span>Upload Document</span>
          </button>
        )}
        {canManage && (
          <button type="button" className="secondary-action" onClick={onOpenEvent}>
            <Icons.Plus size={16} />
            <span>Add HR Event</span>
          </button>
        )}
        <button type="button" className="primary-action" onClick={onBack}>
          <Icons.User size={16} />
          <span>Back to People &amp; HR</span>
        </button>
      </div>
    </section>
  )
}
