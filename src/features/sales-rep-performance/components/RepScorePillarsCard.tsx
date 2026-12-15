"use client"
import React from "react"
import type { PerformanceScoreBreakdown } from "../models/salesRepPerformance"

interface RepScorePillarsCardProps {
  scoring: PerformanceScoreBreakdown
}

export function RepScorePillarsCard({ scoring }: RepScorePillarsCardProps) {
  return (
    <section className="panel srp-pillars-card" aria-label="Performance score breakdown">
      <div className="srp-panel-head">
        <div>
          <h2 className="srp-table-title">4-Pillar Performance Breakdown</h2>
          <p className="srp-table-subtitle">
            Weighted composite score automatically re-normalizes when optional pillars (quota or inquiries) have no data.
          </p>
        </div>
        <span className="srp-date-pill">Composite: {scoring.score} / 100</span>
      </div>

      <div className="srp-pillars-grid">
        {scoring.pillars.map((pillar) => {
          const isAvailable = pillar.score !== null
          const numericScore = pillar.score ?? 0
          const isStrong = isAvailable && numericScore >= 85

          return (
            <div key={pillar.key} className="srp-pillar-item">
              <div className="srp-pillar-top">
                <span className="srp-pillar-label">{pillar.label}</span>
                <span className="srp-pillar-weight">{pillar.weight}% weight</span>
              </div>
              <div className="srp-pillar-score-row">
                <strong className="srp-pillar-score">
                  {isAvailable ? `${Math.round(numericScore)}%` : "N/A"}
                </strong>
                {!isAvailable && (
                  <span className="srp-metric-secondary">Excluded from weight</span>
                )}
              </div>
              <progress
                className={`srp-progress${isStrong ? " is-achieved" : ""}`}
                value={isAvailable ? Math.min(100, numericScore) : 0}
                max={100}
                aria-label={`${pillar.label} score`}
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}
