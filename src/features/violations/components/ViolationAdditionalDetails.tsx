import type { ViolationGroup } from "../models/violation";

interface ViolationAdditionalDetailsProps {
  violation: ViolationGroup;
  formatDate: (date: string | null | undefined) => string;
}

export function ViolationAdditionalDetails({
  violation,
  formatDate,
}: ViolationAdditionalDetailsProps) {
  const isApproved = violation.IsApproved === 1;
  const isRejected = violation.IsApproved === -1 || violation.IsApproved === 2;
  const isPending = violation.IsApproved === 0;

  return (
    <section className="info-panel panel panel-strong">
      <div className="panel-header">
        <div>
          <h2>Audit Trail &amp; Governance History</h2>
          <p className="secondary-text">Full administrative lifecycle log and approval audit records.</p>
        </div>
      </div>

      <div className="violation-audit-timeline">
        {/* Step 1: Created */}
        <div className="violation-timeline-item">
          <div className="violation-timeline-dot created" />
          <div className="violation-timeline-content">
            <div className="violation-timeline-title">Policy Deviation Detected &amp; Logged</div>
            <div className="violation-timeline-meta">
              Logged automatically during Sales Order creation on {formatDate(violation.CreatedDateTime)}
              {violation.ResponsibleUser ? ` by ${violation.ResponsibleUser}` : ""}.
            </div>
          </div>
        </div>

        {/* Step 2: Decision */}
        {isApproved && (
          <div className="violation-timeline-item">
            <div className="violation-timeline-dot approved" />
            <div className="violation-timeline-content">
              <div className="violation-timeline-title text-success">
                Approved by {violation.ApprovedBy || "Manager"}
              </div>
              <div className="violation-timeline-meta">
                Approved on {formatDate(violation.ApprovedDateTime)}. Deviation authorized for fulfillment.
              </div>
              {violation.ApproveNote && (
                <div className="violation-callout success">
                  <strong>Approval Note:</strong> {violation.ApproveNote}
                </div>
              )}
            </div>
          </div>
        )}

        {isRejected && (
          <div className="violation-timeline-item">
            <div className="violation-timeline-dot rejected" />
            <div className="violation-timeline-content">
              <div className="violation-timeline-title text-danger">
                Rejected by {violation.ApprovedBy || "Manager"}
              </div>
              <div className="violation-timeline-meta">
                Rejected on {formatDate(violation.ApprovedDateTime || violation.CreatedDateTime)}. Deviation was not authorized.
              </div>
              {violation.Details && (
                <div className="violation-callout danger">
                  <strong>Rejection Reason:</strong> {violation.Details}
                </div>
              )}
            </div>
          </div>
        )}

        {isPending && (
          <div className="violation-timeline-item">
            <div className="violation-timeline-dot pending" />
            <div className="violation-timeline-content">
              <div className="violation-timeline-title">Awaiting Management Review</div>
              <div className="violation-timeline-meta">
                This transaction deviation is pending review by an authorized administrator or sales manager.
              </div>
            </div>
          </div>
        )}
      </div>

      {violation.Details && !isRejected && (
        <div className="violation-callout warning">
          <span className="violation-callout-icon" aria-hidden="true">📝</span>
          <div>
            <strong>Administrative Notes:</strong> {violation.Details}
          </div>
        </div>
      )}
    </section>
  );
}

export default ViolationAdditionalDetails;
