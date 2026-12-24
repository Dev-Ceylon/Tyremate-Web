import { Link } from "@/lib/router"
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Package,
  Receipt,
  ShieldCheck,
  UserCheck,
} from "lucide-react"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { INVOICE_STATUS_CODES } from "../../invoice/models/invoice"
import type { PreSaleDeliveryRecord } from "../models/preSale"

type PreSaleDeliveriesCardProps = {
  deliveries: PreSaleDeliveryRecord[]
  hasLinkedSo: boolean
  isPaymentCompleted?: boolean
  completingDeliveryId?: number | null
  payingDeliveryId?: number | null
  disabled?: boolean
  onCompleteDelivery: (delivery: PreSaleDeliveryRecord) => void
  onPayDelivery?: (delivery: PreSaleDeliveryRecord) => void
}

function getDeliveryInvoiceStatusBadge(status: string) {
  switch (status) {
    case INVOICE_STATUS_CODES.PAID:
      return { label: "Paid", tone: "completed" as const }
    case INVOICE_STATUS_CODES.PARTIALLY_PAID:
      return { label: "Partially Paid", tone: "pending" as const }
    case INVOICE_STATUS_CODES.OVERDUE:
      return { label: "Overdue", tone: "rejected" as const }
    case INVOICE_STATUS_CODES.CANCELLED:
      return { label: "Cancelled", tone: "rejected" as const }
    case INVOICE_STATUS_CODES.DRAFT:
      return { label: "Draft", tone: "pending" as const }
    default:
      return { label: "Unpaid", tone: "pending" as const }
  }
}

function formatMoney(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function PreSaleDeliveriesCard({
  deliveries,
  hasLinkedSo,
  isPaymentCompleted = false,
  completingDeliveryId,
  payingDeliveryId,
  disabled = false,
  onCompleteDelivery,
  onPayDelivery,
}: PreSaleDeliveriesCardProps) {
  const { hasPermission } = useAuthorization()
  const canViewSo = hasPermission("so.view")

  const pendingCount = deliveries.filter((d) => Number(d.IsCompleted ?? 1) === 0).length
  const completedCount = deliveries.filter((d) => Number(d.IsCompleted ?? 1) === 1).length

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Fulfillment</p>
          <h2>Deliveries</h2>
          <p className="secondary-text">
            Track delivery completion, gate passes, and per-delivery payments.
          </p>
        </div>
        <div className="header-actions">
          {pendingCount > 0 ? (
            <span className="status-badge status-pending">
              {pendingCount} pending completion
            </span>
          ) : null}
          <span className="stat-badge">
            {completedCount} completed · {deliveries.length} total
          </span>
        </div>
      </div>

      {deliveries.length === 0 ? (
        <div className="tm-section-empty-state">
          <span className="tm-section-empty-icon" aria-hidden="true">
            <Package size={18} />
          </span>
          <div className="tm-section-empty-body">
            <p className="tm-section-empty-title">No deliveries recorded yet</p>
            <p className="tm-section-empty-desc">
              {hasLinkedSo
                ? "No deliveries have been created in the linked Sales Order yet. Once a delivery is created, you can complete it here."
                : "Convert this pre sale to a Sales Order and create deliveries to manage delivery completion here."}
            </p>
          </div>
        </div>
      ) : (
        <ul className="inq-delivery-list">
          {deliveries.map((delivery) => {
            const isCompleted = Number(delivery.IsCompleted ?? 1) === 1
            const lines = delivery.Lines ?? []
            const totalQty =
              delivery.TotalQty ??
              lines.reduce((sum, line) => sum + (Number(line.Qty) || 0), 0)
            const isCompleting = completingDeliveryId === delivery.ID
            const isPaying = payingDeliveryId === delivery.ID
            const invoice = delivery.Invoice ?? null
            const paymentStatus = invoice ? getDeliveryInvoiceStatusBadge(invoice.Status) : null
            const linesAmount = lines.reduce((sum, line) => sum + (Number(line.Amount) || 0), 0)
            const deliveryAmount = Number(delivery.DeliveryAmount ?? linesAmount) || 0
            const canPayDelivery = Boolean(
              onPayDelivery &&
                !isPaymentCompleted &&
                invoice?.Status !== INVOICE_STATUS_CODES.CANCELLED &&
                (invoice ? Number(invoice.BalanceDue ?? 0) > 0 : true),
            )
            const hasAuditInfo = isCompleted && Boolean(delivery.CompletedByName || delivery.CompletedAt)
            const showBillingBar = Boolean((invoice && paymentStatus) || deliveryAmount > 0 || hasAuditInfo)
            const gatePassNo = delivery.GatePassNo ?? delivery.GatePass?.GatePassNo

            return (
              <li
                key={delivery.ID}
                className={`inq-delivery-card ${isCompleted ? "inq-delivery-card-completed" : "inq-delivery-card-pending"}`}
              >
                <div className="inq-delivery-top">
                  <div className="inq-delivery-identity">
                    <span
                      className={`inq-delivery-icon ${isCompleted ? "inq-delivery-icon-completed" : "inq-delivery-icon-pending"}`}
                      aria-hidden="true"
                    >
                      {isCompleted ? <CheckCircle2 size={18} /> : <Clock size={18} />}
                    </span>

                    <div className="inq-delivery-heading-group">
                      <div className="inq-delivery-title-line">
                        <span className="inq-delivery-title">Delivery #{delivery.ID}</span>
                        <StatusBadge
                          label={isCompleted ? "Completed" : "Pending Completion"}
                          tone={isCompleted ? "completed" : "pending"}
                        />
                        <span className="inq-delivery-date">
                          <Calendar size={13} aria-hidden="true" />
                          {delivery.DeliveryDate}
                        </span>
                      </div>

                      <div className="inq-delivery-meta-chips">
                        <span className="inq-delivery-chip">
                          <FileText size={12} aria-hidden="true" />
                          {canViewSo ? (
                            <Link className="link" to={`/sales-orders/${delivery.SoID}`}>
                              SO #{delivery.SoID}
                            </Link>
                          ) : (
                            <>SO #{delivery.SoID}</>
                          )}
                        </span>
                        <span className="inq-delivery-chip">
                          <Package size={12} aria-hidden="true" />
                          {lines.length} line{lines.length === 1 ? "" : "s"} · {totalQty} unit{totalQty === 1 ? "" : "s"}
                        </span>
                        {gatePassNo ? (
                          <span className="inq-delivery-chip">
                            <ShieldCheck size={12} aria-hidden="true" />
                            Gate Pass {gatePassNo}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {(!isCompleted || canPayDelivery) ? (
                    <div className="header-actions">
                      {canPayDelivery ? (
                        <PermissionGate permission="presale.edit">
                          <button
                            type="button"
                            className={`${isCompleted ? "primary-action" : "secondary-action"} table-action`}
                            onClick={() => onPayDelivery?.(delivery)}
                            disabled={disabled || completingDeliveryId != null || payingDeliveryId != null}
                            title={`Record payment for Delivery #${delivery.ID}`}
                          >
                            {isPaying ? "Loading..." : "Add payment"}
                          </button>
                        </PermissionGate>
                      ) : null}
                      {!isCompleted ? (
                        <PermissionGate permission="presale.edit">
                          <button
                            type="button"
                            className="primary-action table-action"
                            onClick={() => onCompleteDelivery(delivery)}
                            disabled={disabled || completingDeliveryId != null}
                          >
                            {isCompleting ? "Completing..." : "Mark Delivery Complete"}
                          </button>
                        </PermissionGate>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {showBillingBar ? (
                  <div className="inq-delivery-billing-bar">
                    <div className="inq-delivery-billing-left">
                      {invoice && paymentStatus ? (
                        <>
                          <span className="inq-delivery-invoice-label">
                            <Receipt size={14} aria-hidden="true" />
                            {invoice.InvoiceNumber || `Invoice #${invoice.InvoiceID}`}
                          </span>
                          <StatusBadge label={paymentStatus.label} tone={paymentStatus.tone} />
                          <span className="inq-delivery-amounts">
                            <span>Paid Rs {formatMoney(Number(invoice.AmountPaid ?? invoice.PaidAmount ?? 0))}</span>
                            <span className="inq-delivery-amount-sep">·</span>
                            <span className={invoice.BalanceDue > 0 ? "inq-delivery-amount-due" : undefined}>
                              Due Rs {formatMoney(Number(invoice.BalanceDue ?? 0))}
                            </span>
                          </span>
                        </>
                      ) : deliveryAmount > 0 ? (
                        <span className="inq-delivery-invoice-label">
                          <Receipt size={14} aria-hidden="true" />
                          Delivery Total Rs {formatMoney(deliveryAmount)}
                        </span>
                      ) : null}
                    </div>

                    {hasAuditInfo ? (
                      <span className="inq-delivery-audit">
                        <UserCheck size={13} aria-hidden="true" />
                        Completed
                        {delivery.CompletedByName ? ` by ${delivery.CompletedByName}` : ""}
                        {delivery.CompletedAt ? ` · ${delivery.CompletedAt}` : ""}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {delivery.Notes ? (
                  <p className="inq-delivery-note">{delivery.Notes}</p>
                ) : null}

                {lines.length > 0 ? (
                  <div className="inq-delivery-table-wrap">
                    <table className="product-table">
                      <thead>
                        <tr>
                          <th>Item (Brand / Specifications)</th>
                          <th>Location</th>
                          <th>Batch / DOT</th>
                          <th className="text-right">Qty</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((line) => {
                          const label = line.ProductName
                            ? `${line.ProductCode ? `${line.ProductCode} · ` : ""}${line.ProductName}`
                            : line.Size
                              ? `${line.Brand || "NA"} / ${line.Size || "NA"} - ${line.Pattern || "NA"}`
                              : `${line.Brand || "NA"} / ${line.Model || "NA"} (${line.Capacity || "NA"} ${line.Voltage || "NA"})`
                          return (
                            <tr key={line.ID}>
                              <td className="font-medium">{label}</td>
                              <td className="secondary-text">
                                {line.LocationName || "-"}
                              </td>
                              <td className="secondary-text">{line.DOT || line.BatchCode || "-"}</td>
                              <td className="text-right font-bold">{line.Qty}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
