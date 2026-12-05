import React from "react"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { ArAgingBucketFilter, ArAgingSummary } from "../models/arAgingReport"

interface ArAgingDistributionBarProps {
  summary: ArAgingSummary
  activeBucket: ArAgingBucketFilter
  onSelectBucket: (bucket: ArAgingBucketFilter) => void
}

export const ArAgingDistributionBar: React.FC<ArAgingDistributionBarProps> = ({
  summary,
  activeBucket,
  onSelectBucket,
}) => {
  if (summary.totalReceivable <= 0.005) return null

  const segments: Array<{
    key: ArAgingBucketFilter
    label: string
    amount: number
    percent: number
    segClass: string
    dotClass: string
  }> = [
    {
      key: "current",
      label: "Current",
      amount: summary.buckets.current.amount,
      percent: summary.buckets.current.percent,
      segClass: "ar-dist-seg-current",
      dotClass: "ar-dist-dot-current",
    },
    {
      key: "1_30",
      label: "1–30 Days",
      amount: summary.buckets.days1To30.amount,
      percent: summary.buckets.days1To30.percent,
      segClass: "ar-dist-seg-1-30",
      dotClass: "ar-dist-dot-1-30",
    },
    {
      key: "31_60",
      label: "31–60 Days",
      amount: summary.buckets.days31To60.amount,
      percent: summary.buckets.days31To60.percent,
      segClass: "ar-dist-seg-31-60",
      dotClass: "ar-dist-dot-31-60",
    },
    {
      key: "61_90",
      label: "61–90 Days",
      amount: summary.buckets.days61To90.amount,
      percent: summary.buckets.days61To90.percent,
      segClass: "ar-dist-seg-61-90",
      dotClass: "ar-dist-dot-61-90",
    },
    {
      key: "90_plus",
      label: "90+ Days",
      amount: summary.buckets.days90Plus.amount,
      percent: summary.buckets.days90Plus.percent,
      segClass: "ar-dist-seg-90-plus",
      dotClass: "ar-dist-dot-90-plus",
    },
  ]

  let cursorX = 0
  const svgRects = segments
    .filter((s) => s.amount > 0.005)
    .map((s) => {
      const width = Math.max(4, (s.amount / summary.totalReceivable) * 1000)
      const rect = { ...s, x: cursorX, width }
      cursorX += width
      return rect
    })

  return (
    <section className="panel ar-aging-dist-panel">
      <div className="ar-aging-dist-header">
        <div>
          <h3 className="ar-aging-dist-title">Receivable Aging Distribution</h3>
          <p className="secondary-text">
            Click any bucket below to filter the customer aging schedule.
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

      <div className="ar-aging-dist-bar-wrap" role="img" aria-label="Receivable aging distribution chart">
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
