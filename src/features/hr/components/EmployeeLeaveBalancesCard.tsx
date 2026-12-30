import { Icons } from "../../../shared/ui/icons/icon"
import type { HrLeaveBalanceRecord } from "../models/hr"

export function EmployeeLeaveBalancesCard({ balances }: { balances: HrLeaveBalanceRecord[] }) {
  const year = new Date().getFullYear()

  return (
    <section className="table-panel panel panel-strong hr-emp-card">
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
        <div className="hr-empty-state">
          <Icons.Calendar size={24} />
          <p>No leave allocations configured for {year}.</p>
        </div>
      ) : (
        <div className="hr-leave-card-grid">
          {balances.map((b) => {
            const allocated = Math.max(Number(b.AllocatedDays || 0), 0)
            const remaining = Math.max(Number(b.RemainingDays || 0), 0)
            const ratio = allocated > 0 ? remaining / allocated : 0
            const pillClass =
              remaining === 0
                ? "status-badge status-badge--danger"
                : ratio <= 0.25
                  ? "status-badge status-badge--warn"
                  : "status-badge status-badge--ok"

            return (
              <article key={b.LeaveTypeId} className="hr-leave-balance-tile">
                <div className="hr-leave-balance-head">
                  <strong>{b.LeaveTypeName}</strong>
                  <span className={pillClass}>{remaining} left</span>
                </div>
                <progress
                  className="hr-leave-progress hr-leave-progress--full"
                  value={allocated > 0 ? remaining : 0}
                  max={allocated > 0 ? allocated : 1}
                  aria-label={`${b.LeaveTypeName} remaining ${remaining} of ${allocated}`}
                />
                <div className="hr-leave-balance-meta">
                  <span>Allocated: {b.AllocatedDays}d</span>
                  <span>Used: {b.UsedDays}d</span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
