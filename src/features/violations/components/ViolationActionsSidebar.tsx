import { StatusBadge } from "../../../shared/ui/StatusBadge";
import type { ViolationGroup } from "../models/violation";
import { getViolationSource } from "../utils/violationDisplay";

interface ViolationActionsSidebarProps {
  isPending: boolean;
  submitting?: boolean;
  handleApprove: () => Promise<void>;
  setShowRejectModal: (show: boolean) => void;
  violation: ViolationGroup | null;
  navigate: (path: string) => void;
  formatDate: (date: string | null | undefined) => string;
  getStatusLabel: (isApproved: number) => string;
}

export function ViolationActionsSidebar({
  isPending,
  submitting = false,
  handleApprove,
  setShowRejectModal,
  violation,
  navigate,
  formatDate,
  getStatusLabel,
}: ViolationActionsSidebarProps) {
  if (!violation) return null;

  const statusLabel = getStatusLabel(violation.IsApproved);
  const getBadgeTone = (status: string) => {
    if (status === "Approved") return "approved" as const;
    if (status === "Rejected") return "rejected" as const;
    return "pending" as const;
  };

  const isApproved = violation.IsApproved === 1;
  const isRejected = violation.IsApproved === -1 || violation.IsApproved === 2;
  const source = getViolationSource(violation);

  return (
    <section className="info-panel panel panel-strong violation-sidebar-panel">
      <div className="panel-header">
        <div>
          <h3>Governance Actions</h3>
          <p className="secondary-text">Authorization and review decisions.</p>
        </div>
        <StatusBadge label={statusLabel} tone={getBadgeTone(statusLabel)} />
      </div>

      {isPending && (
        <div className="violation-action-banner pending">
          ⏳ Pending Manager / Admin Review
        </div>
      )}

      {isApproved && (
        <div className="violation-action-banner approved">
          ✓ Approved by {violation.ApprovedBy || "Administrator"}
        </div>
      )}

      {isRejected && (
        <div className="violation-action-banner rejected">
          ✕ Rejected Policy Deviation
        </div>
      )}

      <div className="violation-sidebar-actions">
        {isPending && (
          <>
            <button
              type="button"
              className="primary-action w-full"
              onClick={handleApprove}
              disabled={submitting}
            >
              {submitting ? "Processing..." : "✓ Approve Deviation"}
            </button>
            <button
              type="button"
              className="secondary-action danger w-full"
              onClick={() => setShowRejectModal(true)}
              disabled={submitting}
            >
              ✕ Reject Deviation...
            </button>
          </>
        )}

        {source.path && (
          <button
            type="button"
            className="secondary-action w-full"
            onClick={() => navigate(source.path!)}
          >
            View {source.label} #{source.id} →
          </button>
        )}

        <button
          type="button"
          className="secondary-action w-full"
          onClick={() => navigate("/deviations")}
        >
          ← Back to Deviations List
        </button>
      </div>

      <div className="violation-sidebar-meta-list">
        <div className="violation-sidebar-meta-row">
          <span>Deviation ID:</span>
          <strong>#{violation.Id}</strong>
        </div>
        <div className="violation-sidebar-meta-row">
          <span>{source.label}:</span>
          <strong>{source.code}</strong>
        </div>
        <div className="violation-sidebar-meta-row">
          <span>Deviation Type:</span>
          <strong>{violation.ViolationTypeCode?.toUpperCase()}</strong>
        </div>
        <div className="violation-sidebar-meta-row">
          <span>Responsible Rep:</span>
          <strong>{violation.ResponsibleUser || "—"}</strong>
        </div>
        <div className="violation-sidebar-meta-row">
          <span>Date Logged:</span>
          <strong>{formatDate(violation.CreatedDateTime)}</strong>
        </div>
      </div>
    </section>
  );
}

export default ViolationActionsSidebar;
