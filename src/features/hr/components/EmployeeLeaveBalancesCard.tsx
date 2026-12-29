import { Icons } from "../../../shared/ui/icons/icon"
import type { HrLeaveBalanceRecord } from "../models/hr"

export function EmployeeLeaveBalancesCard({ balances }: { balances: HrLeaveBalanceRecord[] }) {
  const year = new Date().getFullYear()

  return (
    <section className="table-panel panel panel-strong">
      <div className="tm-profile-card-header">
        <div className="tm-profile-card-title-group">
          <span className="tm-profile-card-icon" aria-hidden="true">
            <Icons.Calendar size={18} />
          </span>
          <div>
            <p className="section-label">Time Off ({year})</p>
            <h2>Leave Balances</h2>
          </div>
        </div>
        <span className="opex-kpi-tag">{balances.length} types</span>
      </div>

      {balances.length === 0 ? (
        <p className="hero-text">No leave allocations configured for {year}.</p>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>Allocated</th>
                <th>Used</th>
                <th>Remaining</th>
                <th>Utilization</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => {
                const allocated = Math.max(Number(b.AllocatedDays || 0), 0)
                const remaining = Math.max(Number(b.RemainingDays || 0), 0)
                return (
                  <tr key={b.LeaveTypeId}>
                    <td>
                      <strong>{b.LeaveTypeName}</strong>
                    </td>
                    <td>{b.AllocatedDays}</td>
                    <td>{b.UsedDays}</td>
                    <td>
                      <strong className={remaining === 0 ? "error-text" : ""}>{b.RemainingDays}</strong>
                    </td>
                    <td>
                      <progress
                        className="hr-leave-progress"
                        value={allocated > 0 ? remaining : 0}
                        max={allocated > 0 ? allocated : 1}
                        aria-label={`${b.LeaveTypeName} remaining ${remaining} of ${allocated}`}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
