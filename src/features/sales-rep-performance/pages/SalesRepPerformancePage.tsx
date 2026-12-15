"use client"
import React from "react"
import { CalendarRange } from "lucide-react"
import { LoadingState } from "@/shared/ui/progress"
import { AdminOnlyGuard } from "../components/AdminOnlyGuard"
import { PerformanceSummaryCards } from "../components/PerformanceSummaryCards"
import { PerformanceFiltersBar } from "../components/PerformanceFiltersBar"
import { SalesRepLeaderboardTable } from "../components/SalesRepLeaderboardTable"
import { RepScorecardView } from "../components/RepScorecardView"
import { useSalesRepPerformancePage } from "../hooks/useSalesRepPerformancePage"

function SalesRepPerformanceContent() {
  const {
    isAdmin,
    selectedRepId,
    initialFrom,
    initialTo,
    initialCategory,
    leaderboard,
    exportingCsv,
    handleSelectRep,
    handleBackToLeaderboard,
    handleExportCsv,
  } = useSalesRepPerformancePage()

  if (selectedRepId !== null) {
    return (
      <RepScorecardView
        repId={selectedRepId}
        enabled={isAdmin}
        initialFromDate={initialFrom}
        initialToDate={initialTo}
        initialCategory={initialCategory}
        onBack={handleBackToLeaderboard}
      />
    )
  }

  return (
    <main className="app-shell tm-admin">
      {/* Page Header */}
      <section className="page-header panel srp-hero-panel srp-section-mb">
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
          exporting={exportingCsv}
          onSelectPreset={leaderboard.applyPreset}
          onFromDateChange={leaderboard.setFromDate}
          onToDateChange={leaderboard.setToDate}
          onCategoryChange={leaderboard.setCategory}
          onVerdictFilterChange={leaderboard.setVerdictFilter}
          onSearchQueryChange={leaderboard.setSearchQuery}
          onRefresh={leaderboard.refresh}
          onExportCsv={handleExportCsv}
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
