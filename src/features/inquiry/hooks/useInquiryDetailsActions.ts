import { useCallback, useState } from "react"
import type { InquiryRecord } from "../models/inquiry"
import { inquiryService } from "../services/inquiryService"
import type { SoDeliveryRecord } from "../../sales-order/models/delivery"
import { violationService } from "../../violations/services/violationService"
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

type UseInquiryDetailsActionsOptions = {
  inquiry: InquiryRecord | null
  refresh: () => Promise<void>
}

export function useInquiryDetailsActions({
  inquiry,
  refresh,
}: UseInquiryDetailsActionsOptions) {
  const confirm = useConfirm()
  const { showToast } = useToast()
  const [completingDeliveryId, setCompletingDeliveryId] = useState<number | null>(null)

  const handleCompleteDelivery = useCallback(
    async (delivery: SoDeliveryRecord) => {
      if (!inquiry) return
      const ok = await confirm({
        title: "Mark Delivery Complete",
        message: `Confirm Delivery #${delivery.ID} for SO #${delivery.SoID} as completed?`,
        confirmLabel: "Complete Delivery",
      })
      if (!ok) return

      setCompletingDeliveryId(delivery.ID)
      try {
        const result = await inquiryService.completeDelivery(inquiry.InquiryID, delivery.ID)
        showToast({
          variant: "success",
          title: result?.autoCompleted ? "Delivery & order completed" : "Delivery completed",
          message: result?.autoCompleted
            ? `Delivery #${delivery.ID} completed. All items are delivered and payment is settled — Inquiry and SO #${delivery.SoID} are now Completed.`
            : `Delivery #${delivery.ID} has been marked as completed.`,
        })
        await refresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Failed to complete delivery",
          message: err instanceof Error ? err.message : "Unable to mark delivery as completed.",
        })
      } finally {
        setCompletingDeliveryId(null)
      }
    },
    [confirm, inquiry, refresh, showToast],
  )

  const handleApproveViolation = useCallback(
    async (violationId: number, approveNote?: string) => {
      try {
        await violationService.approve(violationId, approveNote)
        showToast({
          variant: "success",
          title: "Deviation approved",
          message: `Policy deviation #${violationId} has been approved.`,
        })
        await refresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Failed to approve deviation",
          message: err instanceof Error ? err.message : "Unable to approve deviation.",
        })
      }
    },
    [refresh, showToast],
  )

  return {
    completingDeliveryId,
    handleCompleteDelivery,
    handleApproveViolation,
  }
}
