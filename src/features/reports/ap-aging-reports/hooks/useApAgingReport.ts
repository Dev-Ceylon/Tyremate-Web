import { useCallback, useEffect, useRef, useState } from "react"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import { apAgingReportClient } from "../services/apAgingReportClient"
import type {
  ApAgingBucketKey,
  ApAgingReportResult,
} from "../models/apAgingReport"

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

export type ApAgingBucketFilter = ApAgingBucketKey | "all" | "overdue"
export type ApAgingSortBy = "totalOverdue" | "totalPayable" | "maxDaysPastDue" | "supplierName"

export function useApAgingReport() {
  const { showToast } = useToast()
  const [asOfDate, setAsOfDate] = useState<string>(getLocalToday)
  const [search, setSearch] = useState("")
  const [bucket, setBucket] = useState<ApAgingBucketFilter>("all")
  const [category, setCategory] = useState<"all" | "tyre" | "battery" | "general">("all")
  const [onlyOverdue, setOnlyOverdue] = useState(false)
  const [sortBy, setSortBy] = useState<ApAgingSortBy>("totalOverdue")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")

  const [report, setReport] = useState<ApAgingReportResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const seqRef = useRef(0)

  const loadReport = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const data = await apAgingReportClient.getApAging({
        asOfDate,
        search,
        bucket,
        category,
        onlyOverdue,
        sortBy,
        sortOrder,
      })
      if (seq === seqRef.current) {
        setReport(data)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load AP aging report")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [asOfDate, search, bucket, category, onlyOverdue, sortBy, sortOrder])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadReport()
    }, search ? 150 : 0)
    return () => clearTimeout(timer)
  }, [loadReport, search])

  const handleSort = useCallback((nextSortBy: ApAgingSortBy) => {
    setSortBy((prev) => {
      if (prev === nextSortBy) {
        setSortOrder((ord) => (ord === "asc" ? "desc" : "asc"))
        return prev
      }
      setSortOrder("desc")
      return nextSortBy
    })
  }, [])

  const exportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await apAgingReportClient.saveApAgingCsv({
        asOfDate,
        search,
        bucket,
        category,
        onlyOverdue,
        sortBy,
        sortOrder,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "AP Aging Report Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export AP aging CSV",
      })
    } finally {
      setIsExporting(false)
    }
  }, [asOfDate, search, bucket, category, onlyOverdue, sortBy, sortOrder, showToast])

  return {
    asOfDate,
    setAsOfDate,
    search,
    setSearch,
    bucket,
    setBucket,
    category,
    setCategory,
    onlyOverdue,
    setOnlyOverdue,
    sortBy,
    sortOrder,
    handleSort,
    report,
    loading,
    error,
    refresh: loadReport,
    isExporting,
    exportCsv,
  }
}
