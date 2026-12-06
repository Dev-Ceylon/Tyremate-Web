import { useEffect, useState } from "react"
import { ArrowLeft, ArrowRight, CheckCircle2, Download, Printer, Send, XCircle } from "lucide-react"
import { useNavigate, useParams } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { PrinterModal } from "../../printer/components/PrinterModal"
import { useStockTransferDetail } from "../hooks/useStockTransferDetail"
import type { StockTransferLineRecord, StockTransferStatus } from "../models/stockTransfer"

function statusBadgeClass(status: StockTransferStatus): string {
  switch (status) {
    case "RECEIVED":
      return "status-badge status-completed"
    case "IN_TRANSIT":
    case "PARTIAL_RECEIVED":
      return "status-badge status-pending"
    case "CANCELLED":
      return "status-badge status-cancelled"
    case "DRAFT":
    default:
      return "status-badge"
  }
}

function formatLineItem(category: "tyre" | "battery", line: StockTransferLineRecord): string {
  if (category === "battery") {
    const spec = [line.BatteryCapacity, line.BatteryVoltage].filter(Boolean).join(" ")
    return `${line.BatteryBrand || "NA"} ${line.BatteryModel || "NA"}${spec ? ` (${spec})` : ""}`
  }
  return `${line.TyreBrand || "NA"} / ${line.TyreSize || "NA"}${line.TyrePattern ? ` (${line.TyrePattern})` : ""}`
}

function formatLineLot(category: "tyre" | "battery", line: StockTransferLineRecord): string {
  if (category === "battery") {
    return (
      [line.BatchCode ? `Batch ${line.BatchCode}` : null, line.ExpiryDate ? `Exp ${line.ExpiryDate}` : null]
        .filter(Boolean)
        .join(" · ") || "Unbatched"
    )
  }
  return line.DOT ? `DOT ${line.DOT}` : "No DOT"
}

export default function StockTransferDetailPage() {
  const navigate = useNavigate()
  const { transferId: rawId } = useParams()
  const transferId = rawId ? Number(rawId) : null
  const { hasPermission } = useAuthorization()
  const canApprove = hasPermission("violations.approve")

  const {
    transfer,
    loading,
    submitting,
    error,
    handleDispatch,
    handleReceive,
    handleCancel,
    isDownloadingPdf,
    handleDownloadPdf,
    isPrinting,
    handlePrint,
    isPrinterModalOpen,
    closePrinterModal,
  } = useStockTransferDetail(transferId)

  const [isReceivingMode, setReceivingMode] = useState(false)
  const [receiveInputs, setReceiveInputs] = useState<
    Record<number, { receivedQty: number; varianceReason: string }>
  >({})

  const [isCancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState("")

  useEffect(() => {
    if (!transfer?.Lines) return
    const next: Record<number, { receivedQty: number; varianceReason: string }> = {}
    for (const l of transfer.Lines) {
      next[l.ID] = {
        receivedQty: l.DispatchedQty || l.RequestedQty,
        varianceReason: "",
      }
    }
    setReceiveInputs(next)
  }, [transfer])

  const submitReceive = async () => {
    if (!transfer?.Lines) return
    const linesPayload = transfer.Lines.map((line) => {
      const entry = receiveInputs[line.ID] ?? {
        receivedQty: line.DispatchedQty,
        varianceReason: "",
      }
      return {
        LineID: line.ID,
        ReceivedQty: Math.max(0, Math.floor(Number(entry.receivedQty) || 0)),
        VarianceReason: entry.varianceReason.trim() || null,
      }
    })
    const ok = await handleReceive({ Lines: linesPayload })
    if (ok) setReceivingMode(false)
  }

  const submitCancel = async () => {
    const ok = await handleCancel(cancelReason.trim() || undefined)
    if (ok) {
      setCancelOpen(false)
      setCancelReason("")
    }
  }

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Stock Transfer Note</p>
            <h1>
              {transfer ? transfer.TransferNo : "Stock Transfer Details"}
            </h1>
            {transfer ? (
              <p className="hero-text">
                {transfer.FromBranchName} ({transfer.FromLocationName}){" "}
                <ArrowRight size={13} aria-hidden="true" /> {transfer.ToBranchName} (
                {transfer.ToLocationName})
              </p>
            ) : null}
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-transfers")}
            >
              <ArrowLeft size={15} />
              <span>All Transfers</span>
            </button>

            {transfer ? (
              <>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => void handleDownloadPdf()}
                  disabled={isDownloadingPdf}
                >
                  <Download size={15} />
                  <span>{isDownloadingPdf ? "Preparing..." : "Download PDF"}</span>
                </button>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => void handlePrint()}
                  disabled={isPrinting}
                >
                  <Printer size={15} />
                  <span>{isPrinting ? "Printing..." : "Print STN"}</span>
                </button>
              </>
            ) : null}

            {transfer?.Status === "DRAFT" ? (
              <PermissionGate permission="inventory.manage">
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => void handleDispatch()}
                  disabled={submitting}
                >
                  <Send size={15} />
                  <span>{submitting ? "Dispatching..." : "Dispatch Stock"}</span>
                </button>
              </PermissionGate>
            ) : null}

            {transfer?.Status === "IN_TRANSIT" && !isReceivingMode ? (
              <PermissionGate permission="inventory.manage">
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => setReceivingMode(true)}
                  disabled={submitting}
                >
                  <CheckCircle2 size={15} />
                  <span>Confirm Receipt</span>
                </button>
              </PermissionGate>
            ) : null}

            {transfer &&
            (transfer.Status === "DRAFT" || (transfer.Status === "IN_TRANSIT" && canApprove)) ? (
              <PermissionGate permission="inventory.manage">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => setCancelOpen((prev) => !prev)}
                  disabled={submitting}
                >
                  <XCircle size={15} />
                  <span>{transfer.Status === "IN_TRANSIT" ? "Cancel & Reverse" : "Cancel Draft"}</span>
                </button>
              </PermissionGate>
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !transfer ? <LoadingState message="Loading stock transfer…" /> : null}

      {transfer ? (
        <>
          <section className="metrics-grid stock-ctrl-kpi-grid">
            <article className="metric-card panel panel-strong">
              <div className="report-card-top">
                <span className="metric-label">Status</span>
                <span className={statusBadgeClass(transfer.Status)}>{transfer.Status.replace("_", " ")}</span>
              </div>
              <strong>{transfer.Category === "battery" ? "Batteries" : "Tyres"}</strong>
              <p>Transfer Date: {transfer.TransferDate}</p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Dispatch Details</span>
              </div>
              <strong>{transfer.VehicleNo || "No Vehicle"}</strong>
              <p>
                Driver: {transfer.DriverName || "—"}
                {transfer.DispatchedBy ? ` · Sent by ${transfer.DispatchedBy}` : ""}
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Quantities</span>
              </div>
              <strong>
                {transfer.TotalReceivedQty} / {transfer.TotalDispatchedQty || transfer.TotalRequestedQty}
              </strong>
              <p>
                {transfer.TotalVarianceQty > 0
                  ? `${transfer.TotalVarianceQty} unit(s) transit shortage logged.`
                  : "Received vs. Dispatched / Requested units."}
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Est. Cost Value</span>
              </div>
              <strong>{formatLKR(transfer.TotalValue)}</strong>
              <p>
                {transfer.ReceivedBy
                  ? `Received by ${transfer.ReceivedBy} (${transfer.ReceivedAt || ""})`
                  : `Created by ${transfer.CreatedBy || "System"}`}
              </p>
            </article>
          </section>

          {isCancelOpen ? (
            <section className="panel stock-ctrl-action-panel">
              <h3>
                {transfer.Status === "IN_TRANSIT"
                  ? "Cancel In-Transit Transfer & Restore Source Stock"
                  : "Cancel Draft Transfer"}
              </h3>
              <p className="secondary-text">
                {transfer.Status === "IN_TRANSIT"
                  ? "Cancelling an In-Transit STN immediately restores all dispatched quantities back into their original source lots/batches."
                  : "This draft has not deducted inventory yet."}
              </p>
              <label className="field-label">
                Cancellation Reason {transfer.Status === "IN_TRANSIT" ? "*" : "(Optional)"}
                <input
                  type="text"
                  className="text-input"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Enter cancellation reason (e.g. Lorry returned to warehouse)"
                  disabled={submitting}
                />
              </label>
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => setCancelOpen(false)}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="danger-action"
                  onClick={() => void submitCancel()}
                  disabled={submitting}
                >
                  {submitting ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </section>
          ) : null}

          {transfer.Status === "CANCELLED" && transfer.CancelReason ? (
            <section className="panel customer-stmt-pending-banner">
              <strong>Cancelled by {transfer.CancelledBy || "System"} ({transfer.CancelledAt || ""})</strong>
              <p className="credit-health-note">Reason: {transfer.CancelReason}</p>
            </section>
          ) : null}

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Transfer Items</p>
                <h2>
                  {isReceivingMode ? "Confirm Arrived Quantities" : "Transferred Stock Lots"}
                </h2>
              </div>
              {isReceivingMode ? (
                <div className="header-actions">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => setReceivingMode(false)}
                    disabled={submitting}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="primary-action"
                    onClick={() => void submitReceive()}
                    disabled={submitting}
                  >
                    {submitting ? "Receiving..." : "Post Receipt to Destination Stock"}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="table-scroll table-scroll-wide">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Lot / DOT / Batch</th>
                    <th className="text-right">Requested</th>
                    <th className="text-right">Dispatched</th>
                    <th className="text-right">Received</th>
                    <th className="text-right">Variance</th>
                    <th>Variance Reason</th>
                    <th className="text-right">Unit Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {(transfer.Lines || []).map((line) => {
                    const entry = receiveInputs[line.ID] ?? {
                      receivedQty: line.DispatchedQty,
                      varianceReason: "",
                    }
                    const previewVariance = Math.max(0, line.DispatchedQty - entry.receivedQty)

                    return (
                      <tr key={line.ID}>
                        <td>
                          <strong>{formatLineItem(transfer.Category, line)}</strong>
                        </td>
                        <td className="customer-stmt-nowrap">
                          {formatLineLot(transfer.Category, line)}
                        </td>
                        <td className="text-right">{line.RequestedQty}</td>
                        <td className="text-right">{line.DispatchedQty}</td>
                        <td className="text-right">
                          {isReceivingMode ? (
                            <input
                              type="number"
                              className="text-input stock-ctrl-qty-input"
                              min={0}
                              max={line.DispatchedQty}
                              value={entry.receivedQty}
                              onChange={(e) =>
                                setReceiveInputs((prev) => ({
                                  ...prev,
                                  [line.ID]: {
                                    ...entry,
                                    receivedQty: Math.min(
                                      line.DispatchedQty,
                                      Math.max(0, Number(e.target.value) || 0),
                                    ),
                                  },
                                }))
                              }
                              disabled={submitting}
                            />
                          ) : (
                            line.ReceivedQty
                          )}
                        </td>
                        <td className="text-right">
                          {isReceivingMode ? (
                            previewVariance > 0 ? (
                              <strong className="text-danger">{previewVariance}</strong>
                            ) : (
                              "0"
                            )
                          ) : line.VarianceQty > 0 ? (
                            <strong className="text-danger">{line.VarianceQty}</strong>
                          ) : (
                            "0"
                          )}
                        </td>
                        <td>
                          {isReceivingMode ? (
                            previewVariance > 0 ? (
                              <input
                                type="text"
                                className="text-input"
                                value={entry.varianceReason}
                                onChange={(e) =>
                                  setReceiveInputs((prev) => ({
                                    ...prev,
                                    [line.ID]: { ...entry, varianceReason: e.target.value },
                                  }))
                                }
                                placeholder="Required: explain shortage..."
                                disabled={submitting}
                                required
                              />
                            ) : (
                              "—"
                            )
                          ) : (
                            line.VarianceReason || "—"
                          )}
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          {formatLKR(line.UnitCost)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {transfer.Notes ? (
              <p className="secondary-text stock-ctrl-detail-notes">
                <strong>Notes:</strong> {transfer.Notes}
              </p>
            ) : null}
          </section>
        </>
      ) : null}

      <PrinterModal isOpen={isPrinterModalOpen} onClose={closePrinterModal} />
    </main>
  )
}
