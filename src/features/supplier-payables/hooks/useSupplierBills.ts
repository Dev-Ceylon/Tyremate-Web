import { useCallback, useEffect, useRef, useState } from "react"
import { supplierPayablesService } from "../services/supplierPayablesService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type {
  SupplierBillCategory,
  SupplierBillRecord,
  SupplierBillStatus,
  SupplierBillSummary,
  UnbilledGoodsReceiptSummary,
} from "../models/supplierPayables"

export type BillStatusFilter = SupplierBillStatus | "OVERDUE" | "all"

export function useSupplierBills() {
  const { showToast } = useToast()
  const [status, setStatus] = useState<BillStatusFilter>("all")
  const [category, setCategory] = useState<SupplierBillCategory | "all">("all")
  const [supplierId, setSupplierId] = useState<number | "">("")
  const [search, setSearch] = useState("")

  const [bills, setBills] = useState<SupplierBillRecord[]>([])
  const [summary, setSummary] = useState<SupplierBillSummary | null>(null)
  const [unbilledGrns, setUnbilledGrns] = useState<UnbilledGoodsReceiptSummary[]>([])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const seqRef = useRef(0)

  useEffect(() => {
    void window.api.suppliers
      .getSuppliers()
      .then(setSuppliers)
      .catch(() => {})
  }, [])

  const loadData = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const sid = supplierId === "" ? null : Number(supplierId)
      const [list, stats, unbilled] = await Promise.all([
        supplierPayablesService.getBills({
          status,
          category,
          supplierId: sid,
          search,
        }),
        supplierPayablesService.getBillSummary({
          category,
          supplierId: sid,
        }),
        supplierPayablesService.getUnbilledGrns({
          supplierId: sid,
        }),
      ])
      if (seq === seqRef.current) {
        setBills(list)
        setSummary(stats)
        setUnbilledGrns(unbilled)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load supplier bills")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [status, category, supplierId, search])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData()
    }, search ? 150 : 0)
    return () => clearTimeout(timer)
  }, [loadData, search])

  const handleExportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await supplierPayablesService.saveBillsCsv({
        status,
        category,
        supplierId: supplierId === "" ? null : Number(supplierId),
        search,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "Supplier Bills Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export supplier bills CSV",
      })
    } finally {
      setIsExporting(false)
    }
  }, [status, category, supplierId, search, showToast])

  return {
    status,
    setStatus,
    category,
    setCategory,
    supplierId,
    setSupplierId,
    search,
    setSearch,
    bills,
    summary,
    unbilledGrns,
    suppliers,
    loading,
    error,
    refresh: loadData,
    isExporting,
    handleExportCsv,
  }
}
