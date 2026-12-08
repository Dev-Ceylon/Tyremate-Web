import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { supplierPayablesService } from "../services/supplierPayablesService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type {
  SupplierPaymentMethod,
  SupplierPaymentRecord,
  SupplierPaymentStatus,
} from "../models/supplierPayables"

export function useSupplierPayments() {
  const { showToast } = useToast()
  const [status, setStatus] = useState<SupplierPaymentStatus | "all">("all")
  const [paymentMethod, setPaymentMethod] = useState<SupplierPaymentMethod | "all">("all")
  const [supplierId, setSupplierId] = useState<number | "">("")
  const [search, setSearch] = useState("")

  const [payments, setPayments] = useState<SupplierPaymentRecord[]>([])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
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
      const rows = await supplierPayablesService.getPayments({
        status,
        paymentMethod,
        supplierId: supplierId === "" ? null : Number(supplierId),
        search,
      })
      if (seq === seqRef.current) {
        setPayments(rows)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load supplier payments")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [status, paymentMethod, supplierId, search])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData()
    }, search ? 150 : 0)
    return () => clearTimeout(timer)
  }, [loadData, search])

  const stats = useMemo(() => {
    let pendingPdcCount = 0
    let pendingPdcTotal = 0
    let clearedCount = 0
    let clearedTotal = 0
    let reversedCount = 0
    for (const p of payments) {
      if (p.Status === "PENDING") {
        pendingPdcCount += 1
        pendingPdcTotal += p.Amount
      } else if (p.Status === "CLEARED") {
        clearedCount += 1
        clearedTotal += p.Amount
      } else {
        reversedCount += 1
      }
    }
    return {
      totalCount: payments.length,
      pendingPdcCount,
      pendingPdcTotal: Math.round(pendingPdcTotal * 100) / 100,
      clearedCount,
      clearedTotal: Math.round(clearedTotal * 100) / 100,
      reversedCount,
    }
  }, [payments])

  const handleClearCheque = useCallback(
    async (paymentId: number) => {
      setSubmitting(true)
      try {
        const updated = await supplierPayablesService.clearCheque(paymentId)
        await loadData()
        showToast({
          variant: "success",
          title: "Cheque Cleared",
          message: `${updated.PaymentNo} marked Cleared and allocated bills updated.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Clearance Failed",
          message: err instanceof Error ? err.message : "Failed to clear cheque",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [loadData, showToast],
  )

  const handleBounceOrCancel = useCallback(
    async (paymentId: number, targetStatus: "BOUNCED" | "CANCELLED", reason: string) => {
      setSubmitting(true)
      try {
        const updated = await supplierPayablesService.bounceOrCancelPayment(paymentId, {
          status: targetStatus,
          reason,
        })
        await loadData()
        showToast({
          variant: "info",
          title: targetStatus === "BOUNCED" ? "Cheque Marked Bounced" : "Payment Cancelled",
          message: `${updated.PaymentNo} updated and affected bill balances reopened.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Update Failed",
          message: err instanceof Error ? err.message : "Failed to update payment",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [loadData, showToast],
  )

  const handleExportCsv = useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await supplierPayablesService.savePaymentsCsv({
        status,
        paymentMethod,
        supplierId: supplierId === "" ? null : Number(supplierId),
        search,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "Supplier Payments Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export supplier payments CSV",
      })
    } finally {
      setIsExporting(false)
    }
  }, [status, paymentMethod, supplierId, search, showToast])

  return {
    status,
    setStatus,
    paymentMethod,
    setPaymentMethod,
    supplierId,
    setSupplierId,
    search,
    setSearch,
    payments,
    suppliers,
    stats,
    loading,
    submitting,
    error,
    refresh: loadData,
    handleClearCheque,
    handleBounceOrCancel,
    isExporting,
    handleExportCsv,
  }
}
