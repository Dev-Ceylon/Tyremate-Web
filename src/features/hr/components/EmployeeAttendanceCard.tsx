import { Icons } from "../../../shared/ui/icons/icon"
import type { HrAttendanceHistoryRow } from "../models/hr"
import { getAttendanceBadgeClass } from "../utils/hrDisplay"

export function EmployeeAttendanceCard({ attendance }: { attendance: HrAttendanceHistoryRow[] }) {
  return (
    <section className="table-panel panel panel-strong">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.Check size={18} />
          </span>
          <div>
            <p className="section-label">Recent Logs</p>
            <h2>Attendance History</h2>
          </div>
        </div>
        <span className="opex-kpi-tag">{attendance.length} logs</span>
      </div>

      {attendance.length === 0 ? (
        <p className="hero-text">No attendance records logged yet.</p>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Status</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map((a) => (
                <tr key={a.Id}>
                  <td>
                    <strong>{a.AttendanceDate}</strong>
                  </td>
                  <td>
                    <span className={getAttendanceBadgeClass(a.Status)}>{a.Status.replace(/_/g, " ")}</span>
                  </td>
                  <td>{a.CheckInTime || "—"}</td>
                  <td>{a.CheckOutTime || "—"}</td>
                  <td>{a.Notes || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
