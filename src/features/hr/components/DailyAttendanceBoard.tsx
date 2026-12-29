import type { BranchRecord } from "../../master-data/branches/models/branch"
import type { HrAttendanceStatus, HrDailyAttendanceRow } from "../models/hr"
import { LoadingState } from "../../../shared/ui/progress"

type DailyAttendanceBoardProps = {
  attendanceDate: string
  branchId: string
  branches: BranchRecord[]
  rows: HrDailyAttendanceRow[]
  loading: boolean
  saving: boolean
  error: string | null
  canMark: boolean
  onDateChange: (val: string) => void
  onBranchChange: (val: string) => void
  onRowChange: (
    employeeId: number,
    patch: Partial<Pick<HrDailyAttendanceRow, "Status" | "CheckInTime" | "CheckOutTime" | "Notes">>,
  ) => void
  onMarkUnmarkedPresent: () => void
  onSaveAll: () => void
}

const ATTENDANCE_STATUSES: HrAttendanceStatus[] = [
  "PRESENT",
  "LATE",
  "HALF_DAY",
  "ABSENT",
  "ON_LEAVE",
  "HOLIDAY",
]

export function DailyAttendanceBoard({
  attendanceDate,
  branchId,
  branches,
  rows,
  loading,
  saving,
  error,
  canMark,
  onDateChange,
  onBranchChange,
  onRowChange,
  onMarkUnmarkedPresent,
  onSaveAll,
}: DailyAttendanceBoardProps) {
  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Attendance Register</p>
          <h2>Daily Attendance</h2>
        </div>
        {canMark && (
          <div className="header-actions">
            <button type="button" className="secondary-action" onClick={onMarkUnmarkedPresent} disabled={saving || loading}>
              Mark Unmarked Present
            </button>
            <button type="button" className="primary-action" onClick={onSaveAll} disabled={saving || loading}>
              {saving ? "Saving…" : "Save Attendance"}
            </button>
          </div>
        )}
      </div>

      <div className="table-filter-controls">
        <label className="table-filter-field">
          <span className="filter-field-label">Date</span>
          <input
            type="date"
            className="text-input"
            value={attendanceDate}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </label>
        <label className="table-filter-field">
          <span className="filter-field-label">Branch</span>
          <select className="text-input" value={branchId} onChange={(e) => onBranchChange(e.target.value)}>
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.Id} value={b.Id}>
                {b.BranchName}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading ? (
        <LoadingState message="Loading attendance register…" />
      ) : error ? (
        <p className="hero-text error-text">{error}</p>
      ) : rows.length === 0 ? (
        <p className="hero-text">No active employees found for this branch.</p>
      ) : (
        <div className="table-scroll table-scroll-wide">
          <table className="product-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Branch / Dept</th>
                <th>Status</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.EmployeeId}>
                  <td>
                    <strong>{row.EmployeeCode}</strong> — {row.FullName}
                    {row.Designation ? <div><small className="hero-text">{row.Designation}</small></div> : null}
                  </td>
                  <td>
                    {[row.BranchName, row.DepartmentName].filter(Boolean).join(" • ") || "—"}
                  </td>
                  <td>
                    <select
                      className="text-input"
                      aria-label={`Status for ${row.FullName}`}
                      value={row.Status}
                      disabled={!canMark}
                      onChange={(e) => onRowChange(row.EmployeeId, { Status: e.target.value as HrAttendanceStatus | "" })}
                    >
                      <option value="">— Unmarked —</option>
                      {ATTENDANCE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="time"
                      className="text-input"
                      aria-label={`Check in for ${row.FullName}`}
                      value={row.CheckInTime || ""}
                      disabled={!canMark}
                      onChange={(e) => onRowChange(row.EmployeeId, { CheckInTime: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="time"
                      className="text-input"
                      aria-label={`Check out for ${row.FullName}`}
                      value={row.CheckOutTime || ""}
                      disabled={!canMark}
                      onChange={(e) => onRowChange(row.EmployeeId, { CheckOutTime: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="text-input"
                      aria-label={`Notes for ${row.FullName}`}
                      value={row.Notes || ""}
                      disabled={!canMark}
                      placeholder="Optional note"
                      onChange={(e) => onRowChange(row.EmployeeId, { Notes: e.target.value })}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
