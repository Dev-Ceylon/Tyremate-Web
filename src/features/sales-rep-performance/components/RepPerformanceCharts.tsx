"use client"
import React, { useMemo, useState } from "react"
import type {
  PerformanceInterval,
  SalesRepCategorySplit,
  SalesRepHistoricalQuota,
  SalesRepPaymentSplit,
  SalesRepTimeSeriesPoint,
} from "../models/salesRepPerformance"
import { formatCompactLkr, formatLkr } from "../utils/performanceFormatters"

interface RepPerformanceChartsProps {
  timeSeries: SalesRepTimeSeriesPoint[]
  interval: PerformanceInterval
  categorySplit: SalesRepCategorySplit
  paymentSplit: SalesRepPaymentSplit
  historicalQuotas: SalesRepHistoricalQuota[]
  onIntervalChange: (interval: PerformanceInterval) => void
}

function formatBucketLabel(periodKey: string, interval: PerformanceInterval): string {
  if (interval === "month") return periodKey
  if (periodKey.length === 10) return periodKey.slice(5) // MM-DD
  return periodKey
}

export function RepPerformanceCharts({
  timeSeries,
  interval,
  categorySplit,
  paymentSplit,
  historicalQuotas,
  onIntervalChange,
}: RepPerformanceChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)

  const chartModel = useMemo(() => {
    const svgW = 760
    const svgH = 260
    const padL = 72
    const padR = 20
    const padT = 18
    const padB = 34
    const plotW = svgW - padL - padR
    const plotH = svgH - padT - padB

    const maxValue = Math.max(
      1,
      ...timeSeries.map((pt) =>
        Math.max(pt.actualRevenue + pt.pendingInquiryAmount, pt.targetPace)
      )
    )
    // Round up nicely to 4 grid ticks
    const niceMax = Math.ceil(maxValue / 1000) * 1000 || maxValue
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(niceMax * ratio),
      y: padT + plotH * (1 - ratio),
    }))

    const count = Math.max(1, timeSeries.length)
    const slotW = plotW / count
    const barW = Math.max(6, Math.min(28, slotW * 0.62))

    const bars = timeSeries.map((pt, idx) => {
      const cx = padL + idx * slotW + slotW / 2
      const x = cx - barW / 2

      const tyreH = (pt.tyreRevenue / niceMax) * plotH
      const batH = (pt.batteryRevenue / niceMax) * plotH
      const pipeH = (pt.pendingInquiryAmount / niceMax) * plotH

      const tyreY = padT + plotH - tyreH
      const batY = tyreY - batH
      const pipeY = batY - pipeH
      const targetY = padT + plotH - (pt.targetPace / niceMax) * plotH

      return {
        idx,
        pt,
        cx,
        x,
        barW,
        tyreY,
        tyreH,
        batY,
        batH,
        pipeY,
        pipeH,
        targetY,
      }
    })

    const hasTargetLine = bars.some((b) => b.pt.targetPace > 0)
    const targetPath = hasTargetLine
      ? bars.map((b, i) => `${i === 0 ? "M" : "L"} ${b.cx.toFixed(1)} ${b.targetY.toFixed(1)}`).join(" ")
      : ""

    const labelStep = count > 16 ? Math.ceil(count / 8) : count > 8 ? 2 : 1

    return {
      svgW,
      svgH,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      ticks,
      bars,
      hasTargetLine,
      targetPath,
      labelStep,
    }
  }, [timeSeries])

  const activePoint =
    hoveredIdx !== null && timeSeries[hoveredIdx] ? timeSeries[hoveredIdx] : null

  const totalCatRev = categorySplit.tyreRevenue + categorySplit.batteryRevenue
  const tyreShare = totalCatRev > 0 ? Math.round((categorySplit.tyreRevenue / totalCatRev) * 100) : 0
  const batteryShare = totalCatRev > 0 ? 100 - tyreShare : 0

  const totalPay =
    paymentSplit.cash +
    paymentSplit.bankTransfer +
    paymentSplit.chequeCleared +
    paymentSplit.chequePending

  const paymentRows = [
    { key: "cash", label: "Cash", amount: paymentSplit.cash, cls: "srp-pay-cash" },
    { key: "bank", label: "Bank Transfer", amount: paymentSplit.bankTransfer, cls: "srp-pay-bank" },
    { key: "chq-ok", label: "Cleared Cheques", amount: paymentSplit.chequeCleared, cls: "srp-pay-chq" },
    { key: "chq-pend", label: "Pending Cheques", amount: paymentSplit.chequePending, cls: "srp-pay-pending" },
  ]

  return (
    <div className="srp-charts-layout">
      {/* Main Trend Chart: Revenue vs Target Pace & Open Pipeline */}
      <section className="panel srp-chart-card srp-chart-card-wide">
        <div className="srp-panel-head">
          <div>
            <h2 className="srp-table-title">Revenue Trend vs Target Pace</h2>
            <p className="srp-table-subtitle">
              Hover any bar to inspect Tyre, Battery, Open Inquiry Pipeline, and Target Pace for that period.
            </p>
          </div>
          <div className="srp-preset-pills" role="group" aria-label="Trend interval">
            {(["day", "week", "month"] as PerformanceInterval[]).map((opt) => (
              <button
                key={opt}
                type="button"
                className={`srp-preset-pill${interval === opt ? " is-active" : ""}`}
                onClick={() => onIntervalChange(opt)}
              >
                {opt === "day" ? "Daily" : opt === "week" ? "Weekly" : "Monthly"}
              </button>
            ))}
          </div>
        </div>

        <div className="srp-chart-legend-row">
          <div className="srp-chart-legend">
            <span className="srp-legend-item">
              <span className="srp-legend-swatch srp-swatch-tyre" /> Tyres
            </span>
            <span className="srp-legend-item">
              <span className="srp-legend-swatch srp-swatch-battery" /> Batteries
            </span>
            <span className="srp-legend-item">
              <span className="srp-legend-swatch srp-swatch-pipeline" /> Open Pipeline
            </span>
            {chartModel.hasTargetLine && (
              <span className="srp-legend-item">
                <span className="srp-legend-line" /> Target Pace
              </span>
            )}
          </div>

          <div className="srp-chart-readout" aria-live="polite">
            {activePoint ? (
              <span>
                <strong>{activePoint.periodKey}</strong> · Actual{" "}
                <strong>{formatLkr(activePoint.actualRevenue)}</strong>
                {activePoint.pendingInquiryAmount > 0 && (
                  <> · Pipeline {formatLkr(activePoint.pendingInquiryAmount)}</>
                )}
                {activePoint.targetPace > 0 && (
                  <> · Target {formatLkr(activePoint.targetPace)}</>
                )}
              </span>
            ) : (
              <span>Hover a bar for exact breakdown</span>
            )}
          </div>
        </div>

        {timeSeries.length === 0 ? (
          <div className="srp-empty-state">No data points available for this range.</div>
        ) : (
          <div className="srp-svg-wrap">
            <svg
              className="srp-trend-svg"
              viewBox={`0 0 ${chartModel.svgW} ${chartModel.svgH}`}
              role="img"
              aria-label="Sales revenue versus target pace chart"
            >
              <defs>
                <linearGradient id="srpGradTyre" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="srpGradBattery" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
                <linearGradient id="srpGradPipeline" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0.6" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines & Y-Axis Labels */}
              {chartModel.ticks.map((tick) => (
                <g key={tick.value}>
                  <line
                    x1={chartModel.padL}
                    x2={chartModel.svgW - chartModel.padR}
                    y1={tick.y}
                    y2={tick.y}
                    className="srp-chart-gridline"
                  />
                  <text
                    x={chartModel.padL - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="srp-chart-axis-text"
                  >
                    {formatCompactLkr(tick.value)}
                  </text>
                </g>
              ))}

              {/* Stacked Bars */}
              {chartModel.bars.map((b) => {
                const isActive = hoveredIdx === b.idx
                return (
                  <g
                    key={b.pt.periodKey}
                    className={`srp-bar-group${isActive ? " is-active" : ""}`}
                    onMouseEnter={() => setHoveredIdx(b.idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <rect
                      x={b.cx - Math.max(b.barW, 14) / 2}
                      y={chartModel.padT}
                      width={Math.max(b.barW, 14)}
                      height={chartModel.plotH}
                      className="srp-bar-hit"
                    />
                    {b.tyreH > 0 && (
                      <rect
                        x={b.x}
                        y={b.tyreY}
                        width={b.barW}
                        height={b.tyreH}
                        rx={2}
                        className="srp-bar-tyre"
                      />
                    )}
                    {b.batH > 0 && (
                      <rect
                        x={b.x}
                        y={b.batY}
                        width={b.barW}
                        height={b.batH}
                        rx={2}
                        className="srp-bar-battery"
                      />
                    )}
                    {b.pipeH > 0 && (
                      <rect
                        x={b.x}
                        y={b.pipeY}
                        width={b.barW}
                        height={b.pipeH}
                        rx={2}
                        className="srp-bar-pipeline"
                      />
                    )}

                    {(b.idx % chartModel.labelStep === 0 || b.idx === chartModel.bars.length - 1) && (
                      <text
                        x={b.cx}
                        y={chartModel.svgH - 10}
                        textAnchor="middle"
                        className="srp-chart-axis-text"
                      >
                        {formatBucketLabel(b.pt.periodKey, interval)}
                      </text>
                    )}
                  </g>
                )
              })}

              {/* Target Pace Overlay */}
              {chartModel.hasTargetLine && (
                <path d={chartModel.targetPath} className="srp-target-line" fill="none" />
              )}
            </svg>
          </div>
        )}
      </section>

      {/* Side Split Cards: Product Mix & Payment Mix */}
      <div className="srp-side-charts-grid">
        <section className="panel srp-chart-card">
          <h2 className="srp-table-title">Product Category Mix</h2>
          <p className="srp-table-subtitle">Approved sales split between Tyres and Batteries.</p>

          <div className="srp-split-bars">
            <div className="srp-split-row">
              <div className="srp-split-head">
                <span>Tyres ({categorySplit.tyreUnits} units)</span>
                <strong>
                  {formatLkr(categorySplit.tyreRevenue)} ({tyreShare}%)
                </strong>
              </div>
              <progress
                className="srp-progress"
                value={tyreShare}
                max={100}
                aria-label="Tyre revenue share"
              />
            </div>

            <div className="srp-split-row">
              <div className="srp-split-head">
                <span>Batteries ({categorySplit.batteryUnits} units)</span>
                <strong>
                  {formatLkr(categorySplit.batteryRevenue)} ({batteryShare}%)
                </strong>
              </div>
              <progress
                className="srp-progress is-achieved"
                value={batteryShare}
                max={100}
                aria-label="Battery revenue share"
              />
            </div>
          </div>
        </section>

        <section className="panel srp-chart-card">
          <h2 className="srp-table-title">Payment &amp; Collection Mix</h2>
          <p className="srp-table-subtitle">Breakdown of settled payments and pending cheques.</p>

          <div className="srp-split-bars">
            {paymentRows.map((row) => {
              const pct = totalPay > 0 ? Math.round((row.amount / totalPay) * 100) : 0
              return (
                <div key={row.key} className="srp-split-row">
                  <div className="srp-split-head">
                    <span>{row.label}</span>
                    <strong>
                      {formatLkr(row.amount)} ({pct}%)
                    </strong>
                  </div>
                  <progress
                    className={`srp-progress ${row.cls}`}
                    value={pct}
                    max={100}
                    aria-label={`${row.label} share`}
                  />
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Historical Quota Attainment Table */}
      <section className="panel srp-table-panel">
        <div className="srp-table-header">
          <div>
            <h2 className="srp-table-title">Assigned Target History</h2>
            <p className="srp-table-subtitle">
              Historical monthly and annual quotas assigned to this representative.
            </p>
          </div>
        </div>

        {historicalQuotas.length === 0 ? (
          <div className="srp-empty-state">No historical targets assigned to this representative yet.</div>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Cadence</th>
                  <th>Window</th>
                  <th>Scope</th>
                  <th>Actual vs Quota</th>
                  <th>Attainment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {historicalQuotas.map((q) => (
                  <tr key={q.targetId}>
                    <td className="srp-cap">{q.periodType}</td>
                    <td>
                      {q.startDate} to {q.endDate}
                    </td>
                    <td className="srp-cap">{q.category}</td>
                    <td>
                      <strong>{formatLkr(q.actualAmount)}</strong> / {formatLkr(q.targetAmount)}
                    </td>
                    <td>
                      <div className="srp-quota-bar-cell">
                        <progress
                          className={`srp-progress${q.isAchieved ? " is-achieved" : ""}`}
                          value={Math.min(100, q.amountPercentage)}
                          max={100}
                          aria-label={`Quota ${q.targetId} attainment`}
                        />
                        <span>{q.amountPercentage}%</span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`status-badge ${
                          q.isAchieved
                            ? "status-approved"
                            : q.status === "missed"
                              ? "status-rejected"
                              : "status-pending"
                        }`}
                      >
                        {q.isAchieved ? "Achieved" : q.status === "missed" ? "Missed" : "In Progress"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
