import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useLeaveRequestDialog } from "../hooks/useLeaveRequestDialog"
import type { HrEmployeeRecord, HrLeaveTypeRecord } from "../models/hr"

type LeaveRequestDialogProps = {
  isOpen: boolean
  leaveTypes: HrLeaveTypeRecord[]
  employees?: HrEmployeeRecord[]
  fixedEmployeeId?: number | null
  onClose: () => void
  onCreated: () => void
}

export function LeaveRequestDialog({
  isOpen,
  leaveTypes,
  employees = [],
  fixedEmployeeId = null,
  onClose,
  onCreated,
}: LeaveRequestDialogProps) {
  const form = useLeaveRequestDialog({ isOpen, leaveTypes, employees, fixedEmployeeId, onClose, onCreated })

  return (
    <AppModal isOpen={isOpen} onClose={onClose} title="Request Leave">
      <form className="login-form" onSubmit={form.handleSubmit}>
        {!fixedEmployeeId && employees.length > 0 && (
          <label className="field-label login-form-full-span">
            Employee
            <select
              className="text-input"
              value={form.employeeId}
              onChange={(e) => form.setEmployeeId(e.target.value)}
              required
            >
              <option value="">Select employee</option>
              {employees.map((emp) => (
                <option key={emp.Id} value={emp.Id}>
                  {emp.EmployeeCode} — {emp.FullName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field-label login-form-full-span">
          Leave Type
          <select
            className="text-input"
            value={form.leaveTypeId}
            onChange={(e) => form.setLeaveTypeId(e.target.value)}
            required
          >
            {leaveTypes.map((lt) => (
              <option key={lt.Id} value={lt.Id}>
                {lt.Name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          From Date
          <input
            className="text-input"
            type="date"
            value={form.fromDate}
            onChange={(e) => form.setFromDate(e.target.value)}
            required
          />
        </label>
        <label className="field-label">
          To Date
          <input
            className="text-input"
            type="date"
            value={form.isHalfDay ? form.fromDate : form.toDate}
            disabled={form.isHalfDay}
            onChange={(e) => form.setToDate(e.target.value)}
            required
          />
        </label>
        <label className="field-label login-form-full-span">
          <span>
            <input
              type="checkbox"
              checked={form.isHalfDay}
              onChange={(e) => form.setIsHalfDay(e.target.checked)}
            />{" "}
            Half-day leave (0.5 day)
          </span>
        </label>
        <label className="field-label login-form-full-span">
          Reason
          <textarea
            className="text-input"
            rows={3}
            value={form.reason}
            onChange={(e) => form.setReason(e.target.value)}
            required
          />
        </label>
        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Submitting…" : "Submit Request"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
