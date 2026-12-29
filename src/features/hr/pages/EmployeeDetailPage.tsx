import { lazy, Suspense, useCallback, useMemo, useState } from "react"
import { useNavigate, useParams } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import { useEmployeeDetail } from "../hooks/useEmployeeDetail"
import { EmployeeProfileHero } from "../components/EmployeeProfileHero"
import { EmployeeDetailKpiStrip } from "../components/EmployeeDetailKpiStrip"
import { EmployeeProfileInfoCard } from "../components/EmployeeProfileInfoCard"
import { EmployeeLeaveBalancesCard } from "../components/EmployeeLeaveBalancesCard"
import { EmployeeDocumentsCard } from "../components/EmployeeDocumentsCard"
import { EmployeeTimelineCard } from "../components/EmployeeTimelineCard"
import { EmployeeAttendanceCard } from "../components/EmployeeAttendanceCard"
import type { HrDocumentRecord } from "../models/hr"

const UploadDocumentDialog = lazy(() =>
  import("../components/UploadDocumentDialog").then((m) => ({ default: m.UploadDocumentDialog })),
)
const AddLifecycleEventDialog = lazy(() =>
  import("../components/AddLifecycleEventDialog").then((m) => ({ default: m.AddLifecycleEventDialog })),
)
const DocumentPreviewModal = lazy(() =>
  import("../components/DocumentPreviewModal").then((m) => ({ default: m.DocumentPreviewModal })),
)

type DetailSection = "all" | "profile" | "documents" | "timeline" | "attendance"

export default function EmployeeDetailPage() {
  const navigate = useNavigate()
  const { employeeId: paramId } = useParams<{ employeeId?: string }>()
  const employeeId = paramId && !Number.isNaN(Number(paramId)) ? Number(paramId) : null

  const { hasPermission } = useAuthorization()
  const canView = hasPermission("hr.view")
  const canManage = hasPermission("hr.manage")
  const canManageDocs = hasPermission("hr.documents")

  const detail = useEmployeeDetail(canView ? employeeId : null)
  const [activeSection, setActiveSection] = useState<DetailSection>("all")

  const sectionTabs = useMemo(
    () => [
      { key: "all", label: "All Sections" },
      { key: "profile", label: "Profile & Leave", badge: detail.balances.length },
      { key: "documents", label: "Documents", badge: detail.documents.length },
      { key: "timeline", label: "Timeline", badge: detail.events.length },
      { key: "attendance", label: "Attendance", badge: detail.attendance.length },
    ],
    [detail.balances.length, detail.documents.length, detail.events.length, detail.attendance.length],
  )

  const handleSectionChange = useCallback((key: string) => {
    setActiveSection(key as DetailSection)
  }, [])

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

  const handlePreviewDocument = useCallback(
    (doc: HrDocumentRecord) => {
      void detail.handlePreviewDocument(doc)
    },
    [detail],
  )

  const handleDownloadDocument = useCallback(
    (doc: HrDocumentRecord) => {
      void detail.handleDownloadDocument(doc)
    },
    [detail],
  )

  const handleDeleteDocument = useCallback(
    (doc: HrDocumentRecord) => {
      void detail.handleDeleteDocument(doc)
    },
    [detail],
  )

  const handleRefresh = useCallback(() => {
    void detail.refresh()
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
  const showProfile = activeSection === "all" || activeSection === "profile"
  const showDocuments = activeSection === "all" || activeSection === "documents"
  const showTimeline = activeSection === "all" || activeSection === "timeline"
  const showAttendance = activeSection === "all" || activeSection === "attendance"

  return (
    <main className="app-shell">
      <EmployeeProfileHero
        employee={emp}
        canManage={canManage}
        canManageDocs={canManageDocs}
        onBack={handleBack}
        onOpenUpload={handleOpenUpload}
        onOpenEvent={handleOpenEvent}
      />

      <EmployeeDetailKpiStrip
        employee={emp}
        balances={detail.balances}
        attendance={detail.attendance}
        documents={detail.documents}
        events={detail.events}
      />

      <div className="hr-section-tabs-bar">
        <FilterTabs tabs={sectionTabs} activeKey={activeSection} onChange={handleSectionChange} />
      </div>

      {showProfile && (
        <div className="hr-emp-overview-grid">
          <EmployeeProfileInfoCard employee={emp} />
          <EmployeeLeaveBalancesCard balances={detail.balances} />
        </div>
      )}

      {showDocuments && (
        <EmployeeDocumentsCard
          documents={detail.documents}
          canManageDocs={canManageDocs}
          onOpenUpload={handleOpenUpload}
          onPreview={handlePreviewDocument}
          onDownload={handleDownloadDocument}
          onDelete={handleDeleteDocument}
        />
      )}

      {showTimeline && (
        <EmployeeTimelineCard
          events={detail.events}
          canManage={canManage}
          onAddEvent={handleOpenEvent}
        />
      )}

      {showAttendance && <EmployeeAttendanceCard attendance={detail.attendance} />}

      <Suspense fallback={null}>
        {detail.isUploadOpen && (
          <UploadDocumentDialog
            isOpen={detail.isUploadOpen}
            employeeId={emp.Id}
            onClose={handleCloseUpload}
            onUploaded={handleRefresh}
          />
        )}

        {detail.isEventOpen && (
          <AddLifecycleEventDialog
            isOpen={detail.isEventOpen}
            employeeId={emp.Id}
            onClose={handleCloseEvent}
            onAdded={handleRefresh}
          />
        )}

        {detail.previewDoc && (
          <DocumentPreviewModal previewDoc={detail.previewDoc} onClose={detail.handleClosePreview} />
        )}
      </Suspense>
    </main>
  )
}
