import { Link } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { INVOICE_STATUS_CODES } from "../../invoice/models/invoice"
import type { InquiryDeliveryRecord } from "../models/inquiry"

type InquiryDeliveriesCardProps = {
  deliveries: InquiryDeliveryRecord[]
  hasLinkedSo: boolean
  isPaymentCompleted?: boolean
  completingDeliveryId?: number | null
  payingDeliveryId?: number | null
  disabled?: boolean
  onCompleteDelivery: (delivery: InquiryDeliveryRecord) => void
  onPayDelivery?: (delivery: InquiryDeliveryRecord) => void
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

export function InquiryDeliveriesCard({
  deliveries,
  hasLinkedSo,
  isPaymentCompleted = false,
  completingDeliveryId,
  payingDeliveryId,
  disabled = false,
  onCompleteDelivery,
  onPayDelivery,
}: InquiryDeliveriesCardProps) {
  const { hasPermission } = useAuthorization()
  const canViewSo = hasPermission("so.view")

  const pendingCount = deliveries.filter((d) => Number(d.IsCompleted ?? 1) === 0).length
  const completedCount = deliveries.filter((d) => Number(d.IsCompleted ?? 1) === 1).length

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <h2>Deliveries</h2>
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
        <p className="secondary-text">
          {hasLinkedSo
            ? "No deliveries have been created in the linked Sales Order yet. Once a delivery is created, you can complete it here."
            : "Convert this inquiry to a Sales Order and create deliveries to manage delivery completion here."}
        </p>
      ) : (
        <ul className="delivery-record-list">
          {deliveries.map((delivery) => {
            const isCompleted = Number(delivery.IsCompleted ?? 1) === 1
            const totalQty =
              delivery.TotalQty ??
              delivery.Lines.reduce((sum, line) => sum + (Number(line.Qty) || 0), 0)
            const isCompleting = completingDeliveryId === delivery.ID
            const isPaying = payingDeliveryId === delivery.ID
            const invoice = delivery.Invoice ?? null
            const paymentStatus = invoice ? getDeliveryInvoiceStatusBadge(invoice.Status) : null
            const deliveryAmount = Number(delivery.DeliveryAmount ?? 0) || 0
            const balanceDue = invoice ? Number(invoice.BalanceDue ?? 0) : deliveryAmount
            const canPayDelivery = Boolean(
              onPayDelivery &&
                !isPaymentCompleted &&
                invoice?.Status !== INVOICE_STATUS_CODES.CANCELLED &&
                balanceDue > 0,
            )

            return (
              <li key={delivery.ID} className="delivery-record">
                <div className="delivery-record-header">
                  <div className="delivery-record-main">
                    <div className="delivery-title-row">
                      <span className="delivery-record-title">
                        Delivery #{delivery.ID} · {delivery.DeliveryDate}
                      </span>
                      <StatusBadge
                        label={isCompleted ? "Completed" : "Pending Completion"}
                        tone={isCompleted ? "completed" : "pending"}
                      />
                    </div>
                    <span className="delivery-record-sub">
                      {canViewSo ? (
                        <Link className="link" to={`/sales-orders/${delivery.SoID}`}>
                          SO #{delivery.SoID}
                        </Link>
                      ) : (
                        <>SO #{delivery.SoID}</>
                      )}{" "}
                      · {delivery.Lines.length} line{delivery.Lines.length === 1 ? "" : "s"} ·{" "}
                      {totalQty} unit{totalQty === 1 ? "" : "s"}
                      {delivery.GatePassNo ? ` · Gate Pass ${delivery.GatePassNo}` : ""}
                    </span>
                    {isCompleted && (delivery.CompletedByName || delivery.CompletedAt) ? (
                      <span className="delivery-readiness-sub">
                        Completed
                        {delivery.CompletedByName ? ` by ${delivery.CompletedByName}` : ""}
                        {delivery.CompletedAt ? ` on ${delivery.CompletedAt}` : ""}
                      </span>
                    ) : null}
                    {invoice && paymentStatus ? (
                      <div className="delivery-record-payment-summary">
                        <span className="delivery-record-invoice-code">
                          {invoice.InvoiceNumber || `Invoice #${invoice.InvoiceID}`}
                        </span>
                        <StatusBadge label={paymentStatus.label} tone={paymentStatus.tone} />
                        <span className="delivery-record-sub">
                          Paid Rs {invoice.AmountPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | Due Rs{" "}
                          {invoice.BalanceDue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    ) : deliveryAmount > 0 ? (
                      <span className="delivery-readiness-sub">
                        Delivery Total Rs {deliveryAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    ) : null}
                    {delivery.Notes ? (
                      <span className="delivery-record-note">{delivery.Notes}</span>
                    ) : null}
                  </div>
                  {(!isCompleted || canPayDelivery) ? (
                    <div className="header-actions">
                      {canPayDelivery ? (
                        <PermissionGate permission="inquiry.edit">
                          <button
                            type="button"
                            className="secondary-action table-action"
                            onClick={() => onPayDelivery?.(delivery)}
                            disabled={disabled || completingDeliveryId != null || payingDeliveryId != null}
                            title={`Record payment for Delivery #${delivery.ID}`}
                          >
                            {isPaying ? "Loading..." : "Add payment"}
                          </button>
                        </PermissionGate>
                      ) : null}
                      {!isCompleted ? (
                        <PermissionGate permission="inquiry.edit">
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

                {delivery.Lines.length > 0 ? (
                  <div className="table-scroll delivery-record-body">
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
                        {delivery.Lines.map((line) => (
                          <tr key={line.ID}>
                            <td>
                              {line.Size
                                ? `${line.Brand || "NA"} / ${line.Size || "NA"} - ${line.Pattern || "NA"}`
                                : `${line.Brand || "NA"} / ${line.Model || "NA"} (${line.Capacity || "NA"} ${line.Voltage || "NA"})`}
                            </td>
                            <td>{line.LocationName || "NA"}</td>
                            <td>{line.BatchCode || line.DOT || "-"}</td>
                            <td className="text-right font-bold">{line.Qty}</td>
                          </tr>
                        ))}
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
