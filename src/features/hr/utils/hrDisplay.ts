import type { HrAttendanceStatus, HrEmployeeStatus } from "../models/hr"

export function getEmployeeInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "EM"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function getEmployeeStatusBadgeClass(status: HrEmployeeStatus): string {
  switch (status) {
    case "ACTIVE":
      return "status-badge status-badge--ok"
    case "ON_LEAVE":
      return "status-badge status-badge--info"
    case "SUSPENDED":
      return "status-badge status-badge--warn"
    default:
      return "status-badge status-badge--danger"
  }
}

export function getEmployeeHeroAccentClass(status: HrEmployeeStatus): string {
  switch (status) {
    case "ACTIVE":
      return "tm-profile-hero--teal"
    case "ON_LEAVE":
      return ""
    case "SUSPENDED":
      return "tm-profile-hero--amber"
    default:
      return "tm-profile-hero--rose"
  }
}

export function getEmployeeAvatarSwatchClass(status: HrEmployeeStatus): string {
  switch (status) {
    case "ACTIVE":
      return "tm-avatar-swatch--teal"
    case "ON_LEAVE":
      return "tm-avatar-swatch--blue"
    case "SUSPENDED":
      return "tm-avatar-swatch--amber"
    default:
      return "tm-avatar-swatch--rose"
  }
}

export function getAttendanceBadgeClass(status: HrAttendanceStatus): string {
  switch (status) {
    case "PRESENT":
      return "status-badge status-badge--ok"
    case "LATE":
    case "HALF_DAY":
      return "status-badge status-badge--warn"
    case "ON_LEAVE":
      return "status-badge status-badge--info"
    default:
      return "status-badge status-badge--danger"
  }
}
