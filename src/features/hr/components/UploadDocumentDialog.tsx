import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useUploadDocumentDialog } from "../hooks/useUploadDocumentDialog"
import type { HrDocumentType } from "../models/hr"

type UploadDocumentDialogProps = {
  isOpen: boolean
  employeeId: number
  onClose: () => void
  onUploaded: () => void
}

export function UploadDocumentDialog({ isOpen, employeeId, onClose, onUploaded }: UploadDocumentDialogProps) {
  const form = useUploadDocumentDialog({ isOpen, employeeId, onClose, onUploaded })

  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Upload Encrypted Employee Document">
      <form className="login-form" onSubmit={form.handleSubmit}>
        <label className="field-label">
          Document Type
          <select
            className="text-input"
            value={form.docType}
            onChange={(e) => form.setDocType(e.target.value as HrDocumentType)}
          >
            <option value="NIC">NIC / ID Copy</option>
            <option value="APPOINTMENT">Appointment Letter</option>
            <option value="LICENSE">Driving License</option>
            <option value="CERTIFICATE">Certificate</option>
            <option value="MEDICAL">Medical Note</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        <label className="field-label">
          Expiry Date (optional)
          <input
            className="text-input"
            type="date"
            value={form.expiryDate}
            onChange={(e) => form.setExpiryDate(e.target.value)}
          />
        </label>
        <label className="field-label login-form-full-span">
          Title
          <input className="text-input" value={form.title} onChange={(e) => form.setTitle(e.target.value)} required />
        </label>
        <div className="login-form-full-span">
          <button type="button" className="secondary-action" onClick={form.handlePickFile}>
            {form.pickedFile ? `Selected: ${form.pickedFile.fileName}` : "Choose Image or PDF (max 5 MB)"}
          </button>
        </div>
        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting || !form.pickedFile}>
            {form.submitting ? "Encrypting & Uploading…" : "Upload Document"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
