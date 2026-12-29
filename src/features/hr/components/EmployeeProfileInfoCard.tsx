import { Icons } from "../../../shared/ui/icons/icon"
import type { HrEmployeeRecord } from "../models/hr"

export function EmployeeProfileInfoCard({ employee }: { employee: HrEmployeeRecord }) {
  const emergency = [employee.EmergencyContactName, employee.EmergencyContactPhone].filter(Boolean).join(" • ") || "—"

  return (
    <section className="table-panel panel panel-strong">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.User size={18} />
          </span>
          <div>
            <p className="section-label">Directory Record</p>
            <h2>Profile &amp; Employment Details</h2>
          </div>
        </div>
      </div>

      <div className="opex-details-grid">
        <div className="opex-detail-item">
          <span className="section-label">Status</span>
          <p>{employee.Status.replace(/_/g, " ")}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Employment Type</span>
          <p>{employee.EmploymentType.replace(/_/g, " ")}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Branch</span>
          <p>{employee.BranchName || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Department</span>
          <p>{employee.DepartmentName || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Designation</span>
          <p>{employee.Designation || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Join Date</span>
          <p>{employee.JoinDate}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Probation End</span>
          <p>{employee.ProbationEndDate || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">ERP Login</span>
          <p>{employee.LinkedUsername || "None"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Phone</span>
          <p>{employee.Phone || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Email</span>
          <p>{employee.Email || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">NIC / ID No</span>
          <p>{employee.NicOrIdNo || "—"}</p>
        </div>
        <div className="opex-detail-item">
          <span className="section-label">Emergency Contact</span>
          <p>{emergency}</p>
        </div>
      </div>

      {employee.Address ? (
        <div className="opex-detail-item">
          <span className="section-label">Address</span>
          <p>{employee.Address}</p>
        </div>
      ) : null}
    </section>
  )
}
