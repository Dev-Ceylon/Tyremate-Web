import { useCallback, useMemo, useState } from "react"
import { useLocation, useNavigate } from "@/lib/router"
import { useAuthContext } from "@/features/auth/hooks/AuthProvider"
import { useToast } from "@/shared/ui/toast/ToastProvider"
import type { PerformanceCategory } from "../models/salesRepPerformance"
import { salesRepPerformanceClient } from "../services/salesRepPerformanceClient"
import { isAdminOrSuperAdminUser } from "../utils/performanceFormatters"
import { useSalesRepLeaderboard } from "./useSalesRepLeaderboard"

function parseCategory(raw: string | null): PerformanceCategory {
  if (raw === "tyre" || raw === "battery") return raw
  return "all"
}

export function useSalesRepPerformancePage() {
  const { user } = useAuthContext()
  const { showToast } = useToast()
  const isAdmin = isAdminOrSuperAdminUser(user)
  const location = useLocation()
  const navigate = useNavigate()
  const [exportingCsv, setExportingCsv] = useState(false)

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

  const handleExportCsv = useCallback(async () => {
    setExportingCsv(true)
    try {
      const res = await salesRepPerformanceClient.saveLeaderboardCsv({
        fromDate: leaderboard.fromDate,
        toDate: leaderboard.toDate,
        category: leaderboard.category,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "CSV exported",
          message: `Downloaded ${res.filePath || "sales-rep-performance.csv"}.`,
        })
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to export leaderboard CSV"
      showToast({
        variant: "error",
        title: "Export failed",
        message,
      })
    } finally {
      setExportingCsv(false)
    }
  }, [leaderboard.fromDate, leaderboard.toDate, leaderboard.category, showToast])

  return {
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
  }
}
