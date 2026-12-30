import { AppModal } from "../../../shared/ui/modal/AppModal"
import { useEmployeeFormDialog } from "../hooks/useEmployeeFormDialog"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  HrDepartmentRecord,
  HrDesignationRecord,
  HrEmployeeRecord,
  HrEmployeeStatus,
  HrEmploymentType,
  HrLinkableUser,
} from "../models/hr"

type EmployeeFormDialogProps = {
  isOpen: boolean
  employee: HrEmployeeRecord | null
  branches: BranchRecord[]
  departments: HrDepartmentRecord[]
  designations: HrDesignationRecord[]
  linkableUsers: HrLinkableUser[]
  onClose: () => void
  onSaved: () => void
}

export function EmployeeFormDialog({
  isOpen,
  employee,
  branches,
  departments,
  designations,
  linkableUsers,
  onClose,
  onSaved,
}: EmployeeFormDialogProps) {
  const form = useEmployeeFormDialog({ isOpen, employee, onClose, onSaved })
  const activeDesignations = designations.filter((d) => Number(d.IsActive) === 1 || String(d.Id) === form.designationId)

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={employee ? `Edit ${employee.EmployeeCode} — ${employee.FullName}` : "New Employee"}
    >
      <form className="login-form" onSubmit={form.handleSubmit}>
        <label className="field-label">
          Full Name
          <input className="text-input" value={form.fullName} onChange={(e) => form.setFullName(e.target.value)} required />
        </label>
        <label className="field-label">
          NIC / National ID
          <input className="text-input" value={form.nicOrIdNo} onChange={(e) => form.setNicOrIdNo(e.target.value)} />
        </label>
        <label className="field-label">
          Phone
          <input className="text-input" value={form.phone} onChange={(e) => form.setPhone(e.target.value)} />
        </label>
        <label className="field-label">
          Email
          <input className="text-input" type="email" value={form.email} onChange={(e) => form.setEmail(e.target.value)} />
        </label>
        <label className="field-label">
          Branch
          <select className="text-input" value={form.branchId} onChange={(e) => form.setBranchId(e.target.value)}>
            <option value="">Unassigned</option>
            {branches.map((b) => (
              <option key={b.Id} value={b.Id}>
                {b.BranchName}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Department
          <select className="text-input" value={form.departmentId} onChange={(e) => form.setDepartmentId(e.target.value)}>
            <option value="">Unassigned</option>
            {departments.map((d) => (
              <option key={d.Id} value={d.Id}>
                {d.Name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Designation
          <select
            className="text-input"
            value={form.designationId}
            onChange={(e) => {
              form.setDesignationId(e.target.value)
              if (e.target.value) form.setDesignation("")
            }}
          >
            <option value="">{form.designation ? `Custom: ${form.designation}` : "Unassigned"}</option>
            {activeDesignations.map((d) => (
              <option key={d.Id} value={d.Id}>
                {d.Name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Employment Type
          <select
            className="text-input"
            value={form.employmentType}
            onChange={(e) => form.setEmploymentType(e.target.value as HrEmploymentType)}
          >
            <option value="FULL_TIME">Full Time</option>
            <option value="PROBATION">Probation</option>
            <option value="PART_TIME">Part Time</option>
            <option value="CONTRACT">Contract</option>
            <option value="INTERN">Intern</option>
          </select>
        </label>
        <label className="field-label">
          Status
          <select className="text-input" value={form.status} onChange={(e) => form.setStatus(e.target.value as HrEmployeeStatus)}>
            <option value="ACTIVE">Active</option>
            <option value="ON_LEAVE">On Leave</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="RESIGNED">Resigned</option>
            <option value="TERMINATED">Terminated</option>
          </select>
        </label>
        <label className="field-label">
          Join Date
          <input className="text-input" type="date" value={form.joinDate} onChange={(e) => form.setJoinDate(e.target.value)} required />
        </label>
        <label className="field-label">
          Probation End Date
          <input className="text-input" type="date" value={form.probationEndDate} onChange={(e) => form.setProbationEndDate(e.target.value)} />
        </label>
        <label className="field-label">
          Linked ERP User (optional)
          <select className="text-input" value={form.userId} onChange={(e) => form.setUserId(e.target.value)}>
            <option value="">No ERP login (staff only)</option>
            {linkableUsers
              .filter((u) => !u.LinkedEmployeeId || u.LinkedEmployeeId === employee?.Id)
              .map((u) => (
                <option key={u.Id} value={u.Id}>
                  {u.Username} {u.DisplayName ? `(${u.DisplayName})` : ""}
                </option>
              ))}
          </select>
        </label>
        <label className="field-label">
          Emergency Contact Name
          <input
            className="text-input"
            value={form.emergencyContactName}
            onChange={(e) => form.setEmergencyContactName(e.target.value)}
          />
        </label>
        <label className="field-label">
          Emergency Contact Phone
          <input
            className="text-input"
            value={form.emergencyContactPhone}
            onChange={(e) => form.setEmergencyContactPhone(e.target.value)}
          />
        </label>
        <label className="field-label login-form-full-span">
          Address
          <input className="text-input" value={form.address} onChange={(e) => form.setAddress(e.target.value)} />
        </label>
        <label className="field-label login-form-full-span">
          Notes
          <textarea className="text-input" rows={2} value={form.notes} onChange={(e) => form.setNotes(e.target.value)} />
        </label>

        <div className="form-actions login-form-full-span">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Saving…" : employee ? "Save Changes" : "Add Employee"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
