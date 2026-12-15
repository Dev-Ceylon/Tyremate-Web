import { useCallback, useEffect, useMemo, useState } from "react"
import { salesRepPerformanceClient } from "../services/salesRepPerformanceClient"
import type {
  PerformanceCategory,
  PerformanceVerdict,
  SalesRepLeaderboardResult,
  SalesRepLeaderboardRow,
} from "../models/salesRepPerformance"
import {
  type DateRangePreset,
  getPresetDateRange,
} from "../utils/performanceFormatters"

export type LeaderboardSortKey =
  | "score"
  | "approvedRevenue"
  | "attainmentPct"
  | "pendingInquiryAmount"
  | "conversionRate"
  | "collectionRate"
  | "discountViolations"

export interface UseSalesRepLeaderboardOptions {
  enabled: boolean
  initialFromDate?: string
  initialToDate?: string
  initialCategory?: PerformanceCategory
}

export function useSalesRepLeaderboard({
  enabled,
  initialFromDate,
  initialToDate,
  initialCategory = "all",
}: UseSalesRepLeaderboardOptions) {
  const defaultRange = useMemo(() => getPresetDateRange("this_month"), [])
  const hasInitialRange = Boolean(initialFromDate && initialToDate)

  const [preset, setPreset] = useState<DateRangePreset>(
    hasInitialRange ? "custom" : "this_month"
  )
  const [fromDate, setFromDate] = useState<string>(initialFromDate || defaultRange.fromDate)
  const [toDate, setToDate] = useState<string>(initialToDate || defaultRange.toDate)
  const [category, setCategory] = useState<PerformanceCategory>(initialCategory)
  const [verdictFilter, setVerdictFilter] = useState<PerformanceVerdict | "all">("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [sortKey, setSortKey] = useState<LeaderboardSortKey>("approvedRevenue")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")

  const [data, setData] = useState<SalesRepLeaderboardResult | null>(null)
  const [loading, setLoading] = useState<boolean>(enabled)
  const [error, setError] = useState<string | null>(null)

  const applyPreset = useCallback((nextPreset: DateRangePreset) => {
    setPreset(nextPreset)
    if (nextPreset !== "custom") {
      const range = getPresetDateRange(nextPreset)
      setFromDate(range.fromDate)
      setToDate(range.toDate)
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

  const toggleSort = useCallback(
    (key: LeaderboardSortKey) => {
      if (sortKey === key) {
        setSortDir((prev) => (prev === "desc" ? "asc" : "desc"))
      } else {
        setSortKey(key)
        setSortDir("desc")
      }
    },
    [sortKey]
  )

  const fetchLeaderboard = useCallback(async () => {
    if (!enabled) {
      setLoading(false)
      return
    }
    if (!fromDate || !toDate || fromDate > toDate) {
      setError("Please select a valid date range where From Date is on or before To Date.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const result = await salesRepPerformanceClient.getLeaderboard({
        fromDate,
        toDate,
        category,
      })
      setData(result)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load sales rep performance"
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [enabled, fromDate, toDate, category])

  useEffect(() => {
    void fetchLeaderboard()
  }, [fetchLeaderboard])

  const filteredReps = useMemo<SalesRepLeaderboardRow[]>(() => {
    const source = data?.reps ?? []
    const q = searchQuery.trim().toLowerCase()

    const filtered = source.filter((rep) => {
      if (verdictFilter !== "all" && rep.verdict !== verdictFilter) return false
      if (q) {
        const hay = `${rep.displayName} ${rep.username}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    const sorted = [...filtered].sort((a, b) => {
      const delta = (a[sortKey] ?? 0) - (b[sortKey] ?? 0)
      if (delta !== 0) return sortDir === "desc" ? -delta : delta
      return b.score - a.score || b.approvedRevenue - a.approvedRevenue
    })

    return sorted
  }, [data, searchQuery, verdictFilter, sortKey, sortDir])

  return {
    data,
    reps: filteredReps,
    totalRepsCount: data?.reps.length ?? 0,
    summary: data?.summary ?? null,
    loading,
    error,
    preset,
    fromDate,
    toDate,
    category,
    verdictFilter,
    searchQuery,
    sortKey,
    sortDir,
    applyPreset,
    setFromDate: updateFromDate,
    setToDate: updateToDate,
    setCategory,
    setVerdictFilter,
    setSearchQuery,
    toggleSort,
    refresh: fetchLeaderboard,
  }
}
