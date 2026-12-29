import { Icons } from "../../../shared/ui/icons/icon"
import type { HrEmployeeRecord } from "../models/hr"
import {
  getEmployeeAvatarSwatchClass,
  getEmployeeHeroAccentClass,
  getEmployeeInitials,
  getEmployeeStatusBadgeClass,
} from "../utils/hrDisplay"

type EmployeeProfileHeroProps = {
  employee: HrEmployeeRecord
  onBack: () => void
}

export function EmployeeProfileHero({ employee, onBack }: EmployeeProfileHeroProps) {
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

      <div className="header-actions">
        <button type="button" className="secondary-action" onClick={onBack}>
          <Icons.User size={16} />
          <span>Back to People &amp; HR</span>
        </button>
      </div>
    </section>
  )
}
