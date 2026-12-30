import { lazy, Suspense, useCallback, useMemo } from "react"
import { useNavigate } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { Icons } from "../../../shared/ui/icons/icon"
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
const DesignationSettingsDialog = lazy(() =>
  import("../components/DesignationSettingsDialog").then((m) => ({ default: m.DesignationSettingsDialog })),
)
const LeaveRequestDialog = lazy(() =>
  import("../components/LeaveRequestDialog").then((m) => ({ default: m.LeaveRequestDialog })),
)
const LeaveReviewDialog = lazy(() =>
  import("../components/LeaveReviewDialog").then((m) => ({ default: m.LeaveReviewDialog })),
)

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

  const workspaceTabs = useMemo(
    () => [
      { key: "employees", label: "Employees", badge: ws.summary.activeStaff },
      { key: "attendance", label: "Daily Attendance", badge: ws.summary.presentToday },
      { key: "leaves", label: "Leave Requests", badge: ws.summary.pendingLeaves },
      { key: "departments", label: "Departments", badge: ws.departments.length },
      { key: "designations", label: "Designations", badge: ws.designations.length },
    ],
    [ws.summary.activeStaff, ws.summary.presentToday, ws.summary.pendingLeaves, ws.departments.length, ws.designations.length],
  )

  const handleTabChange = useCallback(
    (key: string) => {
      ws.setActiveTab(key as HrWorkspaceTab)
    },
    [ws],
  )

  const handleNavigateMyLeave = useCallback(() => {
    navigate("/hr/my-leave")
  }, [navigate])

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
          <button type="button" className="secondary-action" onClick={handleNavigateMyLeave}>
            <Icons.Calendar size={16} />
            <span>My Leave</span>
          </button>
          <button type="button" className="secondary-action" onClick={() => void ws.handleExportCsv()}>
            <Icons.FileText size={16} />
            <span>Export CSV</span>
          </button>
          {canManage && (
            <button type="button" className="primary-action" onClick={ws.handleOpenCreateEmployee}>
              <Icons.Plus size={16} />
              <span>New Employee</span>
            </button>
          )}
        </div>
      </section>

      <HrKpiStrip summary={ws.summary} />

      <section className="table-panel panel panel-strong">
        <div className="opex-ledger-header">
          <div>
            <h2>HR Directory &amp; Operations</h2>
          </div>
          <FilterTabs tabs={workspaceTabs} activeKey={ws.activeTab} onChange={handleTabChange} />
        </div>

        {ws.activeTab === "employees" && (
          <>
            <div className="opex-filter-bar">
              <div className="opex-filter-field opex-filter-field--search">
                <span className="filter-field-label">Search</span>
                <div className="opex-search-wrap">
                  <Icons.Search size={15} className="opex-search-icon" />
                  <input
                    type="search"
                    className="text-input opex-search-input"
                    placeholder="Code, name, phone, NIC, role…"
                    aria-label="Search employees"
                    value={ws.searchInput}
                    onChange={(e) => ws.setSearchInput(e.target.value)}
                  />
                </div>
              </div>

              <label className="opex-filter-field">
                <span className="filter-field-label">Branch</span>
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
              </label>

              <label className="opex-filter-field">
                <span className="filter-field-label">Department</span>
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
              </label>

              <label className="opex-filter-field">
                <span className="filter-field-label">Status</span>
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
              </label>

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
          </>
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
          <>
            <div className="opex-filter-bar">
              <div className="opex-filter-field opex-filter-field--search">
                <span className="filter-field-label">Search</span>
                <div className="opex-search-wrap">
                  <Icons.Search size={15} className="opex-search-icon" />
                  <input
                    type="search"
                    className="text-input opex-search-input"
                    placeholder="Request #, employee…"
                    aria-label="Search leave requests"
                    value={leaves.searchInput}
                    onChange={(e) => leaves.setSearchInput(e.target.value)}
                  />
                </div>
              </div>

              <label className="opex-filter-field">
                <span className="filter-field-label">Status</span>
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
              </label>

              <button type="button" className="primary-action" onClick={handleOpenLeaveRequest}>
                <Icons.Plus size={16} />
                <span>Record Leave</span>
              </button>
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
          </>
        )}

        {ws.activeTab === "departments" && (
          <>
            <div className="opex-filter-bar">
              {canManage && (
                <button type="button" className="primary-action" onClick={ws.handleOpenCreateDept}>
                  <Icons.Plus size={16} />
                  <span>New Department</span>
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
          </>
        )}

        {ws.activeTab === "designations" && (
          <>
            <div className="opex-filter-bar">
              {canManage && (
                <button type="button" className="primary-action" onClick={ws.handleOpenCreateDesignation}>
                  <Icons.Plus size={16} />
                  <span>New Designation</span>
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
                  {ws.designations.map((d) => (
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
                            onClick={() => ws.handleOpenEditDesignation(d)}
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
          </>
        )}
      </section>

      <Suspense fallback={null}>
        {ws.isEmployeeModalOpen && (
          <EmployeeFormDialog
            isOpen={ws.isEmployeeModalOpen}
            employee={ws.editingEmployee}
            branches={ws.branches}
            departments={ws.departments}
            designations={ws.designations}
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

        {ws.isDesignationModalOpen && (
          <DesignationSettingsDialog
            isOpen={ws.isDesignationModalOpen}
            designation={ws.editingDesignation}
            onClose={ws.handleCloseDesignationModal}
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
