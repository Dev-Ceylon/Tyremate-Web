import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useDepartmentSettingsDialog } from "../hooks/useDepartmentSettingsDialog"
import type { HrDepartmentRecord } from "../models/hr"

type DepartmentSettingsDialogProps = {
  isOpen: boolean
  department: HrDepartmentRecord | null
  onClose: () => void
  onSaved: () => void
}

export function DepartmentSettingsDialog({ isOpen, department, onClose, onSaved }: DepartmentSettingsDialogProps) {
  const form = useDepartmentSettingsDialog({ isOpen, department, onClose, onSaved })

  return (
    <AppModal isOpen={isOpen} onClose={onClose} title={department ? "Edit Department" : "New Department"}>
      <form className="login-form" onSubmit={form.handleSubmit}>
        <label className="field-label">
          Code
          <input
            className="text-input"
            value={form.code}
            onChange={(e) => form.setCode(e.target.value)}
            required
            placeholder="e.g. ALIGN"
          />
        </label>
        <label className="field-label">
          Name
          <input
            className="text-input"
            value={form.name}
            onChange={(e) => form.setName(e.target.value)}
            required
            placeholder="e.g. Wheel Alignment"
          />
        </label>
        <label className="field-label login-form-full-span">
          Description
          <input className="text-input" value={form.description} onChange={(e) => form.setDescription(e.target.value)} />
        </label>
        <label className="field-label login-form-full-span">
          <span>
            <input type="checkbox" checked={form.isActive} onChange={(e) => form.setIsActive(e.target.checked)} /> Active department
          </span>
        </label>
        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Saving…" : "Save Department"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
