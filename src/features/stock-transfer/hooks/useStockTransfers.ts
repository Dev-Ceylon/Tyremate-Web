import { useCallback, useEffect, useRef, useState } from "react"
import { stockTransferService } from "../services/stockTransferService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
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

  const [transfers, setTransfers] = useState<StockTransferRecord[]>([])
  const [summary, setSummary] = useState<StockTransferSummary | null>(null)
  const [branches, setBranches] = useState<BranchRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const seqRef = useRef(0)

  useEffect(() => {
    void window.api.branches
      .getBranches()
      .then(setBranches)
      .catch(() => {})
  }, [])

  const loadData = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const filters = {
        category,
        status,
        branchId: branchId === "" ? null : Number(branchId),
        search,
      }
      const [list, stats] = await Promise.all([
        stockTransferService.getAll(filters),
        stockTransferService.getSummary({
          category,
          branchId: branchId === "" ? null : Number(branchId),
        }),
      ])
      if (seq === seqRef.current) {
        setTransfers(list)
        setSummary(stats)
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
  }, [category, status, branchId, search])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData()
    }, search ? 150 : 0)
    return () => clearTimeout(timer)
  }, [loadData, search])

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
    refresh: loadData,
    isExporting,
    handleExportCsv,
  }
}
