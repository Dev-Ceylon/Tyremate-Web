"use client"
import React from "react"
import { ArrowRight } from "lucide-react"
import type { SalesRepLeaderboardSummary } from "../models/salesRepPerformance"
import { formatLkr } from "../utils/performanceFormatters"

interface PerformanceSummaryCardsProps {
  summary: SalesRepLeaderboardSummary
  onSelectRep: (repId: number) => void
}

export function PerformanceSummaryCards({
  summary,
  onSelectRep,
}: PerformanceSummaryCardsProps) {
  const cappedAttainment = Math.min(summary.teamAttainmentPct, 100)
  const isAchieved = summary.teamAttainmentPct >= 100
  const predictedTotal = summary.teamRevenue + summary.teamPipeline

  return (
    <div className="srp-stats-grid">
      {/* Card 1: Team Approved Revenue vs Target */}
      <div className="metric-card panel srp-stat-card">
        <div className="srp-stat-top">
          <p className="hero-card-label">Team Approved Revenue</p>
          <span className={`srp-stat-rate${isAchieved ? " is-achieved" : ""}`}>
            {summary.teamAttainmentPct}%
          </span>
        </div>
        <h2 className="srp-stat-value">{formatLkr(summary.teamRevenue)}</h2>
        <p className="srp-stat-sub">
          {summary.teamTarget > 0
            ? `Quota: ${formatLkr(summary.teamTarget)} · ${summary.teamOrders} orders`
            : `${summary.teamOrders} approved orders · No quota assigned`}
        </p>
        <progress
          className={`srp-progress${isAchieved ? " is-achieved" : ""}`}
          value={cappedAttainment}
          max={100}
          aria-label="Team revenue quota attainment"
        />
      </div>

      {/* Card 2: Open Inquiry Pipeline & Forecast */}
      <div className="metric-card panel srp-stat-card">
        <p className="hero-card-label">Open Inquiry Pipeline</p>
        <h2 className="srp-stat-value">{formatLkr(summary.teamPipeline)}</h2>
        <p className="srp-stat-sub">
          Projected with open inquiries: <strong>{formatLkr(predictedTotal)}</strong>
        </p>
        <div className="srp-stat-split-row">
          <span>{summary.teamInquiries} inquiries logged</span>
          <span>{summary.teamConverted} converted</span>
        </div>
      </div>

      {/* Card 3: Conversion & Collection Health */}
      <div className="metric-card panel srp-stat-card">
        <p className="hero-card-label">Conversion &amp; Collection</p>
        <h2 className="srp-stat-value">{summary.teamConversionRate}%</h2>
        <p className="srp-stat-sub">Inquiry-to-order conversion across {summary.activeRepCount} reps</p>
        <div className="srp-stat-split-row">
          <span>Collection rate</span>
          <strong>{summary.teamCollectionRate}%</strong>
        </div>
      </div>

      {/* Card 4: Top Performer */}
      <div className="metric-card panel srp-stat-card">
        <p className="hero-card-label">Top Performer</p>
        {summary.topPerformer ? (
          <>
            <h2 className="srp-stat-value">{summary.topPerformer.displayName}</h2>
            <p className="srp-stat-sub">
              {formatLkr(summary.topPerformer.approvedRevenue)} · Score {summary.topPerformer.score}/100
            </p>
            <button
              type="button"
              className="srp-top-performer-btn"
              onClick={() => onSelectRep(summary.topPerformer!.repId)}
            >
              Inspect scorecard <ArrowRight size={14} />
            </button>
          </>
        ) : (
          <p className="srp-stat-sub">No approved sales recorded in the selected date window.</p>
        )}
      </div>
    </div>
  )
}
