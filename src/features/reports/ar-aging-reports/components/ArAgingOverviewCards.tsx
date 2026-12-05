import React from "react"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { ArAgingBucketFilter, ArAgingSummary } from "../models/arAgingReport"

interface ArAgingOverviewCardsProps {
  summary: ArAgingSummary
  activeBucket: ArAgingBucketFilter
  onSelectBucket: (bucket: ArAgingBucketFilter) => void
}

export const ArAgingOverviewCards: React.FC<ArAgingOverviewCardsProps> = ({
  summary,
  activeBucket,
  onSelectBucket,
}) => {
  const toggleBucket = (key: ArAgingBucketFilter) => {
    onSelectBucket(activeBucket === key ? "all" : key)
  }

  return (
    <section className="metrics-grid ar-aging-kpi-grid">
      <button
        type="button"
        className={`metric-card panel panel-strong ar-aging-kpi-card ${
          activeBucket === "all" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => onSelectBucket("all")}
      >
        <div className="report-card-top">
          <span className="metric-label">Total Receivable</span>
          <span className="status-badge status-completed">{summary.invoiceCount} inv</span>
        </div>
        <strong>{formatLKR(summary.totalReceivable)}</strong>
        <p>
          {summary.customerCount} account{summary.customerCount === 1 ? "" : "s"}
          {summary.totalStoreCredit > 0.01
            ? ` · Net ${formatLKR(summary.netReceivable)}`
            : ""}
        </p>
      </button>

      <article className="metric-card panel panel-strong ar-aging-kpi-overdue">
        <div className="report-card-top">
          <span className="metric-label">Total Overdue</span>
          <span className="status-badge status-cancelled">{summary.overduePercent.toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.totalOverdue)}</strong>
        <p>
          {summary.overdueCustomerCount} overdue · {summary.creditHoldCustomerCount} on hold · {summary.overLimitCustomerCount} over limit
        </p>
      </article>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "current" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("current")}
      >
        <div className="report-card-top">
          <span className="metric-label">Current (Not Due)</span>
          <span className="ar-aging-pct-tag">{summary.buckets.current.percent.toFixed(1)}%</span>
        </div>
        <strong className="text-success">{formatLKR(summary.buckets.current.amount)}</strong>
        <p>{summary.buckets.current.count} open invoice{summary.buckets.current.count === 1 ? "" : "s"}</p>
      </button>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "1_30" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("1_30")}
      >
        <div className="report-card-top">
          <span className="metric-label">1–30 Days Overdue</span>
          <span className="ar-aging-pct-tag">{summary.buckets.days1To30.percent.toFixed(1)}%</span>
        </div>
        <strong className="text-warning">{formatLKR(summary.buckets.days1To30.amount)}</strong>
        <p>{summary.buckets.days1To30.count} invoice{summary.buckets.days1To30.count === 1 ? "" : "s"}</p>
      </button>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "31_60" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("31_60")}
      >
        <div className="report-card-top">
          <span className="metric-label">31–60 Days Overdue</span>
          <span className="ar-aging-pct-tag">{summary.buckets.days31To60.percent.toFixed(1)}%</span>
        </div>
        <strong className="text-warning">{formatLKR(summary.buckets.days31To60.amount)}</strong>
        <p>{summary.buckets.days31To60.count} invoice{summary.buckets.days31To60.count === 1 ? "" : "s"}</p>
      </button>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "61_90" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("61_90")}
      >
        <div className="report-card-top">
          <span className="metric-label">61–90 Days Overdue</span>
          <span className="ar-aging-pct-tag">{summary.buckets.days61To90.percent.toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.buckets.days61To90.amount)}</strong>
        <p>{summary.buckets.days61To90.count} invoice{summary.buckets.days61To90.count === 1 ? "" : "s"}</p>
      </button>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "90_plus" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("90_plus")}
      >
        <div className="report-card-top">
          <span className="metric-label">90+ Days Critical</span>
          <span className="ar-aging-pct-tag">{summary.buckets.days90Plus.percent.toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.buckets.days90Plus.amount)}</strong>
        <p>{summary.buckets.days90Plus.count} invoice{summary.buckets.days90Plus.count === 1 ? "" : "s"}</p>
      </button>
    </section>
  )
}
