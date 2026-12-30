import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useAddLifecycleEventDialog } from "../hooks/useAddLifecycleEventDialog"
import type { HrEventType } from "../models/hr"

type AddLifecycleEventDialogProps = {
  isOpen: boolean
  employeeId: number
  onClose: () => void
  onAdded: () => void
}

export function AddLifecycleEventDialog({ isOpen, employeeId, onClose, onAdded }: AddLifecycleEventDialogProps) {
  const form = useAddLifecycleEventDialog({ isOpen, employeeId, onClose, onAdded })

  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Add HR Lifecycle Event">
      <form className="login-form" onSubmit={form.handleSubmit}>
        <label className="field-label">
          Event Type
          <select
            className="text-input"
            value={form.eventType}
            onChange={(e) => form.setEventType(e.target.value as HrEventType)}
          >
            <option value="CONFIRMED">Probation Confirmed</option>
            <option value="PROMOTION">Promotion / Role Change</option>
            <option value="BRANCH_TRANSFER">Branch Transfer</option>
            <option value="COMMENDATION">Commendation</option>
            <option value="WARNING">Warning / Disciplinary</option>
            <option value="NOTE">HR Note</option>
          </select>
        </label>
        <label className="field-label">
          Date
          <input
            className="text-input"
            type="date"
            value={form.eventDate}
            onChange={(e) => form.setEventDate(e.target.value)}
            required
          />
        </label>
        <label className="field-label login-form-full-span">
          Title
          <input className="text-input" value={form.title} onChange={(e) => form.setTitle(e.target.value)} required />
        </label>
        <label className="field-label login-form-full-span">
          Details
          <textarea className="text-input" rows={3} value={form.details} onChange={(e) => form.setDetails(e.target.value)} />
        </label>
        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Saving…" : "Save Event"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
