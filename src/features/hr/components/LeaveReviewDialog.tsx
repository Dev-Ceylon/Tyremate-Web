import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useLeaveReviewDialog } from "../hooks/useLeaveReviewDialog"
import type { HrLeaveRequestRecord } from "../models/hr"

type LeaveReviewDialogProps = {
  request: HrLeaveRequestRecord | null
  onClose: () => void
  onReviewed: () => void
}

export function LeaveReviewDialog({ request, onClose, onReviewed }: LeaveReviewDialogProps) {
  const review = useLeaveReviewDialog({ request, onClose, onReviewed })

  return (
    <AppModal
      isOpen={Boolean(request)}
      onClose={onClose}
      title={request ? `Review ${request.RequestNo}` : "Review Leave"}
    >
      {request ? (
        <div className="login-form">
          <div className="login-form-full-span">
            <p className="hero-text">
              <strong>{request.EmployeeName}</strong> ({request.EmployeeCode}) requested{" "}
              <strong>{request.Days}</strong> day(s) of <strong>{request.LeaveTypeName}</strong>
              {" "}({request.FromDate} to {request.ToDate}).
            </p>
            <p className="hero-text">Reason: {request.Reason}</p>
          </div>
          <label className="field-label login-form-full-span">
            Review Note (optional)
            <textarea
              className="text-input"
              rows={2}
              value={review.reviewNote}
              onChange={(e) => review.setReviewNote(e.target.value)}
            />
          </label>
          <div className="form-actions login-form-full-span">
            <button type="button" className="secondary-action" onClick={onClose} disabled={review.submitting}>
              Cancel
            </button>
            <button
              type="button"
              className="danger-action"
              onClick={review.handleReject}
              disabled={review.submitting}
            >
              Reject
            </button>
            <button
              type="button"
              className="primary-action"
              onClick={review.handleApprove}
              disabled={review.submitting}
            >
              Approve
            </button>
          </div>
        </div>
      ) : null}
    </AppModal>
  )
}
