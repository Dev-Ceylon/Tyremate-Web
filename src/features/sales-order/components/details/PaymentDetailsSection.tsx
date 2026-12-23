import { Wallet } from "lucide-react"
import type { SoDetailedRecord, SoPaymentRecord } from "../../models/salesOrder"
import { StatusBadge } from "../../../../shared/ui/StatusBadge"
import { PaymentDetailCard } from "./PaymentDetailCard"
import { useReceiptViewer } from "../../hooks/useReceiptViewer"
import { ReceiptPreviewModal } from "../../../../shared/payment/ui/ReceiptPreviewModal"

type PaymentDetailsSectionProps = {
  order: SoDetailedRecord
  subtitle?: string
  showMakePayment: boolean
  onMakePayment: () => void
  onCompleteCheque: (paymentId?: number) => void
  disabled?: boolean
  /** Called after a stored receipt is uploaded/replaced/removed so the parent can refetch. */
  onReceiptsChanged?: () => void | Promise<void>
  onPrintCustomerReceipt: (payment: SoPaymentRecord) => void
  onDownloadCustomerReceipt: (payment: SoPaymentRecord) => void
  printingReceiptPaymentId: number | null
  downloadingReceiptPaymentId: number | null
  onPrintSummaryReceipt: () => void
  onDownloadSummaryReceipt: () => void
  isPrintingSummaryReceipt: boolean
  isDownloadingSummaryReceipt: boolean
}

export function PaymentDetailsSection({
  order,
  subtitle,
  showMakePayment,
  onMakePayment,
  onCompleteCheque,
  disabled = false,
  onReceiptsChanged,
  onPrintCustomerReceipt,
  onDownloadCustomerReceipt,
  printingReceiptPaymentId,
  downloadingReceiptPaymentId,
  onPrintSummaryReceipt,
  onDownloadSummaryReceipt,
  isPrintingSummaryReceipt,
  isDownloadingSummaryReceipt,
}: PaymentDetailsSectionProps) {
  const payments = order.Payments ?? []
  const hasAdvance = payments.some((p) => p.IsAdvance)
  const hasNonAdvance = payments.some((p) => !p.IsAdvance)
  const paymentStatus = order.IsPaymentCompleted !== undefined && order.IsPaymentCompleted !== null

  const {
    isOpen: isReceiptModalOpen,
    openReceipt,
    closeReceipt,
    previewReceipts,
    previewTitle,
    manage,
  } = useReceiptViewer({ payments, onReceiptsChanged })

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Payments</p>
          <h2>Payment Details</h2>
          {(subtitle || payments.length > 0) && (
            <p className="secondary-text">
              {subtitle ??
                (hasAdvance && !hasNonAdvance
                  ? "Customer advance payment records for this sales order."
                  : hasAdvance && hasNonAdvance
                    ? "Payment and advance deposit records for this sales order."
                    : "Payment records for this sales order.")}
            </p>
          )}
        </div>
        <div className="header-actions">
          {paymentStatus ? (
            <StatusBadge
              label={order.IsPaymentCompleted === 1 ? "Completed" : "Pending"}
              tone={order.IsPaymentCompleted === 1 ? "completed" : "pending"}
            />
          ) : (
            <span className="status-badge">N/A</span>
          )}
          {showMakePayment && (
            <button className="primary-action" onClick={onMakePayment}>
              Make payment
            </button>
          )}
          {payments.length > 0 && (
            <>
              <button
                className="secondary-action"
                onClick={onPrintSummaryReceipt}
                disabled={disabled || isPrintingSummaryReceipt || isDownloadingSummaryReceipt}
              >
                {isPrintingSummaryReceipt ? "Printing summary..." : "Print all payments"}
              </button>
              <button
                className="secondary-action"
                onClick={onDownloadSummaryReceipt}
                disabled={disabled || isPrintingSummaryReceipt || isDownloadingSummaryReceipt}
              >
                {isDownloadingSummaryReceipt ? "Preparing PDF..." : "Download payment summary"}
              </button>
            </>
          )}
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="tm-section-empty-state">
          <span className="tm-section-empty-icon" aria-hidden="true">
            <Wallet size={18} />
          </span>
          <div className="tm-section-empty-body">
            <p className="tm-section-empty-title">No payments recorded yet</p>
            <p className="tm-section-empty-desc">
              {showMakePayment
                ? "Use Make payment to record a cash, bank transfer, or cheque deposit."
                : "Customer payments and advance receipts will appear here once recorded."}
            </p>
          </div>
        </div>
      ) : (
        <div className="so-payment-grid">
          {payments.map((payment, idx) => (
            <PaymentDetailCard
              key={payment.PaymentID ?? idx}
              payment={payment}
              disabled={disabled}
              onViewReceipts={openReceipt}
              onCompleteCheque={onCompleteCheque}
              onPrintCustomerReceipt={onPrintCustomerReceipt}
              onDownloadCustomerReceipt={onDownloadCustomerReceipt}
              printingReceipt={printingReceiptPaymentId === payment.PaymentID}
              downloadingReceipt={downloadingReceiptPaymentId === payment.PaymentID}
            />
          ))}
        </div>
      )}

      <ReceiptPreviewModal
        isOpen={isReceiptModalOpen}
        onClose={closeReceipt}
        receipts={previewReceipts}
        title={previewTitle}
        manage={manage}
      />
    </section>
  )
}
