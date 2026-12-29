import { lazy, Suspense, useCallback } from "react"
import { useNavigate } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import { PaginationBar } from "../../../shared/ui/pagination/PaginationBar"
import { useHrWorkspace, type HrWorkspaceTab } from "../hooks/useHrWorkspace"
import { useHrAttendance } from "../hooks/useHrAttendance"
import { useHrLeaves } from "../hooks/useHrLeaves"
import { HrKpiStrip } from "../components/HrKpiStrip"
import { EmployeeTable } from "../components/EmployeeTable"
import { DailyAttendanceBoard } from "../components/DailyAttendanceBoard"
import { LeaveRequestsTable } from "../components/LeaveRequestsTable"
import type { HrEmployeeRecord, HrEmployeeStatus, HrLeaveStatus } from "../models/hr"

const EmployeeFormDialog = lazy(() =>
  import("../components/EmployeeFormDialog").then((m) => ({ default: m.EmployeeFormDialog })),
)
const DepartmentSettingsDialog = lazy(() =>
  import("../components/DepartmentSettingsDialog").then((m) => ({ default: m.DepartmentSettingsDialog })),
)
const LeaveRequestDialog = lazy(() =>
  import("../components/LeaveRequestDialog").then((m) => ({ default: m.LeaveRequestDialog })),
)
const LeaveReviewDialog = lazy(() =>
  import("../components/LeaveReviewDialog").then((m) => ({ default: m.LeaveReviewDialog })),
)

const WORKSPACE_TABS: { key: HrWorkspaceTab; label: string }[] = [
  { key: "employees", label: "Employees" },
  { key: "attendance", label: "Daily Attendance" },
  { key: "leaves", label: "Leave Requests" },
  { key: "departments", label: "Departments" },
]

export default function HrWorkspacePage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const canView = hasPermission("hr.view")
  const canManage = hasPermission("hr.manage")
  const canMarkAttendance = hasPermission("hr.attendance")
  const canApproveLeave = hasPermission("hr.leave.approve")

  const ws = useHrWorkspace(canView, canManage)
  const att = useHrAttendance(canView && ws.activeTab === "attendance", ws.triggerRefresh)
  const leaves = useHrLeaves(canView && ws.activeTab === "leaves", null, ws.triggerRefresh)

  const handleTabChange = useCallback(
    (key: string) => {
      ws.setActiveTab(key as HrWorkspaceTab)
    },
    [ws],
  )

  const handleViewEmployee = useCallback(
    (emp: HrEmployeeRecord) => {
      navigate(`/hr/employees/${emp.Id}`)
    },
    [navigate],
  )

  const handleOpenLeaveRequest = useCallback(() => {
    leaves.setRequestModalOpen(true)
  }, [leaves])

  const handleCloseLeaveRequest = useCallback(() => {
    leaves.setRequestModalOpen(false)
  }, [leaves])

  const handleCloseLeaveReview = useCallback(() => {
    leaves.setReviewingRequest(null)
  }, [leaves])

  if (!canView) {
    return (
      <main className="app-shell">
        <section className="info-panel panel panel-strong">
          <h1>Access Restricted</h1>
          <p className="hero-text">You do not have permission to view the People &amp; HR workspace.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Operations &amp; People</p>
          <h1>People &amp; HR</h1>
          <p className="hero-text">
            Manage employee profiles, branch attendance, leave approvals, encrypted HR documents, and staff lifecycle.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={() => navigate("/hr/my-leave")}>
            My Leave
          </button>
          {canManage && (
            <button type="button" className="primary-action" onClick={ws.handleOpenCreateEmployee}>
              + New Employee
            </button>
          )}
        </div>
      </section>

      <HrKpiStrip summary={ws.summary} />

      <div className="filter-tabs-spacing">
        <FilterTabs tabs={WORKSPACE_TABS} activeKey={ws.activeTab} onChange={handleTabChange} />
      </div>

      {ws.activeTab === "employees" && (
        <section className="table-panel panel panel-strong">
          <div className="table-panel-header">
            <div>
              <p className="section-label">Directory</p>
              <h2>Employees</h2>
            </div>
            <div className="header-actions">
              <button type="button" className="secondary-action" onClick={() => void ws.handleExportCsv()}>
                Export CSV
              </button>
            </div>
          </div>

          <div className="table-filter-controls">
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search code, name, phone, NIC, role..."
              value={ws.searchInput}
              onChange={(e) => ws.setSearchInput(e.target.value)}
              aria-label="Search employees"
            />
            <select
              className="text-input"
              value={ws.branchFilter}
              onChange={(e) => ws.setBranchFilter(e.target.value)}
              aria-label="Filter by branch"
            >
              <option value="">All Branches</option>
              {ws.branches.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BranchName}
                </option>
              ))}
            </select>
            <select
              className="text-input"
              value={ws.departmentFilter}
              onChange={(e) => ws.setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
            >
              <option value="">All Departments</option>
              {ws.departments.map((d) => (
                <option key={d.Id} value={d.Id}>
                  {d.Name}
                </option>
              ))}
            </select>
            <select
              className="text-input"
              value={ws.statusFilter}
              onChange={(e) => ws.setStatusFilter(e.target.value as "ALL" | HrEmployeeStatus)}
              aria-label="Filter by status"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_LEAVE">On Leave</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="RESIGNED">Resigned</option>
              <option value="TERMINATED">Terminated</option>
            </select>
            <button type="button" className="secondary-action" onClick={ws.handleResetFilters}>
              Reset
            </button>
          </div>

          {ws.loading ? (
            <LoadingState message="Loading employees…" />
          ) : ws.error ? (
            <p className="hero-text error-text">{ws.error}</p>
          ) : (
            <>
              <EmployeeTable
                employees={ws.employees}
                canManage={canManage}
                onView={handleViewEmployee}
                onEdit={ws.handleOpenEditEmployee}
              />
              <PaginationBar
                itemCount={ws.employees.length}
                totalCount={ws.totalCount}
                page={ws.page}
                limit={ws.limit}
                totalPages={ws.totalPages}
                itemLabel="employees"
                onPageChange={ws.setPage}
                onLimitChange={ws.setLimit}
              />
            </>
          )}
        </section>
      )}

      {ws.activeTab === "attendance" && (
        <DailyAttendanceBoard
          attendanceDate={att.attendanceDate}
          branchId={att.branchId}
          branches={ws.branches}
          rows={att.rows}
          loading={att.loading}
          saving={att.saving}
          error={att.error}
          canMark={canMarkAttendance}
          onDateChange={att.setAttendanceDate}
          onBranchChange={att.setBranchId}
          onRowChange={att.updateRowField}
          onMarkUnmarkedPresent={att.markUnmarkedPresent}
          onSaveAll={() => void att.saveAll()}
        />
      )}

      {ws.activeTab === "leaves" && (
        <section className="table-panel panel panel-strong">
          <div className="table-panel-header">
            <div>
              <p className="section-label">Time Off</p>
              <h2>Leave Requests</h2>
            </div>
            <button type="button" className="primary-action" onClick={handleOpenLeaveRequest}>
              + Record Leave Request
            </button>
          </div>

          <div className="table-filter-controls">
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search request #, employee..."
              value={leaves.searchInput}
              onChange={(e) => leaves.setSearchInput(e.target.value)}
              aria-label="Search leave requests"
            />
            <select
              className="text-input"
              value={leaves.statusFilter}
              onChange={(e) => leaves.setStatusFilter(e.target.value as "ALL" | HrLeaveStatus)}
              aria-label="Filter by leave status"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {leaves.loading ? (
            <LoadingState message="Loading leave requests…" />
          ) : leaves.error ? (
            <p className="hero-text error-text">{leaves.error}</p>
          ) : (
            <>
              <LeaveRequestsTable
                requests={leaves.requests}
                canApprove={canApproveLeave}
                onReview={leaves.setReviewingRequest}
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
      )}

      {ws.activeTab === "departments" && (
        <section className="table-panel panel panel-strong">
          <div className="table-panel-header">
            <div>
              <p className="section-label">Organization</p>
              <h2>Departments</h2>
            </div>
            {canManage && (
              <button type="button" className="primary-action" onClick={ws.handleOpenCreateDept}>
                + New Department
              </button>
            )}
          </div>
          <div className="table-scroll">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Description</th>
                  <th>Status</th>
                  {canManage && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {ws.departments.map((d) => (
                  <tr key={d.Id}>
                    <td>
                      <strong>{d.Code}</strong>
                    </td>
                    <td>{d.Name}</td>
                    <td>{d.Description || "—"}</td>
                    <td>
                      <span className={Number(d.IsActive) === 1 ? "status-badge status-badge--ok" : "status-badge"}>
                        {Number(d.IsActive) === 1 ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </td>
                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={() => ws.handleOpenEditDept(d)}
                        >
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Suspense fallback={null}>
        {ws.isEmployeeModalOpen && (
          <EmployeeFormDialog
            isOpen={ws.isEmployeeModalOpen}
            employee={ws.editingEmployee}
            branches={ws.branches}
            departments={ws.departments}
            linkableUsers={ws.linkableUsers}
            onClose={ws.handleCloseEmployeeModal}
            onSaved={ws.triggerRefresh}
          />
        )}

        {ws.isDeptModalOpen && (
          <DepartmentSettingsDialog
            isOpen={ws.isDeptModalOpen}
            department={ws.editingDept}
            onClose={ws.handleCloseDeptModal}
            onSaved={ws.triggerRefresh}
          />
        )}

        {leaves.isRequestModalOpen && (
          <LeaveRequestDialog
            isOpen={leaves.isRequestModalOpen}
            leaveTypes={leaves.leaveTypes}
            employees={ws.employees}
            onClose={handleCloseLeaveRequest}
            onCreated={leaves.triggerRefresh}
          />
        )}

        {Boolean(leaves.reviewingRequest) && (
          <LeaveReviewDialog
            request={leaves.reviewingRequest}
            onClose={handleCloseLeaveReview}
            onReviewed={leaves.triggerRefresh}
          />
        )}
      </Suspense>
    </main>
  )
}
