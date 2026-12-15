import type {
  SalesRepCalendarOptions,
  SalesRepCalendarResult,
  SalesRepDayActivityOptions,
  SalesRepDayActivityResult,
  SalesRepDrilldownResult,
  SalesRepLeaderboardResult,
  SalesRepPerformanceFilter,
  SalesRepScorecardFilter,
  SalesRepScorecardResult,
} from "../models/salesRepPerformance"

export const salesRepPerformanceClient = {
  getLeaderboard(filters?: SalesRepPerformanceFilter): Promise<SalesRepLeaderboardResult> {
    return window.api.salesRepPerformance.getLeaderboard(filters)
  },

  getRepScorecard(
    repId: number,
    filters?: SalesRepScorecardFilter
  ): Promise<SalesRepScorecardResult> {
    return window.api.salesRepPerformance.getRepScorecard(repId, filters)
  },

  getRepCalendar(
    repId: number,
    options?: SalesRepCalendarOptions
  ): Promise<SalesRepCalendarResult> {
    return window.api.salesRepPerformance.getRepCalendar(repId, options)
  },

  getRepDayActivity(
    repId: number,
    options: SalesRepDayActivityOptions
  ): Promise<SalesRepDayActivityResult> {
    return window.api.salesRepPerformance.getRepDayActivity(repId, options)
  },

  getRepDrilldown(
    repId: number,
    filters?: SalesRepPerformanceFilter
  ): Promise<SalesRepDrilldownResult> {
    return window.api.salesRepPerformance.getRepDrilldown(repId, filters)
  },

  exportLeaderboardCsv(filters?: SalesRepPerformanceFilter) {
    return window.api.salesRepPerformance.exportLeaderboardCsv(filters)
  },

  saveLeaderboardCsv(filters?: SalesRepPerformanceFilter) {
    return window.api.salesRepPerformance.saveLeaderboardCsv(filters)
  },

  getMyScorecard(filters?: SalesRepScorecardFilter): Promise<SalesRepScorecardResult> {
    return window.api.salesRepPerformance.getMyScorecard(filters)
  },

  getMyCalendar(options?: SalesRepCalendarOptions): Promise<SalesRepCalendarResult> {
    return window.api.salesRepPerformance.getMyCalendar(options)
  },

  getMyDayActivity(options: SalesRepDayActivityOptions): Promise<SalesRepDayActivityResult> {
    return window.api.salesRepPerformance.getMyDayActivity(options)
  },

  getMyDrilldown(filters?: SalesRepPerformanceFilter): Promise<SalesRepDrilldownResult> {
    return window.api.salesRepPerformance.getMyDrilldown(filters)
  },
}
