import { useCallback, useEffect, useRef, useState } from "react"
import { stockAdjustmentService } from "../services/stockAdjustmentService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  StockAdjustmentCategory,
  StockAdjustmentReasonCode,
  StockAdjustmentRecord,
  StockAdjustmentStatus,
  StockAdjustmentSummary,
} from "../models/stockAdjustment"

export function useStockAdjustments() {
  const { showToast } = useToast()
  const [category, setCategory] = useState<StockAdjustmentCategory | "all">("all")
  const [status, setStatus] = useState<StockAdjustmentStatus | "all">("all")
  const [reasonCode, setReasonCode] = useState<StockAdjustmentReasonCode | "all">("all")
  const [branchId, setBranchId] = useState<number | "">("")
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search, 250)

  const [adjustments, setAdjustments] = useState<StockAdjustmentRecord[]>([])
  const [summary, setSummary] = useState<StockAdjustmentSummary | null>(null)
  const [branches, setBranches] = useState<BranchRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const seqRef = useRef(0)
  const summarySeqRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    void window.api.branches
      .getBranches()
      .then((rows) => {
        if (!cancelled) setBranches(rows)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const loadSummary = useCallback(async () => {
    const seq = ++summarySeqRef.current
    try {
      const stats = await stockAdjustmentService.getSummary({
        category,
        branchId: branchId === "" ? null : Number(branchId),
      })
      if (seq === summarySeqRef.current) {
        setSummary(stats)
      }
    } catch {
      // Non-fatal: table still loads
    }
  }, [category, branchId])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  const loadList = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const list = await stockAdjustmentService.getAll({
        category,
        status,
        reasonCode,
        branchId: branchId === "" ? null : Number(branchId),
        search: debouncedSearch,
      })
      if (seq === seqRef.current) {
        setAdjustments(list)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load stock adjustments")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [category, status, reasonCode, branchId, debouncedSearch])

  useEffect(() => {
    void loadList()
  }, [loadList])

  const refresh = useCallback(async () => {
    await Promise.all([loadList(), loadSummary()])
  }, [loadList, loadSummary])

  const handleExportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await stockAdjustmentService.saveCsv({
        category,
        status,
        reasonCode,
        branchId: branchId === "" ? null : Number(branchId),
        search,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "Stock Adjustments Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export stock adjustments CSV",
      })
    } finally {
      setIsExporting(false)
    }
  }, [category, status, reasonCode, branchId, search, showToast])

  return {
    category,
    setCategory,
    status,
    setStatus,
    reasonCode,
    setReasonCode,
    branchId,
    setBranchId,
    search,
    setSearch,
    adjustments,
    summary,
    branches,
    loading,
    error,
    refresh,
    isExporting,
    handleExportCsv,
  }
}
