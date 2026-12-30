import { lazy, Suspense, useCallback, useEffect, useState } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { LoadingState } from "../../../shared/ui/progress"
import { PaginationBar } from "../../../shared/ui/pagination/PaginationBar"
import { hrClient } from "../services/hrClient"
import { useHrLeaves } from "../hooks/useHrLeaves"
import { LeaveRequestsTable } from "../components/LeaveRequestsTable"
import type { HrEmployeeRecord, HrLeaveBalanceRecord } from "../models/hr"

const LeaveRequestDialog = lazy(() =>
  import("../components/LeaveRequestDialog").then((m) => ({ default: m.LeaveRequestDialog })),
)

export default function MyLeavePage() {
  const { hasPermission } = useAuthorization()
  const canRequest = hasPermission("hr.leave.request")

  const [myEmployee, setMyEmployee] = useState<HrEmployeeRecord | null>(null)
  const [balances, setBalances] = useState<HrLeaveBalanceRecord[]>([])
  const [profileLoading, setProfileLoading] = useState<boolean>(true)
  const [refreshTick, setRefreshTick] = useState<number>(0)

  const handleMutated = useCallback(() => {
    setRefreshTick((t) => t + 1)
  }, [])

  useEffect(() => {
    if (!canRequest) {
      setProfileLoading(false)
      return
    }
    let cancelled = false
    setProfileLoading(true)
    hrClient
      .getMyEmployee()
      .then(async (emp) => {
        if (cancelled) return
        setMyEmployee(emp)
        if (emp) {
          const bal = await hrClient.getLeaveBalances({ employeeId: emp.Id, year: new Date().getFullYear() })
          if (!cancelled) setBalances(bal)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setProfileLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [canRequest, refreshTick])

  const leaves = useHrLeaves(Boolean(canRequest && myEmployee), myEmployee?.Id ?? null, handleMutated)

  const handleOpenRequest = useCallback(() => {
    leaves.setRequestModalOpen(true)
  }, [leaves])

  const handleCloseRequest = useCallback(() => {
    leaves.setRequestModalOpen(false)
  }, [leaves])

  if (!canRequest) {
    return (
      <main className="app-shell">
        <section className="info-panel panel panel-strong">
          <h1>Access Restricted</h1>
          <p className="hero-text">You do not have permission to view or submit leave requests.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">People &amp; HR</p>
          <h1>My Leave</h1>
          <p className="hero-text">View your annual leave balances and submit or track leave requests.</p>
        </div>
        {myEmployee && (
          <button type="button" className="primary-action" onClick={handleOpenRequest}>
            + Request Leave
          </button>
        )}
      </section>

      {profileLoading ? (
        <LoadingState message="Loading your leave profile…" />
      ) : !myEmployee ? (
        <section className="info-panel panel panel-strong">
          <h2>Account Not Linked</h2>
          <p className="hero-text">
            Your ERP user account is not linked to an HR Employee profile yet. Ask an Admin to link your user in People &amp; HR.
          </p>
        </section>
      ) : (
        <>
          <section className="catalog-kpi-strip">
            {balances.map((b) => (
              <article key={b.LeaveTypeId} className="panel catalog-kpi-card">
                <span className="catalog-kpi-label">{b.LeaveTypeName}</span>
                <strong className="catalog-kpi-value">{b.RemainingDays} days left</strong>
                <small className="hero-text">
                  Used {b.UsedDays} / {b.AllocatedDays}
                </small>
              </article>
            ))}
          </section>

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">History</p>
                <h2>My Leave Requests</h2>
              </div>
            </div>
            {leaves.loading ? (
              <LoadingState message="Loading requests…" />
            ) : (
              <>
                <LeaveRequestsTable
                  requests={leaves.requests}
                  canApprove={false}
                  onReview={() => {}}
                  onCancel={(id) => void leaves.handleCancelRequest(id)}
                />
                <PaginationBar
                  itemCount={leaves.requests.length}
                  totalCount={leaves.totalCount}
                  page={leaves.page}
                  limit={leaves.limit}
                  totalPages={leaves.totalPages}
                  itemLabel="requests"
                  onPageChange={leaves.setPage}
                  onLimitChange={leaves.setLimit}
                />
              </>
            )}
          </section>

          <Suspense fallback={null}>
            {leaves.isRequestModalOpen && (
              <LeaveRequestDialog
                isOpen={leaves.isRequestModalOpen}
                leaveTypes={leaves.leaveTypes}
                fixedEmployeeId={myEmployee.Id}
                onClose={handleCloseRequest}
                onCreated={leaves.triggerRefresh}
              />
            )}
          </Suspense>
        </>
      )}
    </main>
  )
}
