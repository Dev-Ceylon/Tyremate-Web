import { useMemo } from "react"
import type {
  HrAttendanceHistoryRow,
  HrDocumentRecord,
  HrEmployeeEventRecord,
  HrEmployeeRecord,
  HrLeaveBalanceRecord,
} from "../models/hr"

type EmployeeDetailKpiStripProps = {
  employee: HrEmployeeRecord
  balances: HrLeaveBalanceRecord[]
  attendance: HrAttendanceHistoryRow[]
  documents: HrDocumentRecord[]
  events: HrEmployeeEventRecord[]
}

export function EmployeeDetailKpiStrip({
  employee,
  balances,
  attendance,
  documents,
  events,
}: EmployeeDetailKpiStripProps) {
  const metrics = useMemo(() => {
    const totalAllocated = balances.reduce((acc, b) => acc + Number(b.AllocatedDays || 0), 0)
    const totalUsed = balances.reduce((acc, b) => acc + Number(b.UsedDays || 0), 0)
    const totalRemaining = balances.reduce((acc, b) => acc + Number(b.RemainingDays || 0), 0)
    const presentCount = attendance.filter((a) => a.Status === "PRESENT" || a.Status === "LATE").length
    const todayIso = new Date().toISOString().slice(0, 10)
    const soonIso = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    const expiringDocs = documents.filter(
      (d) => d.ExpiryDate && d.ExpiryDate >= todayIso && d.ExpiryDate <= soonIso,
    ).length
    return {
      totalAllocated,
      totalUsed,
      totalRemaining,
      presentCount,
      expiringDocs,
    }
  }, [balances, attendance, documents])

  return (
    <section className="catalog-kpi-strip" aria-label="Employee profile metrics">
      <article className="opex-kpi-card">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Leave Remaining</span>
          <span className="opex-kpi-tag">Time Off</span>
        </div>
        <strong className="opex-kpi-value">{metrics.totalRemaining} d</strong>
        <span className="secondary-text">
          Used {metrics.totalUsed} of {metrics.totalAllocated} days
        </span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--capex">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Recent Attendance</span>
          <span className="opex-kpi-tag">Logs</span>
        </div>
        <strong className="opex-kpi-value">
          {metrics.presentCount} / {attendance.length}
        </strong>
        <span className="secondary-text">Present or late in recent logs</span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--pending">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Encrypted Vault</span>
          <span className="opex-kpi-tag">Documents</span>
        </div>
        <strong className="opex-kpi-value">{documents.length}</strong>
        <span className="secondary-text">
          {metrics.expiringDocs > 0 ? `${metrics.expiringDocs} expiring in 30 days` : "All documents current"}
        </span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--nbv">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">HR Timeline</span>
          <span className="opex-kpi-tag">Lifecycle</span>
        </div>
        <strong className="opex-kpi-value">{events.length}</strong>
        <span className="secondary-text">Joined {employee.JoinDate}</span>
      </article>
    </section>
  )
}
