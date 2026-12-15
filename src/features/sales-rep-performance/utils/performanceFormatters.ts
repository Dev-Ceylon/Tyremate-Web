import type {
  PerformanceDateRange,
  PerformanceVerdict,
} from "../models/salesRepPerformance"

export interface AuthUserLike {
  username?: string
  roles?: Array<{ roleId?: number | string; roleName?: string }>
}

export type DateRangePreset =
  | "this_month"
  | "last_30_days"
  | "last_month"
  | "this_quarter"
  | "this_year"
  | "custom"

export function isAdminOrSuperAdminUser(user: AuthUserLike | null | undefined): boolean {
  if (!user) return false
  const roles = Array.isArray(user.roles) ? user.roles : []
  return (
    roles.some(
      (r) =>
        Number(r.roleId) === 0 ||
        Number(r.roleId) === 1 ||
        r.roleName === "Admin" ||
        r.roleName === "Super Admin"
    ) ||
    user.username === "admin" ||
    user.username === "superadmin"
  )
}

export function isSalesRepUser(user: AuthUserLike | null | undefined): boolean {
  if (!user || isAdminOrSuperAdminUser(user)) return false
  const roles = Array.isArray(user.roles) ? user.roles : []
  return roles.some((r) => Number(r.roleId) === 4 || r.roleName === "SalesRep")
}

export function formatLocalIsoDate(d: Date): string {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function getPresetDateRange(preset: Exclude<DateRangePreset, "custom">, now = new Date()): PerformanceDateRange {
  const year = now.getFullYear()
  const month = now.getMonth()

  switch (preset) {
    case "last_30_days": {
      const from = new Date(now)
      from.setDate(from.getDate() - 29)
      return {
        fromDate: formatLocalIsoDate(from),
        toDate: formatLocalIsoDate(now),
      }
    }
    case "last_month": {
      const start = new Date(year, month - 1, 1)
      const end = new Date(year, month, 0)
      return {
        fromDate: formatLocalIsoDate(start),
        toDate: formatLocalIsoDate(end),
      }
    }
    case "this_quarter": {
      const qStartMonth = Math.floor(month / 3) * 3
      const start = new Date(year, qStartMonth, 1)
      const end = new Date(year, qStartMonth + 3, 0)
      return {
        fromDate: formatLocalIsoDate(start),
        toDate: formatLocalIsoDate(end),
      }
    }
    case "this_year": {
      const start = new Date(year, 0, 1)
      const end = new Date(year, 11, 31)
      return {
        fromDate: formatLocalIsoDate(start),
        toDate: formatLocalIsoDate(end),
      }
    }
    case "this_month":
    default: {
      const start = new Date(year, month, 1)
      const end = new Date(year, month + 1, 0)
      return {
        fromDate: formatLocalIsoDate(start),
        toDate: formatLocalIsoDate(end),
      }
    }
  }
}

export function formatLkr(amount: number): string {
  return (
    "Rs.\u00A0" +
    Number(amount || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  )
}

export function formatCompactLkr(amount: number): string {
  const value = Number(amount || 0)
  if (Math.abs(value) >= 1_000_000) {
    return `Rs.\u00A0${(value / 1_000_000).toFixed(2)}M`
  }
  if (Math.abs(value) >= 100_000) {
    return `Rs.\u00A0${(value / 1_000).toFixed(1)}K`
  }
  return formatLkr(value)
}

export function getVerdictBadgeClass(verdict: PerformanceVerdict): string {
  switch (verdict) {
    case "exceeding":
      return "status-badge status-approved"
    case "on_track":
      return "status-badge status-completed"
    case "needs_attention":
      return "status-badge status-pending"
    case "behind":
      return "status-badge status-rejected"
    case "no_activity":
    default:
      return "status-badge srp-badge-muted"
  }
}

export function getScoreTierClass(score: number, verdict: PerformanceVerdict): string {
  if (verdict === "no_activity") return "srp-score-muted"
  if (score >= 90 || verdict === "exceeding") return "srp-score-exceeding"
  if (score >= 70) return "srp-score-on-track"
  if (score >= 45) return "srp-score-attention"
  return "srp-score-behind"
}
