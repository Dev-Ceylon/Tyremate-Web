import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useDesignationSettingsDialog } from "../hooks/useDesignationSettingsDialog"
import type { HrDesignationRecord } from "../models/hr"

type DesignationSettingsDialogProps = {
  isOpen: boolean
  designation: HrDesignationRecord | null
  onClose: () => void
  onSaved: () => void
}

export function DesignationSettingsDialog({
  isOpen,
  designation,
  onClose,
  onSaved,
}: DesignationSettingsDialogProps) {
  const form = useDesignationSettingsDialog({ isOpen, designation, onClose, onSaved })

  return (
    <AppModal isOpen={isOpen} onClose={onClose} title={designation ? "Edit Designation" : "New Designation"}>
      <form className="login-form" onSubmit={form.handleSubmit}>
        <label className="field-label">
          Code
          <input
            className="text-input"
            value={form.code}
            onChange={(e) => form.setCode(e.target.value)}
            required
            placeholder="e.g. TECH"
          />
        </label>
        <label className="field-label">
          Name
          <input
            className="text-input"
            value={form.name}
            onChange={(e) => form.setName(e.target.value)}
            required
            placeholder="e.g. Tyre Technician"
          />
        </label>
        <label className="field-label login-form-full-span">
          Description
          <input className="text-input" value={form.description} onChange={(e) => form.setDescription(e.target.value)} />
        </label>
        <label className="field-label login-form-full-span">
          <span>
            <input type="checkbox" checked={form.isActive} onChange={(e) => form.setIsActive(e.target.checked)} /> Active designation
          </span>
        </label>
        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Saving…" : "Save Designation"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
