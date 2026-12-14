import { useState } from "react"
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react"
import { useNavigate, useParams } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useStockAdjustmentDetail } from "../hooks/useStockAdjustmentDetail"
import {
  STOCK_ADJUSTMENT_REASON_LABELS,
  type StockAdjustmentLineRecord,
  type StockAdjustmentStatus,
} from "../models/stockAdjustment"

function statusBadgeClass(status: StockAdjustmentStatus): string {
  switch (status) {
    case "APPROVED":
      return "status-badge status-completed"
    case "PENDING":
      return "status-badge status-pending"
    case "REJECTED":
      return "status-badge status-cancelled"
    default:
      return "status-badge"
  }
}

function formatLineItem(
  category: "tyre" | "battery",
  line: StockAdjustmentLineRecord,
): string {
  if (category === "battery") {
    const spec = [line.BatteryCapacity, line.BatteryVoltage].filter(Boolean).join(" ")
    return `${line.BatteryBrand || "NA"} ${line.BatteryModel || "NA"}${spec ? ` (${spec})` : ""}`
  }
  return `${line.TyreBrand || "NA"} / ${line.TyreSize || "NA"}${line.TyrePattern ? ` (${line.TyrePattern})` : ""}`
}

function formatLineLot(
  category: "tyre" | "battery",
  line: StockAdjustmentLineRecord,
): string {
  if (category === "battery") {
    return (
      [
        line.BatchCode ? `Batch ${line.BatchCode}` : null,
        line.MfgDate ? `Mfg ${line.MfgDate}` : null,
        line.ExpiryDate ? `Exp ${line.ExpiryDate}` : null,
      ]
        .filter(Boolean)
        .join(" · ") || "Unbatched"
    )
  }
  return line.DOT ? `DOT ${line.DOT}` : "No DOT"
}

function formatSignedQty(delta: number): string {
  if (delta > 0) return `+${delta}`
  return String(delta)
}

function formatSignedLKR(value: number): string {
  if (value > 0) return `+${formatLKR(value)}`
  if (value < 0) return `-${formatLKR(Math.abs(value))}`
  return formatLKR(0)
}

export default function StockAdjustmentDetailPage() {
  const navigate = useNavigate()
  const { adjustmentId: rawId } = useParams()
  const adjustmentId = rawId ? Number(rawId) : null
  const { hasPermission } = useAuthorization()
  const canApprove = hasPermission("violations.approve")

  const { adjustment, loading, submitting, error, handleApprove, handleReject } =
    useStockAdjustmentDetail(adjustmentId)

  const [reviewPanel, setReviewPanel] = useState<"none" | "approve" | "reject">("none")
  const [reviewNote, setReviewNote] = useState("")

  const submitApprove = async () => {
    const ok = await handleApprove(reviewNote.trim() || undefined)
    if (ok) {
      setReviewPanel("none")
      setReviewNote("")
    }
  }

  const submitReject = async () => {
    const ok = await handleReject(reviewNote.trim())
    if (ok) {
      setReviewPanel("none")
      setReviewNote("")
    }
  }

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Stock Adjustment Voucher</p>
            <h1>{adjustment ? adjustment.AdjustmentNo : "Stock Adjustment Details"}</h1>
            {adjustment ? (
              <p className="hero-text">
                {adjustment.BranchName} ({adjustment.LocationName || "-"}) &middot;{" "}
                {STOCK_ADJUSTMENT_REASON_LABELS[adjustment.ReasonCode] || adjustment.ReasonCode}
              </p>
            ) : null}
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-adjustments")}
            >
              <ArrowLeft size={15} />
              <span>All Adjustments</span>
            </button>

            {adjustment?.Status === "PENDING" && canApprove ? (
              <>
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => {
                    setReviewNote("")
                    setReviewPanel((prev) => (prev === "approve" ? "none" : "approve"))
                  }}
                  disabled={submitting}
                >
                  <CheckCircle2 size={15} />
                  <span>Approve &amp; Apply</span>
                </button>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => {
                    setReviewNote("")
                    setReviewPanel((prev) => (prev === "reject" ? "none" : "reject"))
                  }}
                  disabled={submitting}
                >
                  <XCircle size={15} />
                  <span>Reject</span>
                </button>
              </>
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !adjustment ? <LoadingState message="Loading stock adjustment…" /> : null}

      {adjustment ? (
        <>
          <section className="metrics-grid stock-ctrl-kpi-grid">
            <article className="metric-card panel panel-strong">
              <div className="report-card-top">
                <span className="metric-label">Status</span>
                <span className={statusBadgeClass(adjustment.Status)}>{adjustment.Status}</span>
              </div>
              <strong>{adjustment.Category === "battery" ? "Batteries" : "Tyres"}</strong>
              <p>Adjustment Date: {adjustment.AdjustmentDate}</p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Reason &amp; Reference</span>
              </div>
              <strong>{adjustment.ReasonCode.replace("_", " ")}</strong>
              <p>
                {STOCK_ADJUSTMENT_REASON_LABELS[adjustment.ReasonCode]}
                {adjustment.ReferenceNo ? ` · Ref ${adjustment.ReferenceNo}` : ""}
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Net Quantity Delta</span>
              </div>
              <strong
                className={
                  adjustment.NetQtyDelta < 0
                    ? "text-danger"
                    : adjustment.NetQtyDelta > 0
                      ? "text-success"
                      : ""
                }
              >
                {formatSignedQty(adjustment.NetQtyDelta)} units
              </strong>
              <p>
                Across {adjustment.LineCount} adjusted lot
                {adjustment.LineCount === 1 ? "" : "s"}.
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Valuation Impact</span>
              </div>
              <strong
                className={
                  adjustment.TotalValueImpact < 0
                    ? "text-danger"
                    : adjustment.TotalValueImpact > 0
                      ? "text-success"
                      : ""
                }
              >
                {formatSignedLKR(adjustment.TotalValueImpact)}
              </strong>
              <p>
                Requested by {adjustment.RequestedBy || "System"}
                {adjustment.ApprovedBy ? ` · Reviewed by ${adjustment.ApprovedBy}` : ""}
              </p>
            </article>
          </section>

          {reviewPanel === "approve" && adjustment.Status === "PENDING" ? (
            <section className="panel stock-ctrl-action-panel stock-ctrl-action-panel-approve">
              <h3>Approve Stock Adjustment &amp; Apply to Live Inventory</h3>
              <p className="secondary-text">
                Approving this voucher will immediately re-validate live stock quantities and apply all line deltas inside a single atomic transaction.
              </p>
              <label className="field-label">
                Approval Note (Optional)
                <input
                  type="text"
                  className="text-input"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional manager sign-off note (e.g. Verified physical stock-take sheet)"
                  disabled={submitting}
                />
              </label>
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => setReviewPanel("none")}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => void submitApprove()}
                  disabled={submitting}
                >
                  {submitting ? "Applying..." : "Confirm Approval & Update Stock"}
                </button>
              </div>
            </section>
          ) : null}

          {reviewPanel === "reject" && adjustment.Status === "PENDING" ? (
            <section className="panel stock-ctrl-action-panel">
              <h3>Reject Stock Adjustment</h3>
              <p className="secondary-text">
                Rejecting closes this voucher permanently without modifying any warehouse stock balances.
              </p>
              <label className="field-label">
                Rejection Reason *
                <input
                  type="text"
                  className="text-input"
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Required: explain why this adjustment is rejected (min 3 characters)"
                  disabled={submitting}
                  required
                />
              </label>
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => setReviewPanel("none")}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="danger-action"
                  onClick={() => void submitReject()}
                  disabled={submitting || reviewNote.trim().length < 3}
                >
                  {submitting ? "Rejecting..." : "Confirm Rejection"}
                </button>
              </div>
            </section>
          ) : null}

          {adjustment.Status === "PENDING" && !canApprove ? (
            <section className="panel customer-stmt-pending-banner">
              <strong>Awaiting Manager / Admin Approval</strong>
              <p className="credit-health-note">
                This adjustment is in Pending status. Live stock quantities will not change until an authorized approver signs off.
              </p>
            </section>
          ) : null}

          {adjustment.Status === "APPROVED" ? (
            <section className="panel stock-ctrl-approved-banner">
              <strong>
                Approved by {adjustment.ApprovedBy || "System"}
                {adjustment.ApprovedAt ? ` (${adjustment.ApprovedAt})` : ""}
              </strong>
              {adjustment.ReviewNote ? (
                <p className="credit-health-note">Review Note: {adjustment.ReviewNote}</p>
              ) : null}
            </section>
          ) : null}

          {adjustment.Status === "REJECTED" ? (
            <section className="panel customer-stmt-pending-banner">
              <strong>
                Rejected by {adjustment.ApprovedBy || "System"}
                {adjustment.ApprovedAt ? ` (${adjustment.ApprovedAt})` : ""}
              </strong>
              <p className="credit-health-note">
                Reason: {adjustment.ReviewNote || "No rejection reason recorded."}
              </p>
            </section>
          ) : null}

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Adjusted Lots</p>
                <h2>Before / Delta / After Breakdown</h2>
              </div>
            </div>

            <div className="table-scroll table-scroll-wide">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Lot / DOT / Batch</th>
                    <th className="text-right">Before Qty</th>
                    <th className="text-right">Delta</th>
                    <th className="text-right">After Qty</th>
                    <th className="text-right">Unit Cost</th>
                    <th className="text-right">Value Impact</th>
                    <th>Line Note</th>
                  </tr>
                </thead>
                <tbody>
                  {(adjustment.Lines || []).map((line) => (
                    <tr key={line.ID}>
                      <td>
                        <strong>{formatLineItem(adjustment.Category, line)}</strong>
                      </td>
                      <td className="customer-stmt-nowrap">
                        {formatLineLot(adjustment.Category, line)}
                      </td>
                      <td className="text-right">{line.SystemQtyBefore}</td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong
                          className={
                            line.AdjustmentQty < 0 ? "text-danger" : "text-success"
                          }
                        >
                          {formatSignedQty(line.AdjustmentQty)}
                        </strong>
                      </td>
                      <td className="text-right">{line.SystemQtyAfter}</td>
                      <td className="text-right customer-stmt-nowrap">
                        {formatLKR(line.UnitCost)}
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong
                          className={
                            line.LineValueImpact < 0 ? "text-danger" : "text-success"
                          }
                        >
                          {formatSignedLKR(line.LineValueImpact)}
                        </strong>
                      </td>
                      <td>{line.LineNote || "—"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="ar-aging-totals-row">
                    <th colSpan={3}>Total</th>
                    <th className="text-right">
                      <span
                        className={
                          adjustment.NetQtyDelta < 0
                            ? "text-danger"
                            : adjustment.NetQtyDelta > 0
                              ? "text-success"
                              : ""
                        }
                      >
                        {formatSignedQty(adjustment.NetQtyDelta)}
                      </span>
                    </th>
                    <th colSpan={2} />
                    <th className="text-right">
                      <span
                        className={
                          adjustment.TotalValueImpact < 0
                            ? "text-danger"
                            : adjustment.TotalValueImpact > 0
                              ? "text-success"
                              : ""
                        }
                      >
                        {formatSignedLKR(adjustment.TotalValueImpact)}
                      </span>
                    </th>
                    <th />
                  </tr>
                </tfoot>
              </table>
            </div>

            {adjustment.Notes ? (
              <p className="secondary-text stock-ctrl-detail-notes">
                <strong>Audit Notes:</strong> {adjustment.Notes}
              </p>
            ) : null}
          </section>
        </>
      ) : null}
    </main>
  )
}
