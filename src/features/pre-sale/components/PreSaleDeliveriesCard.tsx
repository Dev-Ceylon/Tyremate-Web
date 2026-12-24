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
          <h2>Deliveries</h2>
          <p className="hero-text">
            Track delivery completion, gate passes, and per-delivery payments.
          </p>
        </div>
        <div className="header-actions">
          {pendingCount > 0 ? (
            <StatusBadge label={`${pendingCount} Ready to Deliver`} tone="approved" />
          ) : null}
          <span className="stat-badge">
            {completedCount} completed · {deliveries.length} total
          </span>
        </div>
      </div>

      {deliveries.length === 0 ? (
        <p className="hero-text">
          {hasLinkedSo
            ? "A Sales Order is linked, but no deliveries have been recorded yet."
            : "Convert this pre sale to a Sales Order and create deliveries to manage delivery completion here."}
        </p>
      ) : (
        <div className="deliveries-list">
          {deliveries.map((delivery) => {
            const isCompleted = Number(delivery.IsCompleted ?? 1) === 1
            const isCompleting = completingDeliveryId === delivery.ID
            const isPaying = payingDeliveryId === delivery.ID
            const lines = delivery.Lines ?? []
            const totalUnits = lines.reduce((sum, l) => sum + (Number(l.Qty) || 0), 0)
            const gatePass = delivery.GatePass
            const invoice = delivery.Invoice
            const isInvoicePaid = invoice?.Status === INVOICE_STATUS_CODES.PAID
            const isInvoiceCancelled = invoice?.Status === INVOICE_STATUS_CODES.CANCELLED
            const showPayButton = Boolean(
              onPayDelivery &&
                isCompleted &&
                !isPaymentCompleted &&
                !isInvoicePaid &&
                !isInvoiceCancelled,
            )

            return (
              <div
                key={delivery.ID}
                className={`delivery-record-card ${
                  isCompleted ? "delivery-record-completed" : "delivery-record-pending"
                }`}
              >
                <div className="delivery-record-header">
                  <div className="delivery-record-meta">
                    <span className="delivery-record-title">
                      <Package size={16} aria-hidden="true" />
                      <span>
                        {delivery.DeliveryNumber || `Delivery #${delivery.ID}`}
                      </span>
                    </span>
                    <StatusBadge
                      label={isCompleted ? "Completed" : "Ready to Deliver"}
                      tone={isCompleted ? "completed" : "approved"}
                    />
                    <span className="delivery-record-chip">
                      <Calendar size={13} aria-hidden="true" />
                      <span>{delivery.DeliveryDate}</span>
                    </span>
                    {canViewSo ? (
                      <Link className="link delivery-record-so-link" to={`/sales-orders/${delivery.SoID}`}>
                        SO #{delivery.SoID}
                      </Link>
                    ) : (
                      <span className="delivery-record-chip">SO #{delivery.SoID}</span>
                    )}
                    <span className="delivery-record-chip">
                      {lines.length} line{lines.length === 1 ? "" : "s"} · {totalUnits} unit
                      {totalUnits === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="delivery-record-actions">
                    {gatePass?.GatePassNo ? (
                      <span className="gatepass-pill gatepass-pill-issued">
                        <ShieldCheck size={14} aria-hidden="true" />
                        <span>Gate Pass {gatePass.GatePassNo}</span>
                      </span>
                    ) : gatePass && gatePass.Issued === false ? (
                      <span className="gatepass-pill gatepass-pill-withheld">
                        <Clock size={14} aria-hidden="true" />
                        <span>
                          Gate Pass Pending
                          {Number(gatePass.Shortfall || 0) > 0
                            ? ` (Shortfall Rs ${formatMoney(Number(gatePass.Shortfall))})`
                            : ""}
                        </span>
                      </span>
                    ) : null}

                    {!isCompleted ? (
                      <PermissionGate permission="presale.edit">
                        <button
                          type="button"
                          className="primary-action"
                          disabled={disabled || isCompleting}
                          onClick={() => onCompleteDelivery(delivery)}
                        >
                          <CheckCircle2 size={15} aria-hidden="true" />
                          <span>{isCompleting ? "Completing..." : "Mark Completed"}</span>
                        </button>
                      </PermissionGate>
                    ) : null}

                    {showPayButton ? (
                      <PermissionGate permission="presale.edit">
                        <button
                          type="button"
                          className="primary-action"
                          disabled={disabled || isPaying}
                          onClick={() => onPayDelivery?.(delivery)}
                        >
                          <Receipt size={15} aria-hidden="true" />
                          <span>{isPaying ? "Paying..." : "Pay Delivery"}</span>
                        </button>
                      </PermissionGate>
                    ) : null}
                  </div>
                </div>

                {isCompleted && (delivery.CompletedByName || delivery.CompletedAt) ? (
                  <div className="delivery-completed-banner">
                    <UserCheck size={14} aria-hidden="true" />
                    <span>
                      Completed
                      {delivery.CompletedByName ? ` by ${delivery.CompletedByName}` : ""}
                      {delivery.CompletedAt ? ` on ${delivery.CompletedAt}` : ""}
                    </span>
                  </div>
                ) : null}

                {invoice ? (
                  <div className="delivery-invoice-row">
                    <FileText size={14} aria-hidden="true" />
                    <Link className="link" to={`/invoices/${invoice.InvoiceID}`}>
                      {invoice.InvoiceNumber}
                    </Link>
                    <StatusBadge
                      label={getDeliveryInvoiceStatusBadge(invoice.Status).label}
                      tone={getDeliveryInvoiceStatusBadge(invoice.Status).tone}
                    />
                    <span className="secondary-text text-xs">
                      Paid Rs {formatMoney(Number(invoice.PaidAmount || 0))} · Due Rs{" "}
                      {formatMoney(Number(invoice.BalanceDue || 0))}
                    </span>
                  </div>
                ) : null}

                {lines.length > 0 ? (
                  <div className="table-scroll tm-table-scroll">
                    <table className="product-table">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Location</th>
                          <th>DOT</th>
                          <th className="text-right">Qty</th>
                          <th className="text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((line) => {
                          const label = line.ProductName
                            ? `${line.ProductCode ? `${line.ProductCode} · ` : ""}${line.ProductName}`
                            : line.TyreBrand
                              ? `${line.TyreBrand} ${line.TyreSize || ""} ${line.TyrePattern || ""}`.trim()
                              : line.BatteryBrand
                                ? `${line.BatteryBrand} ${line.BatteryModel || ""} ${line.BatteryCapacity || ""}`.trim()
                                : `Line #${line.ID}`
                          return (
                            <tr key={line.ID}>
                              <td>{label}</td>
                              <td>{line.LocationName || "-"}</td>
                              <td>{line.DOT || "-"}</td>
                              <td className="text-right">{line.Qty}</td>
                              <td className="text-right">
                                Rs {formatMoney(Number(line.Amount ?? 0))}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                {delivery.Notes ? (
                  <p className="delivery-record-notes">{delivery.Notes}</p>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
