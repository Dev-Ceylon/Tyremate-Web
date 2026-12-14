import { useCallback, useEffect, useState } from "react"
import { supplierPayablesService } from "../services/supplierPayablesService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { BankDetailRecord } from "../../master-data/bank-details/models/bankDetail"
import type {
  CreateDebitNotePayload,
  RecordSupplierPaymentPayload,
  SupplierBillRecord,
} from "../models/supplierPayables"

export function useSupplierBillDetail(billId: number | null) {
  const { showToast } = useToast()

  const [bill, setBill] = useState<SupplierBillRecord | null>(null)
  const [bankDetails, setBankDetails] = useState<BankDetailRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void window.api.bankDetails
      .getBankDetails()
      .then(setBankDetails)
      .catch(() => {})
  }, [])

  const loadBill = useCallback(async () => {
    if (!billId || !Number.isInteger(billId) || billId <= 0) {
      setError("Invalid supplier bill ID")
      setBill(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await supplierPayablesService.getBillById(billId)
      setBill(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier bill")
    } finally {
      setLoading(false)
    }
  }, [billId])

  useEffect(() => {
    void loadBill()
  }, [loadBill])

  const handleRecordPayment = useCallback(
    async (payload: RecordSupplierPaymentPayload) => {
      setSubmitting(true)
      try {
        const created = await supplierPayablesService.recordPayment(payload)
        await loadBill()
        showToast({
          variant: "success",
          title:
            created.Status === "PENDING"
              ? "Post-Dated Cheque Recorded"
              : "Supplier Payment Recorded",
          message:
            created.Status === "PENDING"
              ? `${created.PaymentNo} logged as Pending PDC until bank clearance.`
              : `${created.PaymentNo} applied to bill balance.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Payment Failed",
          message: err instanceof Error ? err.message : "Failed to record supplier payment",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [loadBill, showToast],
  )

  const handleCreateDebitNote = useCallback(
    async (payload: CreateDebitNotePayload) => {
      setSubmitting(true)
      try {
        const created = await supplierPayablesService.createDebitNote(payload)
        await loadBill()
        showToast({
          variant: "success",
          title: "Debit Note Applied",
          message: `${created.DebitNoteNo} reduced the bill balance.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Debit Note Failed",
          message: err instanceof Error ? err.message : "Failed to apply debit note",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [loadBill, showToast],
  )

  const handleCancelBill = useCallback(
    async (reason: string) => {
      if (!bill) return false
      setSubmitting(true)
      try {
        const updated = await supplierPayablesService.cancelBill(bill.ID, { reason })
        setBill(updated)
        showToast({
          variant: "info",
          title: "Supplier Bill Cancelled",
          message: `${updated.BillNo} has been cancelled.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Cancellation Failed",
          message: err instanceof Error ? err.message : "Failed to cancel supplier bill",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [bill, showToast],
  )

  const handleClearCheque = useCallback(
    async (paymentId: number) => {
      setSubmitting(true)
      try {
        const updated = await supplierPayablesService.clearCheque(paymentId)
        await loadBill()
        showToast({
          variant: "success",
          title: "Cheque Cleared",
          message: `${updated.PaymentNo} marked Cleared and bill balance updated.`,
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
    [loadBill, showToast],
  )

  return {
    bill,
    bankDetails,
    loading,
    submitting,
    error,
    refresh: loadBill,
    handleRecordPayment,
    handleCreateDebitNote,
    handleCancelBill,
    handleClearCheque,
  }
}
