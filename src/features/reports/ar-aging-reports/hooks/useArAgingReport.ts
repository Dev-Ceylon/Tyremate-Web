import { useCallback, useEffect, useRef, useState } from "react"
import { arAgingReportClient } from "../services/arAgingReportClient"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import type {
  ArAgingBucketFilter,
  ArAgingReportResult,
  ArAgingSortColumn,
} from "../models/arAgingReport"

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

export function useArAgingReport() {
  const { showToast } = useToast()
  const [asOfDate, setAsOfDate] = useState<string>(getLocalToday)
  const [search, setSearch] = useState<string>("")
  const [bucket, setBucket] = useState<ArAgingBucketFilter>("all")
  const [onlyOverdue, setOnlyOverdue] = useState<boolean>(false)
  const [onlyCreditHold, setOnlyCreditHold] = useState<boolean>(false)
  const [sortBy, setSortBy] = useState<ArAgingSortColumn>("totalOverdue")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")

  const [report, setReport] = useState<ArAgingReportResult | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState<boolean>(false)
  const seqRef = useRef(0)

  const fetchReport = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const data = await arAgingReportClient.getArAging({
        asOfDate,
        search,
        bucket,
        onlyOverdue,
        onlyCreditHold,
        sortBy,
        sortOrder,
      })
      if (seq === seqRef.current) {
        setReport(data)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load AR aging report")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [asOfDate, search, bucket, onlyOverdue, onlyCreditHold, sortBy, sortOrder])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchReport()
    }, search ? 150 : 0)
    return () => clearTimeout(timer)
  }, [fetchReport, search])

  const handleSort = useCallback(
    (column: ArAgingSortColumn) => {
      if (sortBy === column) {
        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
      } else {
        setSortBy(column)
        setSortOrder(column === "customerName" ? "asc" : "desc")
      }
    },
    [sortBy],
  )

  const exportCsv = useCallback(
    async (type: "summary" | "detailed") => {
      setIsExporting(true)
      try {
        const res = await arAgingReportClient.saveCsv({
          type,
          asOfDate,
          search,
          bucket,
          onlyOverdue,
          onlyCreditHold,
          sortBy,
          sortOrder,
        })
        if (res.success && res.filePath) {
          showToast({
            variant: "success",
            title: "AR Aging CSV Exported",
            message: `Saved ${res.filePath}`,
          })
        }
      } catch (err) {
        showToast({
          variant: "error",
          title: "Export Failed",
          message: err instanceof Error ? err.message : "Failed to export AR aging CSV",
        })
      } finally {
        setIsExporting(false)
      }
    },
    [asOfDate, search, bucket, onlyOverdue, onlyCreditHold, sortBy, sortOrder, showToast],
  )

  return {
    asOfDate,
    setAsOfDate,
    search,
    setSearch,
    bucket,
    setBucket,
    onlyOverdue,
    setOnlyOverdue,
    onlyCreditHold,
    setOnlyCreditHold,
    sortBy,
    sortOrder,
    handleSort,
    report,
    loading,
    error,
    refresh: fetchReport,
    isExporting,
    exportCsv,
  }
}
