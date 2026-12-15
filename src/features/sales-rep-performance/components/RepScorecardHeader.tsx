"use client"
import React from "react"
import { ArrowLeft, Printer, RotateCw, Target } from "lucide-react"
import { Link } from "@/lib/router"
import type {
  PerformanceCategory,
  PerformanceInterval,
  SalesRepScorecardResult,
} from "../models/salesRepPerformance"
import type { ScorecardMode } from "../hooks/useSalesRepScorecard"
import {
  type DateRangePreset,
  getScoreTierClass,
  getVerdictBadgeClass,
} from "../utils/performanceFormatters"

interface RepScorecardHeaderProps {
  mode?: ScorecardMode
  repId?: number
  scorecard: SalesRepScorecardResult | null
  preset: DateRangePreset
  fromDate: string
  toDate: string
  category: PerformanceCategory
  interval: PerformanceInterval
  loading: boolean
  onBack?: () => void
  onSelectPreset: (preset: DateRangePreset) => void
  onFromDateChange: (value: string) => void
  onToDateChange: (value: string) => void
  onCategoryChange: (value: PerformanceCategory) => void
  onIntervalChange: (value: PerformanceInterval) => void
  onRefresh: () => void
}

const PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: "this_month", label: "This Month" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "last_month", label: "Last Month" },
  { value: "this_quarter", label: "This Quarter" },
  { value: "this_year", label: "This Year" },
  { value: "custom", label: "Custom" },
]

export function RepScorecardHeader({
  mode = "admin",
  repId,
  scorecard,
  preset,
  fromDate,
  toDate,
  category,
  interval,
  loading,
  onBack,
  onSelectPreset,
  onFromDateChange,
  onToDateChange,
  onCategoryChange,
  onIntervalChange,
  onRefresh,
}: RepScorecardHeaderProps) {
  const isSelf = mode === "self"
  const repName = scorecard?.rep.displayName || (repId ? `Sales Representative #${repId}` : "My Performance")
  const repUsername = scorecard?.rep.username
  const score = scorecard?.scoring.score ?? 0
  const verdict = scorecard?.scoring.verdict ?? "no_activity"
  const verdictLabel = scorecard?.scoring.verdictLabel ?? "Loading"

  // SVG circular gauge geometry (r = 30 -> circumference = 188.5)
  const radius = 30
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100)

  return (
    <section className="page-header panel srp-hero-panel srp-section-mb">
      <div className="srp-scorecard-top">
        <div className="srp-scorecard-identity">
          {!isSelf && onBack && (
            <button type="button" className="secondary-button" onClick={onBack}>
              <ArrowLeft size={15} /> Leaderboard
            </button>
          )}

          <div className="srp-rep-hero">
            <div className="srp-rep-avatar srp-rep-avatar-lg" aria-hidden="true">
              {repName.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="eyebrow">
                {isSelf ? "My Personal Analytics" : "Individual Performance Scorecard"}
              </p>
              <div className="srp-rep-title-row">
                <h1 className="srp-rep-heading">{isSelf ? "My Performance" : repName}</h1>
                {scorecard && (
                  <span className={getVerdictBadgeClass(verdict)}>{verdictLabel}</span>
                )}
              </div>
              {repUsername && (
                <p className="srp-stat-sub">
                  {isSelf ? `${repName} (@${repUsername})` : `@${repUsername}`} · Window {fromDate} to {toDate}
                </p>
              )}
            </div>
          </div>
        </div>

        {scorecard && (
          <div className={`srp-score-ring-box ${getScoreTierClass(score, verdict)}`}>
            <svg
              className="srp-score-ring-svg"
              viewBox="0 0 72 72"
              width={72}
              height={72}
              aria-label={`Performance score ${score} out of 100`}
            >
              <circle
                className="srp-score-ring-track"
                cx={36}
                cy={36}
                r={radius}
                strokeWidth={6}
                fill="none"
              />
              <circle
                className="srp-score-ring-arc"
                cx={36}
                cy={36}
                r={radius}
                strokeWidth={6}
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                transform="rotate(-90 36 36)"
              />
              <text
                x={36}
                y={40}
                textAnchor="middle"
                className="srp-score-ring-text"
              >
                {score}
              </text>
            </svg>
            <div className="srp-score-ring-meta">
              <span className="srp-score-ring-label">Overall Score</span>
              <span className="srp-score-ring-sub">Out of 100</span>
            </div>
          </div>
        )}
      </div>

      <div className="srp-scorecard-filters">
        <div className="srp-preset-row">
          <div className="srp-preset-pills" role="group" aria-label="Scorecard date presets">
            {PRESETS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`srp-preset-pill${preset === item.value ? " is-active" : ""}`}
                onClick={() => onSelectPreset(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="srp-action-group srp-no-print">
            {isSelf && (
              <Link to="/my-targets" className="secondary-button">
                <Target size={15} /> My Targets
              </Link>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() => window.print()}
            >
              <Printer size={15} /> Print / PDF
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={onRefresh}
              disabled={loading}
            >
              <RotateCw size={15} /> {loading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>

        <div className="srp-controls-row">
          <div className="srp-control-group">
            <label htmlFor="srp-sc-from" className="srp-control-label">
              From Date
            </label>
            <input
              id="srp-sc-from"
              type="date"
              className="srp-input"
              value={fromDate}
              onChange={(e) => onFromDateChange(e.target.value)}
            />
          </div>

          <div className="srp-control-group">
            <label htmlFor="srp-sc-to" className="srp-control-label">
              To Date
            </label>
            <input
              id="srp-sc-to"
              type="date"
              className="srp-input"
              value={toDate}
              onChange={(e) => onToDateChange(e.target.value)}
            />
          </div>

          <div className="srp-control-group">
            <label htmlFor="srp-sc-category" className="srp-control-label">
              Product Scope
            </label>
            <select
              id="srp-sc-category"
              className="srp-select"
              value={category}
              onChange={(e) => onCategoryChange(e.target.value as PerformanceCategory)}
            >
              <option value="all">All Products</option>
              <option value="tyre">Tyres Only</option>
              <option value="battery">Batteries Only</option>
            </select>
          </div>

          <div className="srp-control-group">
            <label htmlFor="srp-sc-interval" className="srp-control-label">
              Chart Grouping
            </label>
            <select
              id="srp-sc-interval"
              className="srp-select"
              value={interval}
              onChange={(e) => onIntervalChange(e.target.value as PerformanceInterval)}
            >
              <option value="day">Daily</option>
              <option value="week">Weekly</option>
              <option value="month">Monthly</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  )
}
