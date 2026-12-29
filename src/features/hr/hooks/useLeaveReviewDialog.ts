import { useCallback, useEffect, useState } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrLeaveRequestRecord } from "../models/hr"

type UseLeaveReviewDialogParams = {
  request: HrLeaveRequestRecord | null
  onClose: () => void
  onReviewed: () => void
}

export function useLeaveReviewDialog({ request, onClose, onReviewed }: UseLeaveReviewDialogParams) {
  const { showToast } = useToast()
  const [reviewNote, setReviewNote] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setReviewNote("")
  }, [request])

  const submitDecision = useCallback(
    async (decision: "APPROVED" | "REJECTED") => {
      if (!request) return
      setSubmitting(true)
      try {
        await hrClient.reviewLeaveRequest(request.Id, { decision, reviewNote: reviewNote.trim() || undefined })
        showToast({
          variant: "success",
          title: decision === "APPROVED" ? "Leave approved" : "Leave rejected",
          message: `${request.RequestNo} marked ${decision.toLowerCase()}.`,
        })
        onReviewed()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Review failed",
          message: err instanceof Error ? err.message : "Could not update leave request",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [request, reviewNote, showToast, onReviewed, onClose],
  )

  const handleReject = useCallback(() => {
    void submitDecision("REJECTED")
  }, [submitDecision])

  const handleApprove = useCallback(() => {
    void submitDecision("APPROVED")
  }, [submitDecision])

  return {
    reviewNote,
    setReviewNote,
    submitting,
    handleReject,
    handleApprove,
  }
}
