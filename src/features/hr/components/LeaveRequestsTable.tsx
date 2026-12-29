import type { HrLeaveRequestRecord } from "../models/hr"

type LeaveRequestsTableProps = {
  requests: HrLeaveRequestRecord[]
  canApprove: boolean
  onReview: (req: HrLeaveRequestRecord) => void
  onCancel: (id: number) => void
}

function leaveBadgeClass(status: HrLeaveRequestRecord["Status"]): string {
  switch (status) {
    case "APPROVED":
      return "status-badge status-badge--ok"
    case "PENDING":
      return "status-badge status-badge--warn"
    case "REJECTED":
      return "status-badge status-badge--danger"
    default:
      return "status-badge"
  }
}

export function LeaveRequestsTable({ requests, canApprove, onReview, onCancel }: LeaveRequestsTableProps) {
  if (requests.length === 0) {
    return <p className="hero-text">No leave requests match the current filters.</p>
  }

  return (
    <div className="table-scroll table-scroll-wide">
      <table className="product-table">
        <thead>
          <tr>
            <th>Request #</th>
            <th>Employee</th>
            <th>Leave Type</th>
            <th>Dates</th>
            <th>Days</th>
            <th>Reason</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((req) => (
            <tr key={req.Id}>
              <td>
                <strong>{req.RequestNo}</strong>
              </td>
              <td>
                <div>{req.EmployeeName}</div>
                <small className="hero-text">{req.EmployeeCode}</small>
              </td>
              <td>{req.LeaveTypeName}</td>
              <td>
                {req.FromDate === req.ToDate ? req.FromDate : `${req.FromDate} → ${req.ToDate}`}
              </td>
              <td>{req.Days}</td>
              <td>{req.Reason}</td>
              <td>
                <span className={leaveBadgeClass(req.Status)}>{req.Status}</span>
              </td>
              <td>
                <div className="table-actions">
                  {req.Status === "PENDING" && canApprove && (
                    <button
                      type="button"
                      className="primary-action table-action"
                      onClick={() => onReview(req)}
                    >
                      Review
                    </button>
                  )}
                  {req.Status === "PENDING" && (
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onCancel(req.Id)}
                    >
                      Cancel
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
