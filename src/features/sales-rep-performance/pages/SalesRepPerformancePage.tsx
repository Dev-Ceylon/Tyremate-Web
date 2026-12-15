"use client"
import React, { useCallback, useMemo } from "react"
import { ArrowLeft, CalendarRange } from "lucide-react"
import { useLocation, useNavigate } from "@/lib/router"
import { useAuthContext } from "@/features/auth/hooks/AuthProvider"
import { LoadingState } from "@/shared/ui/progress"
import type { PerformanceCategory } from "../models/salesRepPerformance"
import { AdminOnlyGuard } from "../components/AdminOnlyGuard"
import { PerformanceSummaryCards } from "../components/PerformanceSummaryCards"
import { PerformanceFiltersBar } from "../components/PerformanceFiltersBar"
import { SalesRepLeaderboardTable } from "../components/SalesRepLeaderboardTable"
import { useSalesRepLeaderboard } from "../hooks/useSalesRepLeaderboard"
import { isAdminOrSuperAdminUser } from "../utils/performanceFormatters"

function parseCategory(raw: string | null): PerformanceCategory {
  if (raw === "tyre" || raw === "battery") return raw
  return "all"
}

function SalesRepPerformanceContent() {
  const { user } = useAuthContext()
  const isAdmin = isAdminOrSuperAdminUser(user)
  const location = useLocation()
  const navigate = useNavigate()

  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search])
  const selectedRepIdParam = queryParams.get("repId")
  const selectedRepId =
    selectedRepIdParam && /^\d+$/.test(selectedRepIdParam) ? Number(selectedRepIdParam) : null

  const initialFrom = queryParams.get("from") || undefined
  const initialTo = queryParams.get("to") || undefined
  const initialCategory = parseCategory(queryParams.get("category"))

  const leaderboard = useSalesRepLeaderboard({
    enabled: isAdmin && selectedRepId === null,
    initialFromDate: initialFrom,
    initialToDate: initialTo,
    initialCategory,
  })

  const handleSelectRep = useCallback(
    (repId: number) => {
      const next = new URLSearchParams()
      next.set("repId", String(repId))
      if (leaderboard.fromDate) next.set("from", leaderboard.fromDate)
      if (leaderboard.toDate) next.set("to", leaderboard.toDate)
      if (leaderboard.category !== "all") next.set("category", leaderboard.category)
      navigate(`/sales-rep-performance?${next.toString()}`)
    },
    [leaderboard.fromDate, leaderboard.toDate, leaderboard.category, navigate]
  )

  const handleBackToLeaderboard = useCallback(() => {
    const next = new URLSearchParams()
    if (initialFrom) next.set("from", initialFrom)
    if (initialTo) next.set("to", initialTo)
    if (initialCategory !== "all") next.set("category", initialCategory)
    const qs = next.toString()
    navigate(qs ? `/sales-rep-performance?${qs}` : "/sales-rep-performance")
  }, [initialFrom, initialTo, initialCategory, navigate])

  if (selectedRepId !== null) {
    return (
      <main className="app-shell tm-admin">
        <section className="page-header panel srp-section-mb">
          <div className="srp-header-row">
            <div>
              <p className="eyebrow">Sales Rep Performance · Individual Scorecard</p>
              <h1>Sales Representative #{selectedRepId}</h1>
              <p className="hero-text">
                Detailed performance charts, interactive activity calendar, and customer drill-downs will be connected here in Phase 4.
              </p>
            </div>
            <div className="srp-header-meta">
              <button
                type="button"
                className="secondary-button"
                onClick={handleBackToLeaderboard}
              >
                <ArrowLeft size={15} /> Back to Leaderboard
              </button>
            </div>
          </div>
        </section>

        <section className="panel srp-detail-placeholder">
          <p className="srp-stat-sub">
            Selected window: <strong>{initialFrom || leaderboard.fromDate}</strong> to{" "}
            <strong>{initialTo || leaderboard.toDate}</strong> · Scope:{" "}
            <strong>{initialCategory}</strong>
          </p>
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell tm-admin">
      {/* Page Header */}
      <section className="page-header panel srp-section-mb">
        <div className="srp-header-row">
          <div>
            <p className="eyebrow">Admin Analytics · Sales Force Intelligence</p>
            <h1>Sales Rep Performance</h1>
            <p className="hero-text">
              Evaluate every sales representative across quota attainment, inquiry conversion,
              collection health, and discount discipline. Restricted to Admin and Super Admin.
            </p>
          </div>
          <div className="srp-header-meta">
            <span className="srp-date-pill">
              <CalendarRange size={14} aria-hidden="true" />
              {leaderboard.fromDate} to {leaderboard.toDate}
            </span>
          </div>
        </div>
      </section>

      {/* Filters Toolbar */}
      <div className="srp-section-mb">
        <PerformanceFiltersBar
          preset={leaderboard.preset}
          fromDate={leaderboard.fromDate}
          toDate={leaderboard.toDate}
          category={leaderboard.category}
          verdictFilter={leaderboard.verdictFilter}
          searchQuery={leaderboard.searchQuery}
          loading={leaderboard.loading}
          onSelectPreset={leaderboard.applyPreset}
          onFromDateChange={leaderboard.setFromDate}
          onToDateChange={leaderboard.setToDate}
          onCategoryChange={leaderboard.setCategory}
          onVerdictFilterChange={leaderboard.setVerdictFilter}
          onSearchQueryChange={leaderboard.setSearchQuery}
          onRefresh={leaderboard.refresh}
        />
      </div>

      {/* Error State */}
      {leaderboard.error && (
        <div className="srp-error-banner srp-section-mb" role="alert">
          <span>{leaderboard.error}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={leaderboard.refresh}
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Cards */}
      {leaderboard.summary && (
        <section className="srp-section-mb" aria-label="Team performance summary">
          <PerformanceSummaryCards
            summary={leaderboard.summary}
            onSelectRep={handleSelectRep}
          />
        </section>
      )}

      {/* Main Content */}
      {leaderboard.loading && !leaderboard.data ? (
        <div className="panel">
          <LoadingState message="Loading sales representative performance…" />
        </div>
      ) : (
        <SalesRepLeaderboardTable
          reps={leaderboard.reps}
          totalRepsCount={leaderboard.totalRepsCount}
          sortKey={leaderboard.sortKey}
          sortDir={leaderboard.sortDir}
          onToggleSort={leaderboard.toggleSort}
          onSelectRep={handleSelectRep}
        />
      )}
    </main>
  )
}

export default function SalesRepPerformancePage() {
  return (
    <AdminOnlyGuard>
      <SalesRepPerformanceContent />
    </AdminOnlyGuard>
  )
}
