import { useMemo } from "react"
import { Icons } from "../../../shared/ui/icons/icon"
import type { HrAttendanceHistoryRow } from "../models/hr"
import { getAttendanceBadgeClass } from "../utils/hrDisplay"

export function EmployeeAttendanceCard({ attendance }: { attendance: HrAttendanceHistoryRow[] }) {
  const counts = useMemo(() => {
    let present = 0
    let late = 0
    let leave = 0
    let absent = 0
    for (const row of attendance) {
      if (row.Status === "PRESENT") present += 1
      else if (row.Status === "LATE" || row.Status === "HALF_DAY") late += 1
      else if (row.Status === "ON_LEAVE") leave += 1
      else absent += 1
    }
    return { present, late, leave, absent }
  }, [attendance])

  return (
    <section className="table-panel panel panel-strong hr-emp-card">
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
        <div className="hr-att-chips">
          <span className="status-badge status-badge--ok">Present: {counts.present}</span>
          <span className="status-badge status-badge--warn">Late/Half: {counts.late}</span>
          <span className="status-badge status-badge--info">Leave: {counts.leave}</span>
          <span className="status-badge status-badge--danger">Absent: {counts.absent}</span>
        </div>
      </div>

      {attendance.length === 0 ? (
        <div className="hr-empty-state">
          <Icons.Check size={24} />
          <p>No attendance records logged yet.</p>
        </div>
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
