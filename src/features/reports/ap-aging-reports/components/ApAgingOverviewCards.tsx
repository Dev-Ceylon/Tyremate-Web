import React from "react"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { ApAgingBucketFilter } from "../hooks/useApAgingReport"
import type { ApAgingReportResult } from "../models/apAgingReport"

interface ApAgingOverviewCardsProps {
  summary: ApAgingReportResult["summary"]
  activeBucket: ApAgingBucketFilter
  onSelectBucket: (bucket: ApAgingBucketFilter) => void
}

export const ApAgingOverviewCards: React.FC<ApAgingOverviewCardsProps> = ({
  summary,
  activeBucket,
  onSelectBucket,
}) => {
  const toggleBucket = (key: ApAgingBucketFilter) => {
    onSelectBucket(activeBucket === key ? "all" : key)
  }

  const bucketByKey = Object.fromEntries(summary.buckets.map((b) => [b.key, b]))
  const currentBucket = bucketByKey["current"]
  const d1To30 = bucketByKey["1_30"]
  const d31To60 = bucketByKey["31_60"]
  const d61To90 = bucketByKey["61_90"]
  const d90Plus = bucketByKey["90_plus"]

  const overduePct =
    summary.totalPayable > 0
      ? Math.round((summary.totalOverdue / summary.totalPayable) * 1000) / 10
      : 0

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
          <span className="metric-label">Total Payable</span>
          <span className="status-badge status-completed">{summary.openBillCount} bills</span>
        </div>
        <strong>{formatLKR(summary.totalPayable)}</strong>
        <p>
          {summary.supplierCount} supplier{summary.supplierCount === 1 ? "" : "s"}
          {summary.totalPendingCheques > 0.01
            ? ` · PDC ${formatLKR(summary.totalPendingCheques)}`
            : ""}
        </p>
      </button>

      <button
        type="button"
        className={`metric-card panel panel-strong ar-aging-kpi-card ar-aging-kpi-overdue ${
          activeBucket === "overdue" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("overdue")}
      >
        <div className="report-card-top">
          <span className="metric-label">Total Overdue</span>
          <span className="status-badge status-cancelled">{overduePct.toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.totalOverdue)}</strong>
        <p>
          {summary.overdueSupplierCount} supplier{summary.overdueSupplierCount === 1 ? "" : "s"} &middot;{" "}
          {summary.overdueBillCount} bill{summary.overdueBillCount === 1 ? "" : "s"}
        </p>
      </button>

      <button
        type="button"
        className={`metric-card panel ar-aging-kpi-card ${
          activeBucket === "current" ? "ar-aging-kpi-active" : ""
        }`}
        onClick={() => toggleBucket("current")}
      >
        <div className="report-card-top">
          <span className="metric-label">Current (Not Due)</span>
          <span className="ar-aging-pct-tag">
            {(currentBucket?.sharePercent ?? 0).toFixed(1)}%
          </span>
        </div>
        <strong className="text-success">{formatLKR(summary.totalCurrent)}</strong>
        <p>
          Due 7d: {formatLKR(summary.dueWithin7Days)} &middot; 14d: {formatLKR(summary.dueWithin14Days)}
        </p>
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
          <span className="ar-aging-pct-tag">{(d1To30?.sharePercent ?? 0).toFixed(1)}%</span>
        </div>
        <strong className="text-warning">{formatLKR(summary.days1To30)}</strong>
        <p>
          {d1To30?.billCount ?? 0} bill{(d1To30?.billCount ?? 0) === 1 ? "" : "s"}
        </p>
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
          <span className="ar-aging-pct-tag">{(d31To60?.sharePercent ?? 0).toFixed(1)}%</span>
        </div>
        <strong className="text-warning">{formatLKR(summary.days31To60)}</strong>
        <p>
          {d31To60?.billCount ?? 0} bill{(d31To60?.billCount ?? 0) === 1 ? "" : "s"}
        </p>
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
          <span className="ar-aging-pct-tag">{(d61To90?.sharePercent ?? 0).toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.days61To90)}</strong>
        <p>
          {d61To90?.billCount ?? 0} bill{(d61To90?.billCount ?? 0) === 1 ? "" : "s"}
        </p>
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
          <span className="ar-aging-pct-tag">{(d90Plus?.sharePercent ?? 0).toFixed(1)}%</span>
        </div>
        <strong className="text-danger">{formatLKR(summary.days90Plus)}</strong>
        <p>
          {d90Plus?.billCount ?? 0} bill{(d90Plus?.billCount ?? 0) === 1 ? "" : "s"}
        </p>
      </button>
    </section>
  )
}
