import { useCallback, useEffect, useMemo, useState } from "react"
import { salesRepPerformanceClient } from "../services/salesRepPerformanceClient"
import type {
  PerformanceCategory,
  PerformanceInterval,
  SalesRepCalendarResult,
  SalesRepDayActivityResult,
  SalesRepDrilldownResult,
  SalesRepScorecardResult,
} from "../models/salesRepPerformance"
import {
  type DateRangePreset,
  getPresetDateRange,
} from "../utils/performanceFormatters"

export interface UseSalesRepScorecardOptions {
  repId: number
  enabled: boolean
  initialFromDate?: string
  initialToDate?: string
  initialCategory?: PerformanceCategory
}

function parseInitialYearMonth(dateStr?: string): { year: number; month: number } {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m] = dateStr.split("-").map(Number)
    if (y >= 2000 && m >= 1 && m <= 12) return { year: y, month: m }
  }
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function useSalesRepScorecard({
  repId,
  enabled,
  initialFromDate,
  initialToDate,
  initialCategory = "all",
}: UseSalesRepScorecardOptions) {
  const defaultRange = useMemo(() => getPresetDateRange("this_month"), [])
  const hasInitialRange = Boolean(initialFromDate && initialToDate)

  const [preset, setPreset] = useState<DateRangePreset>(
    hasInitialRange ? "custom" : "this_month"
  )
  const [fromDate, setFromDate] = useState<string>(initialFromDate || defaultRange.fromDate)
  const [toDate, setToDate] = useState<string>(initialToDate || defaultRange.toDate)
  const [category, setCategory] = useState<PerformanceCategory>(initialCategory)
  const [interval, setInterval] = useState<PerformanceInterval>("day")

  const initialYm = useMemo(() => parseInitialYearMonth(initialFromDate), [initialFromDate])
  const [calYear, setCalYear] = useState<number>(initialYm.year)
  const [calMonth, setCalMonth] = useState<number>(initialYm.month)

  const [scorecard, setScorecard] = useState<SalesRepScorecardResult | null>(null)
  const [scorecardLoading, setScorecardLoading] = useState<boolean>(enabled)
  const [scorecardError, setScorecardError] = useState<string | null>(null)

  const [calendar, setCalendar] = useState<SalesRepCalendarResult | null>(null)
  const [calendarLoading, setCalendarLoading] = useState<boolean>(enabled)
  const [calendarError, setCalendarError] = useState<string | null>(null)

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [dayActivity, setDayActivity] = useState<SalesRepDayActivityResult | null>(null)
  const [dayLoading, setDayLoading] = useState<boolean>(false)
  const [dayError, setDayError] = useState<string | null>(null)

  const [drilldown, setDrilldown] = useState<SalesRepDrilldownResult | null>(null)
  const [drilldownLoading, setDrilldownLoading] = useState<boolean>(enabled)
  const [drilldownError, setDrilldownError] = useState<string | null>(null)

  const applyPreset = useCallback((nextPreset: DateRangePreset) => {
    setPreset(nextPreset)
    if (nextPreset !== "custom") {
      const range = getPresetDateRange(nextPreset)
      setFromDate(range.fromDate)
      setToDate(range.toDate)
      if (nextPreset === "this_year") {
        setInterval("month")
      } else if (nextPreset === "this_quarter") {
        setInterval("week")
      } else {
        setInterval("day")
      }
    }
  }, [])

  const updateFromDate = useCallback((value: string) => {
    setPreset("custom")
    setFromDate(value)
  }, [])

  const updateToDate = useCallback((value: string) => {
    setPreset("custom")
    setToDate(value)
  }, [])

  const fetchScorecard = useCallback(async () => {
    if (!enabled || !repId) {
      setScorecardLoading(false)
      return
    }
    if (!fromDate || !toDate || fromDate > toDate) {
      setScorecardError("Please select a valid date range where From Date is on or before To Date.")
      setScorecardLoading(false)
      return
    }

    setScorecardLoading(true)
    setScorecardError(null)
    try {
      const result = await salesRepPerformanceClient.getRepScorecard(repId, {
        fromDate,
        toDate,
        category,
        interval,
      })
      setScorecard(result)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load sales rep scorecard"
      setScorecardError(message)
    } finally {
      setScorecardLoading(false)
    }
  }, [enabled, repId, fromDate, toDate, category, interval])

  const fetchCalendar = useCallback(async () => {
    if (!enabled || !repId) {
      setCalendarLoading(false)
      return
    }

    setCalendarLoading(true)
    setCalendarError(null)
    try {
      const result = await salesRepPerformanceClient.getRepCalendar(repId, {
        year: calYear,
        month: calMonth,
        category,
      })
      setCalendar(result)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load performance calendar"
      setCalendarError(message)
    } finally {
      setCalendarLoading(false)
    }
  }, [enabled, repId, calYear, calMonth, category])

  const fetchDayActivity = useCallback(
    async (date: string) => {
      if (!enabled || !repId) return
      setSelectedDate(date)
      setDayLoading(true)
      setDayError(null)
      try {
        const result = await salesRepPerformanceClient.getRepDayActivity(repId, {
          date,
          category,
        })
        setDayActivity(result)
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to load day activity"
        setDayError(message)
      } finally {
        setDayLoading(false)
      }
    },
    [enabled, repId, category]
  )

  const fetchDrilldown = useCallback(async () => {
    if (!enabled || !repId || !fromDate || !toDate || fromDate > toDate) {
      setDrilldownLoading(false)
      return
    }

    setDrilldownLoading(true)
    setDrilldownError(null)
    try {
      const result = await salesRepPerformanceClient.getRepDrilldown(repId, {
        fromDate,
        toDate,
        category,
      })
      setDrilldown(result)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load drill-down records"
      setDrilldownError(message)
    } finally {
      setDrilldownLoading(false)
    }
  }, [enabled, repId, fromDate, toDate, category])

  const clearSelectedDay = useCallback(() => {
    setSelectedDate(null)
    setDayActivity(null)
    setDayError(null)
  }, [])

  const prevMonth = useCallback(() => {
    setSelectedDate(null)
    setDayActivity(null)
    setCalMonth((m) => {
      if (m === 1) {
        setCalYear((y) => y - 1)
        return 12
      }
      return m - 1
    })
  }, [])

  const nextMonth = useCallback(() => {
    setSelectedDate(null)
    setDayActivity(null)
    setCalMonth((m) => {
      if (m === 12) {
        setCalYear((y) => y + 1)
        return 1
      }
      return m + 1
    })
  }, [])

  const goToCurrentMonth = useCallback(() => {
    const now = new Date()
    setSelectedDate(null)
    setDayActivity(null)
    setCalYear(now.getFullYear())
    setCalMonth(now.getMonth() + 1)
  }, [])

  useEffect(() => {
    void fetchScorecard()
  }, [fetchScorecard])

  useEffect(() => {
    void fetchCalendar()
  }, [fetchCalendar])

  useEffect(() => {
    void fetchDrilldown()
  }, [fetchDrilldown])

  useEffect(() => {
    if (selectedDate) {
      void fetchDayActivity(selectedDate)
    }
  }, [category, selectedDate, fetchDayActivity])

  const refreshAll = useCallback(async () => {
    await Promise.all([
      fetchScorecard(),
      fetchCalendar(),
      fetchDrilldown(),
      selectedDate ? fetchDayActivity(selectedDate) : Promise.resolve(),
    ])
  }, [fetchScorecard, fetchCalendar, fetchDrilldown, selectedDate, fetchDayActivity])

  return {
    preset,
    fromDate,
    toDate,
    category,
    interval,
    applyPreset,
    setFromDate: updateFromDate,
    setToDate: updateToDate,
    setCategory,
    setInterval,
    scorecard,
    scorecardLoading,
    scorecardError,
    calYear,
    calMonth,
    calendar,
    calendarLoading,
    calendarError,
    prevMonth,
    nextMonth,
    goToCurrentMonth,
    selectedDate,
    dayActivity,
    dayLoading,
    dayError,
    selectDay: fetchDayActivity,
    clearSelectedDay,
    drilldown,
    drilldownLoading,
    drilldownError,
    refreshAll,
  }
}
