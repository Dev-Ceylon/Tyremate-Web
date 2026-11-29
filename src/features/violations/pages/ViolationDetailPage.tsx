import { StatusBadge } from "../../../shared/ui/StatusBadge";
import { useViolationDetailPage } from "../hooks/useViolationDetailPage";
import { ViolationSummaryCard } from "../components/ViolationSummaryCard";
import { ViolationFSFOTable } from "../components/ViolationFSFOTable";
import { ViolationDiscountDetails } from "../components/ViolationDiscountDetails";
import { ViolationAdditionalDetails } from "../components/ViolationAdditionalDetails";
import { ViolationActionsSidebar } from "../components/ViolationActionsSidebar";

export function ViolationDetailPage() {
  const {
    violation,
    loading,
    submitting,
    error,
    isPending,
    isFSFO,
    isOVMAX,
    violationTypeLabel,
    violationTypeName,
    totalValue,
    getStatusLabel,
    handleApprove,
    handleReject,
    showRejectModal,
    setShowRejectModal,
    rejectReason,
    setRejectReason,
    navigate,
    formatMoney,
    formatDate,
  } = useViolationDetailPage();

  if (loading) {
    return (
      <main className="app-shell">
        <section className="page-header panel">
          <div className="loading-header">
            <span className="tm-spinner tm-spinner-sm" aria-hidden="true" />
            <span>Loading policy violation details...</span>
          </div>
        </section>
      </main>
    );
  }

  if (error || !violation) {
    return (
      <main className="app-shell">
        <section className="page-header panel">
          <div className="error-state">
            <h1>Policy Violation Not Found</h1>
            <p className="hero-text">{error || "The requested violation record could not be loaded."}</p>
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/violations")}
            >
              ← Back to Violations
            </button>
          </div>
        </section>
      </main>
    );
  }

  const statusLabel = getStatusLabel(violation.IsApproved);
  const getBadgeTone = (status: string) => {
    if (status === "Approved") return "approved" as const;
    if (status === "Rejected") return "rejected" as const;
    return "pending" as const;
  };

  const tyreDesc = [violation.TyreSize, violation.TyrePattern].filter(Boolean).join(" - ");

  return (
    <main className="app-shell">
      {/* Page Header */}
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Governance &amp; Policy Audit</p>
          <div className="violation-detail-header-identity">
            <h1>Violation #{violation.Id}</h1>
            <div className="violation-header-badge-group">
              <span className={`badge badge-violation ${violation.ViolationTypeCode}`}>
                {violationTypeLabel}
              </span>
              <StatusBadge label={statusLabel} tone={getBadgeTone(statusLabel)} />
            </div>
          </div>
          <p className="hero-text">
            {violationTypeName} &bull; Sales Order #{violation.SoID} &bull; Logged on {formatDate(violation.CreatedDateTime)}
          </p>
        </div>

        <div className="header-actions">
          {isPending && (
            <div className="flex-row-gap-8">
              <button
                type="button"
                className="primary-action"
                onClick={handleApprove}
                disabled={submitting}
              >
                {submitting ? "Processing..." : "Approve Violation"}
              </button>
              <button
                type="button"
                className="secondary-action danger"
                onClick={() => setShowRejectModal(true)}
                disabled={submitting}
              >
                Reject Violation
              </button>
            </div>
          )}
          <button
            type="button"
            className="secondary-action"
            onClick={() => navigate(`/sales-orders/${violation.SoID}`)}
          >
            Open Order #{violation.SoID}
          </button>
          <button
            type="button"
            className="secondary-action"
            onClick={() => navigate("/violations")}
          >
            Back to List
          </button>
        </div>
      </section>

      {/* Rejection Modal Dialog */}
      {showRejectModal && (
        <div className="modal-overlay" onClick={() => setShowRejectModal(false)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="reject-dialog-title">Reject Policy Violation #{violation.Id}</h3>
            <p className="secondary-text">
              Specify the administrative reason for rejecting this transaction exception. This note will be recorded permanently in the audit trail:
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Unauthorized discount exceeded branch quota; sales rep instructed to adjust pricing."
              rows={4}
              className="modal-textarea"
              autoFocus
            />
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={() => setShowRejectModal(false)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-action danger"
                onClick={() => void handleReject(violation.Id, rejectReason)}
                disabled={submitting || !rejectReason.trim()}
              >
                {submitting ? "Rejecting..." : "Confirm Rejection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Executive Stat Bar */}
      <section className="violation-stat-bar">
        <div className="violation-stat-card">
          <span className="violation-stat-label">Sales Order</span>
          <div className="violation-stat-value">
            <button
              type="button"
              className="violation-stat-so-link"
              onClick={() => navigate(`/sales-orders/${violation.SoID}`)}
            >
              SO-#{violation.SoID}
            </button>
          </div>
        </div>

        <div className="violation-stat-card">
          <span className="violation-stat-label">Affected Item</span>
          <div className="violation-stat-value" title={tyreDesc || undefined}>
            Tyre #{violation.TyreID}
          </div>
        </div>

        <div className="violation-stat-card">
          <span className="violation-stat-label">Unit Price</span>
          <div className="violation-stat-value">
            {formatMoney(violation.Price)}
          </div>
        </div>

        <div className="violation-stat-card">
          <span className="violation-stat-label">Order Quantity</span>
          <div className="violation-stat-value">
            {violation.Qty} units
          </div>
        </div>

        <div className="violation-stat-card">
          <span className="violation-stat-label">Total Line Value</span>
          <div className="violation-stat-value">
            {formatMoney(totalValue)}
          </div>
        </div>

        <div className="violation-stat-card">
          <span className="violation-stat-label">Sales Representative</span>
          <div className="violation-stat-value">
            {violation.ResponsibleUser || "—"}
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <section className="content-grid">
        <div className="content-main">
          {/* Policy-specific Analysis Card */}
          {isOVMAX && (
            <ViolationDiscountDetails
              violation={violation}
              isOVMAX={isOVMAX}
              totalValue={totalValue}
              formatMoney={formatMoney}
            />
          )}

          {isFSFO && (
            <ViolationFSFOTable
              violation={violation}
              isFSFO={isFSFO}
            />
          )}

          {/* Transactional Order Context */}
          <ViolationSummaryCard
            violation={violation}
            totalValue={totalValue}
            formatMoney={formatMoney}
            formatDate={formatDate}
            onViewSO={(soId) => navigate(`/sales-orders/${soId}`)}
          />

          {/* Audit History & Timeline */}
          <ViolationAdditionalDetails
            violation={violation}
            formatDate={formatDate}
          />
        </div>

        {/* Sidebar: Unified Governance Action Panel */}
        <div className="content-sidebar">
          <ViolationActionsSidebar
            isPending={isPending}
            submitting={submitting}
            handleApprove={handleApprove}
            setShowRejectModal={setShowRejectModal}
            violation={violation}
            navigate={navigate}
            formatDate={formatDate}
            getStatusLabel={getStatusLabel}
          />
        </div>
      </section>
    </main>
  );
}

export default ViolationDetailPage;
