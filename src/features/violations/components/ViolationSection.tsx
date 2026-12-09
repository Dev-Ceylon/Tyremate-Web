import { useState } from "react";
import { ArrowRight, CheckCircle2, Clock, ShieldAlert, User } from "lucide-react";
import PermissionGate from "../../../shared/components/PermissionGate";
import { AppModal } from "../../../shared/ui/modal/AppModal";
import { StatusBadge } from "../../../shared/ui/StatusBadge";
import { formatMoney } from "../../../shared/utils/formatters";
import { formatDate } from "../../../shared/utils/dateUtils";
import {
  VIOLATION_TYPE_CODES,
  VIOLATION_TYPE_NAMES,
  VIOLATION_TYPE_LABELS,
} from "../constants/violationConstants";
import { getViolationItem } from "../utils/violationDisplay";
import type { ViolationGroup } from "../models/violation";

const OVMAX_CODE = VIOLATION_TYPE_CODES.OVER_MAX_DISCOUNT;
const FSFO_CODE = VIOLATION_TYPE_CODES.SKIPPED_OLD_STOCK;

interface ViolationSectionProps {
  violations: ViolationGroup[];
  onApprove: (id: number, approveNote?: string) => void | Promise<void>;
  onViewDetails: (id: number) => void;
}

function getStatusMeta(isApproved: number) {
  if (isApproved === 1) {
    return { label: "Approved", tone: "approved" as const, stateClass: "is-approved" };
  }
  if (isApproved === -1) {
    return { label: "Rejected", tone: "rejected" as const, stateClass: "is-rejected" };
  }
  return { label: "Pending Review", tone: "pending" as const, stateClass: "is-pending" };
}

function renderDiscountViolations(
  violations: ViolationGroup[],
  onRequestApprove: (violation: ViolationGroup) => void,
  onViewDetails: (id: number) => void,
) {
  const discountViolations = violations.filter((v) => v.ViolationTypeCode === OVMAX_CODE);
  if (discountViolations.length === 0) return null;

  return (
    <div className="vsec-group">
      <div className="vsec-group-header">
        <span className={`badge badge-violation ${OVMAX_CODE}`}>
          {VIOLATION_TYPE_LABELS[OVMAX_CODE]}
        </span>
        <h3 className="vsec-group-title">{VIOLATION_TYPE_NAMES[OVMAX_CODE]}</h3>
        <span className="vsec-group-count">
          {discountViolations.length} {discountViolations.length === 1 ? "item" : "items"}
        </span>
      </div>

      <div className="vsec-card-list">
        {discountViolations.map((violation) => {
          const item = getViolationItem(violation);
          const status = getStatusMeta(violation.IsApproved);
          const grossValue = (Number(violation.Price) || 0) * (Number(violation.Qty) || 0);
          const excessPct = Number(violation.DiscountExcess ?? 0);
          const excessAmount = (grossValue * Math.max(0, excessPct)) / 100;

          return (
            <article key={violation.Id} className={`vsec-card ${status.stateClass}`}>
              <div className="vsec-card-header">
                <div className="vsec-card-identity">
                  <span className="vsec-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="vsec-item-text">
                    <div className="vsec-item-title-row">
                      <strong className="vsec-item-title">{item.title}</strong>
                      <span className="vsec-record-id">#{violation.Id}</span>
                    </div>
                    <span className="vsec-item-subtitle">{item.subtitle}</span>
                  </div>
                </div>

                <div className="vsec-card-status-group">
                  <StatusBadge label={status.label} tone={status.tone} />
                  {violation.ResponsibleUser && (
                    <span className="vsec-meta-chip" title="Responsible user">
                      <User size={12} aria-hidden="true" />
                      <span>{violation.ResponsibleUser}</span>
                    </span>
                  )}
                  <span className="vsec-date-text">
                    {violation.CreatedDateTime ? formatDate(violation.CreatedDateTime) : "—"}
                  </span>
                </div>
              </div>

              <div className="vsec-metrics-grid">
                <div className="vsec-metric-tile">
                  <span className="vsec-metric-label">Max Allowed</span>
                  <strong className="vsec-metric-value">
                    {violation.MaxDiscountAllowed != null ? `${violation.MaxDiscountAllowed}%` : "—"}
                  </strong>
                  <span className="vsec-metric-hint">Product policy cap</span>
                </div>

                <div className="vsec-metric-tile">
                  <span className="vsec-metric-label">Applied Discount</span>
                  <strong className="vsec-metric-value">
                    {violation.AppliedDiscount != null ? `${violation.AppliedDiscount}%` : "—"}
                  </strong>
                  <span className="vsec-metric-hint">Quoted on line</span>
                </div>

                <div className="vsec-metric-tile vsec-metric-tile-danger">
                  <span className="vsec-metric-label">Excess Over Policy</span>
                  <strong className="vsec-metric-value vsec-metric-danger">
                    +{excessPct}%
                  </strong>
                  <span className="vsec-metric-hint">
                    Impact: {formatMoney(excessAmount)}
                  </span>
                </div>

                <div className="vsec-metric-tile">
                  <span className="vsec-metric-label">Line Gross Value</span>
                  <strong className="vsec-metric-value">{formatMoney(grossValue)}</strong>
                  <span className="vsec-metric-hint">
                    {violation.Qty} {violation.Qty === 1 ? "unit" : "units"} &times;{" "}
                    {formatMoney(violation.Price)}
                  </span>
                </div>
              </div>

              <div className="vsec-card-footer">
                <div className="vsec-footer-note">
                  {violation.IsApproved === 1 ? (
                    <span className="vsec-footer-approved">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>
                        Approved by {violation.ApprovedBy || "Administrator"}
                        {violation.ApprovedDateTime ? ` on ${formatDate(violation.ApprovedDateTime)}` : ""}
                        {violation.ApproveNote ? ` — "${violation.ApproveNote}"` : ""}
                      </span>
                    </span>
                  ) : (
                    <span className="vsec-footer-pending">
                      <Clock size={14} aria-hidden="true" />
                      <span>Awaiting Admin / Manager authorization</span>
                    </span>
                  )}
                </div>

                <div className="vsec-card-actions">
                  {violation.IsApproved === 0 && (
                    <PermissionGate permission="violations.approve">
                      <button
                        type="button"
                        className="primary-action vsec-btn"
                        onClick={() => onRequestApprove(violation)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    </PermissionGate>
                  )}
                  <button
                    type="button"
                    className="secondary-action vsec-btn"
                    onClick={() => onViewDetails(violation.Id)}
                  >
                    <span>View Details</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

function renderFSFOViolations(
  violations: ViolationGroup[],
  onRequestApprove: (violation: ViolationGroup) => void,
  onViewDetails: (id: number) => void,
) {
  const fsfoViolations = violations.filter((v) => v.ViolationTypeCode === FSFO_CODE);
  if (fsfoViolations.length === 0) return null;

  return (
    <div className="vsec-group">
      <div className="vsec-group-header">
        <span className={`badge badge-violation ${FSFO_CODE}`}>
          {VIOLATION_TYPE_LABELS[FSFO_CODE]}
        </span>
        <h3 className="vsec-group-title">{VIOLATION_TYPE_NAMES[FSFO_CODE]}</h3>
        <span className="vsec-group-count">
          {fsfoViolations.length} {fsfoViolations.length === 1 ? "item" : "items"}
        </span>
      </div>

      <div className="vsec-card-list">
        {fsfoViolations.map((violation) => {
          const item = getViolationItem(violation);
          const status = getStatusMeta(violation.IsApproved);

          return (
            <article key={violation.Id} className={`vsec-card ${status.stateClass}`}>
              <div className="vsec-card-header">
                <div className="vsec-card-identity">
                  <span className="vsec-item-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <div className="vsec-item-text">
                    <div className="vsec-item-title-row">
                      <strong className="vsec-item-title">{item.title}</strong>
                      <span className="vsec-record-id">#{violation.Id}</span>
                    </div>
                    <span className="vsec-item-subtitle">
                      {item.subtitle} &middot; Qty: {violation.Qty} &middot;{" "}
                      {formatMoney(violation.Price)}
                    </span>
                  </div>
                </div>

                <div className="vsec-card-status-group">
                  <StatusBadge label={status.label} tone={status.tone} />
                  <span className="vsec-date-text">
                    {violation.CreatedDateTime ? formatDate(violation.CreatedDateTime) : "—"}
                  </span>
                </div>
              </div>

              {violation.DOTs && violation.DOTs.length > 0 && (
                <div className="tm-table-scroll vsec-dots-wrap">
                  <table className="violation-dots-table">
                    <thead>
                      <tr>
                        <th>DOT</th>
                        <th>Oldest Available</th>
                        <th>Location</th>
                        <th className="text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {violation.DOTs.map((dot) => (
                        <tr key={dot.Id}>
                          <td>
                            <span className="dot-badge">{dot.DOT || "N/A"}</span>
                          </td>
                          <td>
                            <span className="dot-badge">{dot.OldestAvailableDOT || "N/A"}</span>
                          </td>
                          <td>
                            {dot.StorageManagerID ? `Loc #${dot.StorageManagerID}` : "N/A"}
                            {dot.StorageManagerBatchID ? ` / Batch #${dot.StorageManagerBatchID}` : ""}
                          </td>
                          <td className="text-right">{dot.Qty}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="vsec-card-footer">
                <div className="vsec-footer-note">
                  {violation.IsApproved === 1 ? (
                    <span className="vsec-footer-approved">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      <span>Approved by {violation.ApprovedBy || "Administrator"}</span>
                    </span>
                  ) : (
                    <span className="vsec-footer-pending">
                      <Clock size={14} aria-hidden="true" />
                      <span>Awaiting Admin / Manager authorization</span>
                    </span>
                  )}
                </div>

                <div className="vsec-card-actions">
                  {violation.IsApproved === 0 && (
                    <PermissionGate permission="violations.approve">
                      <button
                        type="button"
                        className="primary-action vsec-btn"
                        onClick={() => onRequestApprove(violation)}
                      >
                        <CheckCircle2 size={14} aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    </PermissionGate>
                  )}
                  <button
                    type="button"
                    className="secondary-action vsec-btn"
                    onClick={() => onViewDetails(violation.Id)}
                  >
                    <span>View Details</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function ViolationSection({ violations, onApprove, onViewDetails }: ViolationSectionProps) {
  const [approvingViolation, setApprovingViolation] = useState<ViolationGroup | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [submittingApproval, setSubmittingApproval] = useState(false);

  if (violations.length === 0) return null;

  const handleOpenApproveModal = (violation: ViolationGroup) => {
    setApproveNote("");
    setApprovingViolation(violation);
  };

  const handleCloseApproveModal = () => {
    if (submittingApproval) return;
    setApprovingViolation(null);
    setApproveNote("");
  };

  const handleConfirmApproval = async () => {
    if (!approvingViolation) return;
    setSubmittingApproval(true);
    try {
      await onApprove(approvingViolation.Id, approveNote.trim() || undefined);
      setApprovingViolation(null);
      setApproveNote("");
    } finally {
      setSubmittingApproval(false);
    }
  };

  const pendingCount = violations.filter((v) => v.IsApproved === 0).length;
  const approvedCount = violations.filter((v) => v.IsApproved === 1).length;
  const ovmxViolations = violations.filter((v) => v.ViolationTypeCode === OVMAX_CODE);
  const totalExcessImpact = ovmxViolations.reduce((sum, v) => {
    const gross = (Number(v.Price) || 0) * (Number(v.Qty) || 0);
    const excess = Math.max(0, Number(v.DiscountExcess ?? 0));
    return sum + (gross * excess) / 100;
  }, 0);

  const approvingItem = approvingViolation ? getViolationItem(approvingViolation) : null;

  return (
    <section className="table-panel panel panel-strong mt-6 vsec-panel">
      <div className="table-panel-header vsec-header">
        <div className="vsec-header-copy">
          <div className="vsec-header-title-row">
            <span className={`vsec-header-icon${pendingCount > 0 ? " is-pending" : " is-clear"}`}>
              <ShieldAlert size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Policy Governance</p>
              <h2>Policy Deviations</h2>
            </div>
          </div>
          <p className="vsec-header-subtitle">
            Compliance exceptions recorded against product discount or stock policies.
          </p>
        </div>

        <div className="header-actions vsec-header-badges">
          {pendingCount > 0 ? (
            <StatusBadge label={`${pendingCount} Pending`} tone="pending" />
          ) : (
            <StatusBadge label="All Approved" tone="approved" />
          )}
          <span className="stat-badge">
            {violations.length} {violations.length === 1 ? "deviation" : "deviations"}
          </span>
        </div>
      </div>

      <div className="vsec-summary-strip">
        <div className="vsec-summary-tile">
          <span className="vsec-summary-label">Total Deviations</span>
          <strong className="vsec-summary-value">{violations.length}</strong>
        </div>

        <div className={`vsec-summary-tile${pendingCount > 0 ? " is-warning" : ""}`}>
          <span className="vsec-summary-label">Pending Review</span>
          <strong className="vsec-summary-value">{pendingCount}</strong>
        </div>

        <div className="vsec-summary-tile is-success">
          <span className="vsec-summary-label">Approved</span>
          <strong className="vsec-summary-value">{approvedCount}</strong>
        </div>

        {ovmxViolations.length > 0 && (
          <div className="vsec-summary-tile is-danger">
            <span className="vsec-summary-label">Excess Discount Impact</span>
            <strong className="vsec-summary-value">{formatMoney(totalExcessImpact)}</strong>
          </div>
        )}
      </div>

      <div className="vsec-groups">
        {renderDiscountViolations(violations, handleOpenApproveModal, onViewDetails)}
        {renderFSFOViolations(violations, handleOpenApproveModal, onViewDetails)}
      </div>

      <AppModal
        isOpen={approvingViolation !== null}
        title={
          approvingViolation
            ? `Approve Policy Deviation #${approvingViolation.Id}`
            : "Approve Policy Deviation"
        }
        onClose={handleCloseApproveModal}
      >
        {approvingViolation && approvingItem && (
          <div className="vsec-approve-modal-body">
            <div className="vsec-approve-modal-summary">
              <div className="vsec-approve-modal-row">
                <span className="vsec-approve-modal-label">Item</span>
                <strong>
                  {approvingItem.title}
                  {approvingItem.subtitle ? ` (${approvingItem.subtitle})` : ""}
                </strong>
              </div>
              {approvingViolation.ViolationTypeCode === OVMAX_CODE ? (
                <div className="vsec-approve-modal-row">
                  <span className="vsec-approve-modal-label">Discount Breach</span>
                  <span>
                    Applied <strong>{approvingViolation.AppliedDiscount}%</strong> vs Max{" "}
                    <strong>{approvingViolation.MaxDiscountAllowed}%</strong>{" "}
                    <span className="vsec-metric-danger font-medium">
                      (+{approvingViolation.DiscountExcess}% excess)
                    </span>
                  </span>
                </div>
              ) : (
                <div className="vsec-approve-modal-row">
                  <span className="vsec-approve-modal-label">Violation Type</span>
                  <strong>
                    {VIOLATION_TYPE_NAMES[
                      approvingViolation.ViolationTypeCode as keyof typeof VIOLATION_TYPE_NAMES
                    ] || approvingViolation.ViolationTypeName}
                  </strong>
                </div>
              )}
            </div>

            <label className="field-label">
              Approval Note (Optional)
              <textarea
                className="text-input"
                rows={3}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                placeholder="e.g. Approved for repeat fleet customer."
                disabled={submittingApproval}
              />
            </label>

            <div className="header-actions vsec-approve-modal-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={handleCloseApproveModal}
                disabled={submittingApproval}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-action vsec-btn"
                onClick={() => void handleConfirmApproval()}
                disabled={submittingApproval}
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>{submittingApproval ? "Approving…" : "Confirm Approval"}</span>
              </button>
            </div>
          </div>
        )}
      </AppModal>
    </section>
  );
}
