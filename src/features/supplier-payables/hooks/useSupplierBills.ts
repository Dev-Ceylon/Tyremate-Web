import { useCallback, useEffect, useRef, useState } from "react"
import { supplierPayablesService } from "../services/supplierPayablesService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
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
  const debouncedSearch = useDebouncedValue(search, 250)

  const [bills, setBills] = useState<SupplierBillRecord[]>([])
  const [summary, setSummary] = useState<SupplierBillSummary | null>(null)
  const [unbilledGrns, setUnbilledGrns] = useState<UnbilledGoodsReceiptSummary[]>([])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const seqRef = useRef(0)
  const summarySeqRef = useRef(0)
  const unbilledSeqRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    void window.api.suppliers
      .getSuppliers()
      .then((rows) => {
        if (!cancelled) setSuppliers(rows)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const loadSummary = useCallback(async () => {
    const seq = ++summarySeqRef.current
    const sid = supplierId === "" ? null : Number(supplierId)
    try {
      const stats = await supplierPayablesService.getBillSummary({
        category,
        supplierId: sid,
      })
      if (seq === summarySeqRef.current) {
        setSummary(stats)
      }
    } catch {
      // Non-fatal
    }
  }, [category, supplierId])

  const loadUnbilledGrns = useCallback(async () => {
    const seq = ++unbilledSeqRef.current
    const sid = supplierId === "" ? null : Number(supplierId)
    try {
      const unbilled = await supplierPayablesService.getUnbilledGrns({
        supplierId: sid,
      })
      if (seq === unbilledSeqRef.current) {
        setUnbilledGrns(unbilled)
      }
    } catch {
      // Non-fatal
    }
  }, [supplierId])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  useEffect(() => {
    void loadUnbilledGrns()
  }, [loadUnbilledGrns])

  const loadBills = useCallback(async () => {
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const sid = supplierId === "" ? null : Number(supplierId)
      const list = await supplierPayablesService.getBills({
        status,
        category,
        supplierId: sid,
        search: debouncedSearch,
      })
      if (seq === seqRef.current) {
        setBills(list)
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
  }, [status, category, supplierId, debouncedSearch])

  useEffect(() => {
    void loadBills()
  }, [loadBills])

  const refresh = useCallback(async () => {
    await Promise.all([loadBills(), loadSummary(), loadUnbilledGrns()])
  }, [loadBills, loadSummary, loadUnbilledGrns])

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
    refresh,
    isExporting,
    handleExportCsv,
  }
}
