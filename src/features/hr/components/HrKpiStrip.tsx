import type { HrSummary } from "../models/hr"

export function HrKpiStrip({ summary }: { summary: HrSummary }) {
  return (
    <section className="catalog-kpi-strip" aria-label="HR overview metrics">
      <article className="panel catalog-kpi-card">
        <span className="catalog-kpi-label">Active Staff</span>
        <strong className="catalog-kpi-value">{summary.activeStaff}</strong>
      </article>
      <article className="panel catalog-kpi-card">
        <span className="catalog-kpi-label">Present Today</span>
        <strong className="catalog-kpi-value">{summary.presentToday}</strong>
      </article>
      <article className="panel catalog-kpi-card">
        <span className="catalog-kpi-label">On Leave Today</span>
        <strong className="catalog-kpi-value">{summary.onLeaveToday}</strong>
      </article>
      <article className="panel catalog-kpi-card">
        <span className="catalog-kpi-label">Pending Leaves</span>
        <strong className="catalog-kpi-value">{summary.pendingLeaves}</strong>
      </article>
      <article className="panel catalog-kpi-card">
        <span className="catalog-kpi-label">Probation / Docs (30d)</span>
        <strong className="catalog-kpi-value">
          {summary.upcomingProbations + summary.expiringDocs}
        </strong>
      </article>
    </section>
  )
}
