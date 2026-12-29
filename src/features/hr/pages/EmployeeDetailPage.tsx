import { lazy, Suspense, useCallback } from "react"
import { useNavigate, useParams } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import { useEmployeeDetail } from "../hooks/useEmployeeDetail"
import { EmployeeDocumentsCard } from "../components/EmployeeDocumentsCard"
import { EmployeeTimelineCard } from "../components/EmployeeTimelineCard"

const UploadDocumentDialog = lazy(() =>
  import("../components/UploadDocumentDialog").then((m) => ({ default: m.UploadDocumentDialog })),
)
const AddLifecycleEventDialog = lazy(() =>
  import("../components/AddLifecycleEventDialog").then((m) => ({ default: m.AddLifecycleEventDialog })),
)

export default function EmployeeDetailPage() {
  const navigate = useNavigate()
  const { employeeId: paramId } = useParams<{ employeeId?: string }>()
  const employeeId = paramId && !Number.isNaN(Number(paramId)) ? Number(paramId) : null

  const { hasPermission } = useAuthorization()
  const canView = hasPermission("hr.view")
  const canManage = hasPermission("hr.manage")
  const canManageDocs = hasPermission("hr.documents")

  const detail = useEmployeeDetail(canView ? employeeId : null)

  const handleBack = useCallback(() => {
    navigate("/hr")
  }, [navigate])

  const handleOpenUpload = useCallback(() => {
    detail.setUploadOpen(true)
  }, [detail])

  const handleCloseUpload = useCallback(() => {
    detail.setUploadOpen(false)
  }, [detail])

  const handleOpenEvent = useCallback(() => {
    detail.setEventOpen(true)
  }, [detail])

  const handleCloseEvent = useCallback(() => {
    detail.setEventOpen(false)
  }, [detail])

  if (!canView) {
    return (
      <main className="app-shell">
        <section className="info-panel panel panel-strong">
          <h1>Access Restricted</h1>
          <p className="hero-text">You do not have permission to view employee profiles.</p>
        </section>
      </main>
    )
  }

  if (detail.loading) {
    return (
      <main className="app-shell">
        <LoadingState message="Loading employee profile…" />
      </main>
    )
  }

  if (detail.error || !detail.employee) {
    return (
      <main className="app-shell">
        <section className="info-panel panel panel-strong">
          <h1>Employee Not Found</h1>
          <p className="hero-text error-text">{detail.error || "Employee record could not be loaded."}</p>
          <button type="button" className="secondary-action" onClick={handleBack}>
            Back to People &amp; HR
          </button>
        </section>
      </main>
    )
  }

  const emp = detail.employee

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">{emp.EmployeeCode}</p>
          <h1>{emp.FullName}</h1>
          <p className="hero-text">
            {[emp.Designation, emp.DepartmentName, emp.BranchName].filter(Boolean).join(" • ") || "Staff Profile"}
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={handleBack}>
            Back to HR
          </button>
        </div>
      </section>

      <section className="info-panel panel panel-strong">
        <p className="section-label">Profile Details</p>
        <div className="detail-card-grid">
          <div>
            <strong>Status:</strong> {emp.Status.replace(/_/g, " ")}
          </div>
          <div>
            <strong>Employment Type:</strong> {emp.EmploymentType.replace(/_/g, " ")}
          </div>
          <div>
            <strong>Join Date:</strong> {emp.JoinDate}
          </div>
          <div>
            <strong>Probation End:</strong> {emp.ProbationEndDate || "—"}
          </div>
          <div>
            <strong>Phone:</strong> {emp.Phone || "—"}
          </div>
          <div>
            <strong>Email:</strong> {emp.Email || "—"}
          </div>
          <div>
            <strong>NIC / ID:</strong> {emp.NicOrIdNo || "—"}
          </div>
          <div>
            <strong>ERP Login:</strong> {emp.LinkedUsername || "None"}
          </div>
          <div>
            <strong>Emergency Contact:</strong>{" "}
            {[emp.EmergencyContactName, emp.EmergencyContactPhone].filter(Boolean).join(" • ") || "—"}
          </div>
          <div>
            <strong>Address:</strong> {emp.Address || "—"}
          </div>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Time Off ({new Date().getFullYear()})</p>
            <h2>Leave Balances</h2>
          </div>
        </div>
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>Allocated</th>
                <th>Used</th>
                <th>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {detail.balances.map((b) => (
                <tr key={b.LeaveTypeId}>
                  <td>
                    <strong>{b.LeaveTypeName}</strong>
                  </td>
                  <td>{b.AllocatedDays}</td>
                  <td>{b.UsedDays}</td>
                  <td>
                    <strong>{b.RemainingDays}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <EmployeeDocumentsCard
        documents={detail.documents}
        canManageDocs={canManageDocs}
        onOpenUpload={handleOpenUpload}
        onPreview={(doc) => void detail.handlePreviewDocument(doc)}
        onDownload={(doc) => void detail.handleDownloadDocument(doc)}
        onDelete={(doc) => void detail.handleDeleteDocument(doc)}
      />

      <EmployeeTimelineCard
        events={detail.events}
        canManage={canManage}
        onAddEvent={handleOpenEvent}
      />

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Recent Logs</p>
            <h2>Attendance History</h2>
          </div>
        </div>
        {detail.attendance.length === 0 ? (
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
                {detail.attendance.map((a) => (
                  <tr key={a.Id}>
                    <td>{a.AttendanceDate}</td>
                    <td>
                      <span className="status-badge">{a.Status.replace(/_/g, " ")}</span>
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

      <Suspense fallback={null}>
        {detail.isUploadOpen && (
          <UploadDocumentDialog
            isOpen={detail.isUploadOpen}
            employeeId={emp.Id}
            onClose={handleCloseUpload}
            onUploaded={() => void detail.refresh()}
          />
        )}

        {detail.isEventOpen && (
          <AddLifecycleEventDialog
            isOpen={detail.isEventOpen}
            employeeId={emp.Id}
            onClose={handleCloseEvent}
            onAdded={() => void detail.refresh()}
          />
        )}
      </Suspense>

      {detail.previewDoc && (
        <AppModal isOpen={Boolean(detail.previewDoc)} onClose={detail.handleClosePreview} title={detail.previewDoc.title}>
          {detail.previewDoc.mime === "application/pdf" ? (
            <iframe title={detail.previewDoc.title} src={detail.previewDoc.dataUrl} className="receipt-preview-frame" />
          ) : (
            <img src={detail.previewDoc.dataUrl} alt={detail.previewDoc.title} className="receipt-preview-image" />
          )}
        </AppModal>
      )}
    </main>
  )
}
