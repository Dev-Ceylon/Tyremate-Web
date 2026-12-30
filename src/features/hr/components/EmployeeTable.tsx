import type { HrEmployeeRecord } from "../models/hr"

type EmployeeTableProps = {
  employees: HrEmployeeRecord[]
  canManage: boolean
  onView: (employee: HrEmployeeRecord) => void
  onEdit: (employee: HrEmployeeRecord) => void
}

function statusBadgeClass(status: HrEmployeeRecord["Status"]): string {
  switch (status) {
    case "ACTIVE":
      return "status-badge status-badge--ok"
    case "ON_LEAVE":
      return "status-badge status-badge--info"
    case "SUSPENDED":
      return "status-badge status-badge--warn"
    default:
      return "status-badge status-badge--danger"
  }
}

export function EmployeeTable({ employees, canManage, onView, onEdit }: EmployeeTableProps) {
  if (employees.length === 0) {
    return <p className="hero-text">No employees match the current filters.</p>
  }

  return (
    <div className="table-scroll table-scroll-wide">
      <table className="product-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Employee</th>
            <th>Branch</th>
            <th>Department</th>
            <th>Designation</th>
            <th>Type</th>
            <th>Status</th>
            <th>Join Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {employees.map((emp) => (
            <tr key={emp.Id}>
              <td>
                <strong>{emp.EmployeeCode}</strong>
              </td>
              <td>
                <div>{emp.FullName}</div>
                {emp.Phone ? <small className="hero-text">{emp.Phone}</small> : null}
              </td>
              <td>{emp.BranchName || "—"}</td>
              <td>{emp.DepartmentName || "—"}</td>
              <td>{emp.Designation || "—"}</td>
              <td>{emp.EmploymentType.replace(/_/g, " ")}</td>
              <td>
                <span className={statusBadgeClass(emp.Status)}>{emp.Status.replace(/_/g, " ")}</span>
              </td>
              <td>{emp.JoinDate}</td>
              <td>
                <div className="table-actions">
                  <button
                    type="button"
                    className="secondary-action table-action"
                    onClick={() => onView(emp)}
                  >
                    View
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onEdit(emp)}
                    >
                      Edit
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
