import { StatusBadge } from "../../../shared/ui/StatusBadge";
import { useViolationDetailPage } from "../hooks/useViolationDetailPage";
import { ViolationSummaryCard } from "../components/ViolationSummaryCard";
import { ViolationFSFOTable } from "../components/ViolationFSFOTable";
import { ViolationDiscountDetails } from "../components/ViolationDiscountDetails";
import { ViolationAdditionalDetails } from "../components/ViolationAdditionalDetails";
import { ViolationActionsSidebar } from "../components/ViolationActionsSidebar";
import { getViolationItem, getViolationSource } from "../utils/violationDisplay";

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
            <span>Loading policy deviation details...</span>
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
            <h1>Policy Deviation Not Found</h1>
            <p className="hero-text">{error || "The requested deviation record could not be loaded."}</p>
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/deviations")}
            >
              ← Back to Deviations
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

  const source = getViolationSource(violation);
  const item = getViolationItem(violation);

  return (
    <main className="app-shell">
      {/* Unified Executive Header & Stat Strip */}
      <section className="page-header panel violation-hero-panel">
        <div className="violation-hero-top">
          <div>
            <p className="eyebrow">Governance &amp; Policy Audit</p>
            <div className="violation-detail-header-identity">
              <h1 className="violation-hero-title">Deviation #{violation.Id}</h1>
              <div className="violation-header-badge-group">
                <span className={`badge badge-violation ${violation.ViolationTypeCode}`}>
                  {isOVMAX ? "Exceeds Max Discount" : isFSFO ? "Skipped Old Stock" : violationTypeLabel}
                </span>
                <StatusBadge label={statusLabel} tone={getBadgeTone(statusLabel)} />
              </div>
            </div>
            <p className="hero-text">
              {violationTypeName} &bull; {source.label} {source.id ? `#${source.id}` : "—"} &bull; Recorded on {formatDate(violation.CreatedDateTime)}
            </p>
          </div>

          <div className="header-actions violation-header-actions">
            {isPending && (
              <div className="violation-action-btn-group">
                <button
                  type="button"
                  className="primary-action violation-btn-approve"
                  onClick={handleApprove}
                  disabled={submitting}
                >
                  <span className="violation-btn-icon" aria-hidden="true">✓</span>
                  <span>{submitting ? "Processing..." : "Approve Deviation"}</span>
                </button>
                <button
                  type="button"
                  className="secondary-action danger violation-btn-reject"
                  onClick={() => setShowRejectModal(true)}
                  disabled={submitting}
                >
                  <span className="violation-btn-icon" aria-hidden="true">✕</span>
                  <span>Reject Deviation</span>
                </button>
              </div>
            )}
            <div className="violation-nav-btn-group">
              {source.path && (
                <button
                  type="button"
                  className="secondary-action violation-btn-nav"
                  onClick={() => navigate(source.path!)}
                  title={source.openLabel}
                >
                  <span>{source.shortOpenLabel}</span>
                  <span className="violation-arrow-icon" aria-hidden="true">↗</span>
                </button>
              )}
              <button
                type="button"
                className="secondary-action violation-btn-nav"
                onClick={() => navigate("/deviations")}
              >
                Back to List
              </button>
            </div>
          </div>
        </div>

        {/* Integrated Stat Ribbon */}
        <div className="violation-stat-ribbon">
          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">📋</span>
              <span className="violation-tile-label">{source.label}</span>
            </div>
            <div className="violation-tile-value">
              {source.path ? (
                <button
                  type="button"
                  className="violation-pill-link"
                  onClick={() => navigate(source.path!)}
                  title={source.openLabel}
                >
                  <span>{source.code}</span>
                  <span className="violation-arrow-icon" aria-hidden="true">↗</span>
                </button>
              ) : (
                <span>{source.code}</span>
              )}
            </div>
            <span className="violation-tile-hint">
              {source.id ? `${source.label} #${source.id}` : "Reference"}
            </span>
          </div>

          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">{item.icon}</span>
              <span className="violation-tile-label">Affected Item</span>
            </div>
            <div className="violation-tile-value" title={item.subtitle || undefined}>
              {item.title}
            </div>
            <span className="violation-tile-hint">{item.subtitle}</span>
          </div>

          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">🏷️</span>
              <span className="violation-tile-label">Unit Price</span>
            </div>
            <div className="violation-tile-value">
              {formatMoney(violation.Price)}
            </div>
            <span className="violation-tile-hint">MRP with VAT</span>
          </div>

          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">📦</span>
              <span className="violation-tile-label">Order Quantity</span>
            </div>
            <div className="violation-tile-value">
              {violation.Qty} {violation.Qty === 1 ? "unit" : "units"}
            </div>
            <span className="violation-tile-hint">Allocated to order</span>
          </div>

          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">💰</span>
              <span className="violation-tile-label">Total Line Value</span>
            </div>
            <div className="violation-tile-value violation-tile-value-highlight">
              {formatMoney(totalValue)}
            </div>
            <span className="violation-tile-hint">{violation.Qty} × {formatMoney(violation.Price)}</span>
          </div>

          <div className="violation-stat-tile">
            <div className="violation-tile-header">
              <span className="violation-tile-icon" aria-hidden="true">👤</span>
              <span className="violation-tile-label">Sales Rep</span>
            </div>
            <div className="violation-tile-value">
              <div className="violation-rep-chip">
                <span className="violation-rep-avatar">
                  {(violation.ResponsibleUser || "U").charAt(0).toUpperCase()}
                </span>
                <span>{violation.ResponsibleUser || "—"}</span>
              </div>
            </div>
            <span className="violation-tile-hint">Responsible User</span>
          </div>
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
            <h3 id="reject-dialog-title">Reject Policy Deviation #{violation.Id}</h3>
            <p className="secondary-text">
              Specify the administrative reason for rejecting this policy deviation. This note will be recorded permanently in the audit trail:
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

          {/* Transactional Order / Inquiry Context */}
          <ViolationSummaryCard
            violation={violation}
            totalValue={totalValue}
            formatMoney={formatMoney}
            formatDate={formatDate}
            onViewSO={(soId) => navigate(`/sales-orders/${soId}`)}
            onViewInquiry={(inquiryId) => navigate(`/inquiries/${inquiryId}`)}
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
