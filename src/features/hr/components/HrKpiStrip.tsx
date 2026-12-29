import type { HrSummary } from "../models/hr"

export function HrKpiStrip({ summary }: { summary: HrSummary }) {
  return (
    <section className="catalog-kpi-strip" aria-label="HR overview metrics">
      <article className="opex-kpi-card">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Active Staff</span>
          <span className="opex-kpi-tag">Directory</span>
        </div>
        <strong className="opex-kpi-value">{summary.activeStaff}</strong>
        <span className="secondary-text">On leave today: {summary.onLeaveToday}</span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--capex">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Present Today</span>
          <span className="opex-kpi-tag">Attendance</span>
        </div>
        <strong className="opex-kpi-value">{summary.presentToday}</strong>
        <span className="secondary-text">Checked in or marked present</span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--pending">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Pending Leaves</span>
          <span className="opex-kpi-tag">Awaiting review</span>
        </div>
        <strong className="opex-kpi-value">{summary.pendingLeaves}</strong>
        <span className="secondary-text">Requests needing approval</span>
      </article>

      <article className="opex-kpi-card opex-kpi-card--nbv">
        <div className="opex-kpi-top">
          <span className="catalog-kpi-label">Upcoming Alerts</span>
          <span className="opex-kpi-tag">Next 30 days</span>
        </div>
        <strong className="opex-kpi-value">{summary.upcomingProbations + summary.expiringDocs}</strong>
        <span className="secondary-text">
          Probation: {summary.upcomingProbations} &bull; Docs: {summary.expiringDocs}
        </span>
      </article>
    </section>
  )
}
