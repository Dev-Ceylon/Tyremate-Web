import { useCallback, useEffect, useRef, useState } from "react"
import { stockTransferService } from "../services/stockTransferService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  StockTransferCategory,
  StockTransferRecord,
  StockTransferStatus,
  StockTransferSummary,
} from "../models/stockTransfer"

export function useStockTransfers() {
  const { showToast } = useToast()
  const [category, setCategory] = useState<StockTransferCategory | "all">("all")
  const [status, setStatus] = useState<StockTransferStatus | "all">("all")
  const [branchId, setBranchId] = useState<number | "">("")
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search, 250)

  const [transfers, setTransfers] = useState<StockTransferRecord[]>([])
  const [summary, setSummary] = useState<StockTransferSummary | null>(null)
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
      const stats = await stockTransferService.getSummary({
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
      const list = await stockTransferService.getAll({
        category,
        status,
        branchId: branchId === "" ? null : Number(branchId),
        search: debouncedSearch,
      })
      if (seq === seqRef.current) {
        setTransfers(list)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load stock transfers")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [category, status, branchId, debouncedSearch])

  useEffect(() => {
    void loadList()
  }, [loadList])

  const refresh = useCallback(async () => {
    await Promise.all([loadList(), loadSummary()])
  }, [loadList, loadSummary])

  const handleExportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await stockTransferService.saveCsv({
        category,
        status,
        branchId: branchId === "" ? null : Number(branchId),
        search,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "Stock Transfers Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export stock transfers CSV",
      })
    } finally {
      setIsExporting(false)
    }
  }, [category, status, branchId, search, showToast])

  return {
    category,
    setCategory,
    status,
    setStatus,
    branchId,
    setBranchId,
    search,
    setSearch,
    transfers,
    summary,
    branches,
    loading,
    error,
    refresh,
    isExporting,
    handleExportCsv,
  }
}
