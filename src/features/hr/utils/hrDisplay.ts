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

export function getDocumentExpiryBadge(expiryDate: string | null | undefined): {
  label: string
  className: string
} | null {
  if (!expiryDate) return null
  const todayIso = new Date().toISOString().slice(0, 10)
  const soonIso = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  if (expiryDate < todayIso) {
    return { label: `Expired (${expiryDate})`, className: "status-badge status-badge--danger" }
  }
  if (expiryDate <= soonIso) {
    return { label: `Expiring (${expiryDate})`, className: "status-badge status-badge--warn" }
  }
  return { label: expiryDate, className: "status-badge status-badge--ok" }
}

export function getTimelineEventBadgeClass(eventType: string): string {
  const normalized = eventType.toUpperCase()
  if (normalized.includes("PROMOT") || normalized.includes("CONFIRM") || normalized.includes("JOIN") || normalized.includes("HIRE")) {
    return "status-badge status-badge--ok"
  }
  if (normalized.includes("WARN") || normalized.includes("SUSPEND") || normalized.includes("TERMINAT") || normalized.includes("RESIGN")) {
    return "status-badge status-badge--danger"
  }
  if (normalized.includes("LEAVE") || normalized.includes("TRANSFER")) {
    return "status-badge status-badge--info"
  }
  return "status-badge status-badge--warn"
}

export function formatTenureLabel(joinDate: string): string {
  if (!joinDate) return "—"
  const start = new Date(`${joinDate}T00:00:00`)
  if (Number.isNaN(start.getTime())) return joinDate
  const now = new Date()
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth())
  if (now.getDate() < start.getDate()) months -= 1
  if (months < 1) return "New (< 1 mo)"
  const years = Math.floor(months / 12)
  const remMonths = months % 12
  if (years === 0) return `${months} mo`
  if (remMonths === 0) return `${years} yr${years > 1 ? "s" : ""}`
  return `${years}y ${remMonths}m`
}
