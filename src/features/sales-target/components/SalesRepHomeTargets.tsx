import React, { useState } from "react"
import { Link } from "@/lib/router"
import { ArrowRight, BarChart3, RotateCw, Target } from "lucide-react"
import { useMyTargets } from "../hooks/useMyTargets"
import { MyActiveTargetCard } from "./MyActiveTargetCard"
import { LoadingState } from "../../../shared/ui/progress"
import type { PeriodType, SalesTargetRecord } from "../models/salesTarget"

const CADENCE_SHORT_LABEL: Record<PeriodType, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  annually: "Annual",
}

export function SalesRepHomeTargets() {
  const {
    activeTargets,
    loading,
    error,
    refresh,
  } = useMyTargets()

  const [selectedCadence, setSelectedCadence] = useState<PeriodType | "all">("all")

  // Collect only the active targets currently assigned/derived
  const activeList: Array<{ cadence: PeriodType; title: string; target: SalesTargetRecord }> = []
  if (activeTargets.daily) {
    activeList.push({ cadence: "daily", title: "Daily", target: activeTargets.daily })
  }
  if (activeTargets.weekly) {
    activeList.push({ cadence: "weekly", title: "Weekly", target: activeTargets.weekly })
  }
  if (activeTargets.monthly) {
    activeList.push({ cadence: "monthly", title: "Monthly", target: activeTargets.monthly })
  }
  if (activeTargets.annually) {
    activeList.push({ cadence: "annually", title: "Annual", target: activeTargets.annually })
  }

  const achievedCount = activeList.filter(
    (item) => item.target.IsAchieved === 1 || item.target.Status === "achieved"
  ).length

  const effectiveSelected =
    selectedCadence === "all" || activeList.some((item) => item.cadence === selectedCadence)
      ? selectedCadence
      : "all"

  const visibleList =
    effectiveSelected === "all"
      ? activeList
      : activeList.filter((item) => item.cadence === effectiveSelected)

  return (
    <section className="sales-rep-home-targets-card panel panel-strong">
      <div className="table-panel-header sales-rep-section-header sales-rep-targets-header-compact">
        <div>
          <p className="section-label">Sales Targets</p>
          <div className="sales-rep-targets-title-row">
            <h2>My Active Quotas</h2>
            {!loading && !error && activeList.length > 0 && (
              <span
                className={`sales-rep-targets-progress-chip${achievedCount === activeList.length ? " is-complete" : ""}`}
              >
                {achievedCount}/{activeList.length} achieved
              </span>
            )}
          </div>
        </div>
        <div className="header-actions sales-rep-section-actions">
          <button
            type="button"
            className="secondary-action target-refresh-btn"
            onClick={refresh}
            disabled={loading}
            title="Refresh active targets"
          >
            <RotateCw size={14} className={loading ? "target-spin-icon" : ""} />
            <span>Refresh</span>
          </button>
          <Link className="secondary-action sales-rep-all-link-btn" to="/my-performance">
            <BarChart3 size={14} />
            <span>My Performance</span>
          </Link>
          <Link className="secondary-action sales-rep-all-link-btn" to="/my-targets">
            <span>Full Breakdown</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Calculating your target progress and real-time actuals…" />
      ) : error ? (
        <div className="target-error-card">
          <p className="target-error-card-title">Error loading targets</p>
          <p className="target-error-card-desc">{error}</p>
        </div>
      ) : (
        <>
          {/* Quick Cadence Pill Switcher */}
          {activeList.length > 1 && (
            <div
              className="sales-rep-cadence-pills"
              role="tablist"
              aria-label="Filter active quota cadence"
            >
              <button
                type="button"
                role="tab"
                aria-selected={effectiveSelected === "all"}
                className={`sales-rep-cadence-pill${effectiveSelected === "all" ? " is-active" : ""}`}
                onClick={() => setSelectedCadence("all")}
              >
                All ({activeList.length})
              </button>
              {activeList.map((item) => (
                <button
                  key={item.cadence}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSelected === item.cadence}
                  className={`sales-rep-cadence-pill${effectiveSelected === item.cadence ? " is-active" : ""}`}
                  onClick={() => setSelectedCadence(item.cadence)}
                >
                  <span>{CADENCE_SHORT_LABEL[item.cadence]}</span>
                  <span className="sales-rep-cadence-pill-pct">{item.target.AmountPercentage}%</span>
                </button>
              ))}
            </div>
          )}

          {/* Active Cards Grid */}
          {visibleList.length > 0 ? (
            <div className="my-targets-grid my-targets-grid--compact">
              {visibleList.map((item) => (
                <MyActiveTargetCard
                  key={item.cadence}
                  cadence={item.cadence}
                  title={item.title}
                  target={item.target}
                  variant="compact"
                />
              ))}
            </div>
          ) : (
            <div className="sales-rep-empty-targets-box">
              <div className="sales-rep-empty-icon-wrap">
                <Target size={30} />
              </div>
              <p className="sales-rep-empty-title">No Active Targets Assigned</p>
              <p className="sales-rep-empty-desc">
                Your sales manager has not assigned any active monthly or annual quotas yet.
                Once assigned, your daily, weekly, and monthly quotas will track here in real time.
              </p>
              <Link className="secondary-action" to="/my-targets">
                Check Target History
              </Link>
            </div>
          )}
        </>
      )}
    </section>
  )
}
