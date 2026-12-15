"use client"
import React from "react"
import { LoadingState } from "@/shared/ui/progress"
import type { PerformanceCategory } from "../models/salesRepPerformance"
import { type ScorecardMode, useSalesRepScorecard } from "../hooks/useSalesRepScorecard"
import { RepScorecardHeader } from "./RepScorecardHeader"
import { RepKpiGrid } from "./RepKpiGrid"
import { RepScorePillarsCard } from "./RepScorePillarsCard"
import { RepPerformanceCharts } from "./RepPerformanceCharts"
import { RepPerformanceCalendar } from "./RepPerformanceCalendar"
import { RepDrilldownTabs } from "./RepDrilldownTabs"

interface RepScorecardViewProps {
  mode?: ScorecardMode
  repId?: number
  enabled: boolean
  initialFromDate?: string
  initialToDate?: string
  initialCategory?: PerformanceCategory
  onBack?: () => void
}

export function RepScorecardView({
  mode = "admin",
  repId,
  enabled,
  initialFromDate,
  initialToDate,
  initialCategory = "all",
  onBack,
}: RepScorecardViewProps) {
  const state = useSalesRepScorecard({
    mode,
    repId,
    enabled,
    initialFromDate,
    initialToDate,
    initialCategory,
  })

  return (
    <main className="app-shell tm-admin">
      <RepScorecardHeader
        mode={mode}
        repId={repId}
        scorecard={state.scorecard}
        preset={state.preset}
        fromDate={state.fromDate}
        toDate={state.toDate}
        category={state.category}
        interval={state.interval}
        loading={state.scorecardLoading || state.calendarLoading}
        onBack={onBack}
        onSelectPreset={state.applyPreset}
        onFromDateChange={state.setFromDate}
        onToDateChange={state.setToDate}
        onCategoryChange={state.setCategory}
        onIntervalChange={state.setInterval}
        onRefresh={state.refreshAll}
      />

      {state.scorecardError && (
        <div className="srp-error-banner srp-section-mb" role="alert">
          <span>{state.scorecardError}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={state.refreshAll}
          >
            Retry
          </button>
        </div>
      )}

      {state.scorecardLoading && !state.scorecard ? (
        <div className="panel srp-section-mb">
          <LoadingState message="Loading sales representative scorecard…" />
        </div>
      ) : state.scorecard ? (
        <>
          <section className="srp-section-mb" aria-label="Individual performance KPIs">
            <RepKpiGrid kpis={state.scorecard.kpis} />
          </section>

          <div className="srp-section-mb">
            <RepScorePillarsCard scoring={state.scorecard.scoring} />
          </div>

          <div className="srp-section-mb">
            <RepPerformanceCharts
              timeSeries={state.scorecard.timeSeries}
              interval={state.interval}
              categorySplit={state.scorecard.categorySplit}
              paymentSplit={state.scorecard.paymentSplit}
              historicalQuotas={state.scorecard.historicalQuotas}
              onIntervalChange={state.setInterval}
            />
          </div>
        </>
      ) : null}

      <div className="srp-section-mb">
        <RepPerformanceCalendar
          calendar={state.calendar}
          calYear={state.calYear}
          calMonth={state.calMonth}
          loading={state.calendarLoading}
          error={state.calendarError}
          selectedDate={state.selectedDate}
          dayActivity={state.dayActivity}
          dayLoading={state.dayLoading}
          dayError={state.dayError}
          onPrevMonth={state.prevMonth}
          onNextMonth={state.nextMonth}
          onGoToCurrentMonth={state.goToCurrentMonth}
          onSelectDate={state.selectDay}
          onClearSelectedDate={state.clearSelectedDay}
        />
      </div>

      <div className="srp-section-mb">
        <RepDrilldownTabs
          drilldown={state.drilldown}
          loading={state.drilldownLoading}
          error={state.drilldownError}
        />
      </div>
    </main>
  )
}
