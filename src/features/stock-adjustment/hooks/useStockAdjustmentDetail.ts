import { useCallback, useEffect, useState } from "react"
import { stockAdjustmentService } from "../services/stockAdjustmentService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { StockAdjustmentRecord } from "../models/stockAdjustment"

export function useStockAdjustmentDetail(adjustmentId: number | null) {
  const { showToast } = useToast()

  const [adjustment, setAdjustment] = useState<StockAdjustmentRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadAdjustment = useCallback(async () => {
    if (!adjustmentId || !Number.isInteger(adjustmentId) || adjustmentId <= 0) {
      setError("Invalid stock adjustment ID")
      setAdjustment(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const data = await stockAdjustmentService.getById(adjustmentId)
      setAdjustment(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stock adjustment")
    } finally {
      setLoading(false)
    }
  }, [adjustmentId])

  useEffect(() => {
    void loadAdjustment()
  }, [loadAdjustment])

  const handleApprove = useCallback(
    async (reviewNote?: string) => {
      if (!adjustment) return false
      setSubmitting(true)
      try {
        const updated = await stockAdjustmentService.approve(adjustment.ID, {
          reviewNote: reviewNote || null,
        })
        setAdjustment(updated)
        showToast({
          variant: "success",
          title: "Stock Adjustment Approved",
          message: `${updated.AdjustmentNo} approved and applied to live inventory.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Approval Failed",
          message: err instanceof Error ? err.message : "Failed to approve stock adjustment",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [adjustment, showToast],
  )

  const handleReject = useCallback(
    async (reviewNote: string) => {
      if (!adjustment) return false
      setSubmitting(true)
      try {
        const updated = await stockAdjustmentService.reject(adjustment.ID, {
          reviewNote,
        })
        setAdjustment(updated)
        showToast({
          variant: "info",
          title: "Stock Adjustment Rejected",
          message: `${updated.AdjustmentNo} rejected. Inventory quantities were not changed.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Rejection Failed",
          message: err instanceof Error ? err.message : "Failed to reject stock adjustment",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [adjustment, showToast],
  )

  return {
    adjustment,
    loading,
    submitting,
    error,
    refresh: loadAdjustment,
    handleApprove,
    handleReject,
  }
}
