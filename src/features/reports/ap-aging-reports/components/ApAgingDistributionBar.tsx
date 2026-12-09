import React from "react"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { ApAgingBucketFilter } from "../hooks/useApAgingReport"
import type { ApAgingReportResult } from "../models/apAgingReport"

interface ApAgingDistributionBarProps {
  summary: ApAgingReportResult["summary"]
  activeBucket: ApAgingBucketFilter
  onSelectBucket: (bucket: ApAgingBucketFilter) => void
}

const SEGMENT_CLASSES: Record<string, { segClass: string; dotClass: string }> = {
  current: { segClass: "ar-dist-seg-current", dotClass: "ar-dist-dot-current" },
  "1_30": { segClass: "ar-dist-seg-1-30", dotClass: "ar-dist-dot-1-30" },
  "31_60": { segClass: "ar-dist-seg-31-60", dotClass: "ar-dist-dot-31-60" },
  "61_90": { segClass: "ar-dist-seg-61-90", dotClass: "ar-dist-dot-61-90" },
  "90_plus": { segClass: "ar-dist-seg-90-plus", dotClass: "ar-dist-dot-90-plus" },
}

export const ApAgingDistributionBar: React.FC<ApAgingDistributionBarProps> = ({
  summary,
  activeBucket,
  onSelectBucket,
}) => {
  if (summary.totalPayable <= 0.005) return null

  const segments = summary.buckets.map((b) => ({
    key: b.key as ApAgingBucketFilter,
    label: b.label,
    amount: b.amount,
    percent: b.sharePercent,
    ...(SEGMENT_CLASSES[b.key] ?? SEGMENT_CLASSES["90_plus"]),
  }))

  let cursorX = 0
  const svgRects = segments
    .filter((s) => s.amount > 0.005)
    .map((s) => {
      const width = Math.max(4, (s.amount / summary.totalPayable) * 1000)
      const rect = { ...s, x: cursorX, width }
      cursorX += width
      return rect
    })

  return (
    <section className="panel ar-aging-dist-panel">
      <div className="ar-aging-dist-header">
        <div>
          <h3 className="ar-aging-dist-title">Payables Aging Distribution</h3>
          <p className="secondary-text">
            Click any bucket below to filter the supplier aging schedule.
          </p>
        </div>
        {activeBucket !== "all" ? (
          <button
            type="button"
            className="secondary-action table-action"
            onClick={() => onSelectBucket("all")}
          >
            Clear Bucket Filter
          </button>
        ) : null}
      </div>

      <div className="ar-aging-dist-bar-wrap" role="img" aria-label="Payables aging distribution chart">
        <svg
          className="ar-aging-dist-svg"
          viewBox={`0 0 ${Math.max(1000, cursorX)} 18`}
          preserveAspectRatio="none"
        >
          {svgRects.map((seg) => (
            <rect
              key={seg.key}
              x={seg.x}
              y={0}
              width={seg.width}
              height={18}
              className={seg.segClass}
            >
              <title>{`${seg.label}: ${formatLKR(seg.amount)} (${seg.percent.toFixed(1)}%)`}</title>
            </rect>
          ))}
        </svg>
      </div>

      <div className="ar-aging-dist-legend">
        {segments.map((seg) => (
          <button
            key={seg.key}
            type="button"
            className={`ar-aging-legend-chip ${
              activeBucket === seg.key ? "ar-aging-legend-chip-active" : ""
            }`}
            onClick={() => onSelectBucket(activeBucket === seg.key ? "all" : seg.key)}
          >
            <span className={`ar-dist-dot ${seg.dotClass}`} aria-hidden="true" />
            <span className="ar-aging-legend-label">{seg.label}</span>
            <span className="ar-aging-legend-value">{seg.percent.toFixed(1)}%</span>
          </button>
        ))}
      </div>
    </section>
  )
}
