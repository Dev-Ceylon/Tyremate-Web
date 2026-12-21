import { Link, Navigate, useNavigate } from "@/lib/router"
import { useInquiryDetails } from "../hooks/useInquiryDetails"
import { useInquiryDetailsActions } from "../hooks/useInquiryDetailsActions"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import PermissionGate from "../../../shared/components/PermissionGate"
import { WALKIN_CUSTOMER_FIELDS } from "../../../shared/walkinCustomer/models/walkinCustomer"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { LoadingState } from "../../../shared/ui/progress"
import { LinkedSalesOrdersCard } from "../components/LinkedSalesOrdersCard"
import { InquiryDeliveriesCard } from "../components/InquiryDeliveriesCard"
import { InquirySpecificationsCard } from "../components/InquirySpecificationsCard"
import { InquiryUnifiedItemsTable } from "../components/InquiryUnifiedItemsTable"
import { ViolationSection } from "../../violations/components/ViolationSection"
import { PaymentDetailsSection } from "../../sales-order/components/details/PaymentDetailsSection"
import { PaymentModalController } from "../../../shared/payment/ui/PaymentModalController"
import { PrinterModal } from "../../printer/components/PrinterModal"

export default function InquiryDetailsPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const { inquiry, violations, summary, loading, error, refresh } = useInquiryDetails()
  const {
    completingDeliveryId,
    handleCompleteDelivery,
    handleApproveViolation,
    paymentOrderView,
    paymentForm,
    paymentSubtitle,
    paymentModalConfirmLabel,
    paymentTargetDelivery,
    showMakePaymentButton,
    isPaymentModalOpen,
    openInquiryPaymentModal,
    openDeliveryPaymentModal,
    closePaymentModal,
    isSubmittingPayment,
    isBusyPaymentAction,
    handleMakePayment,
    handleCompleteCheque,
    printPaymentReceipt,
  } = useInquiryDetailsActions({ inquiry, refresh })

  if (!hasPermission("inquiry.view")) return <Navigate to="/inquiries" replace />
  if (loading) return <main className="app-shell"><LoadingState message="Loading inquiry details…" /></main>
  if (error || !inquiry || !summary) {
    return <main className="app-shell"><p className="hero-text error-text">{error || "Inquiry not found"}</p></main>
  }

  const {
    isBattery,
    rawItems,
    totalQty,
    totalValue,
    deliveryReadiness,
    walkinCustomer,
    registeredCustomer,
  } = summary

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales Inquiry Detail</p>
          <h1>Inquiry #{inquiry.InquiryID}</h1>
          <p className="hero-text">Detailed breakdown of customer requirements and specification tracking.</p>
        </div>
        <div className="header-actions">
          <PermissionGate permission="so.create">
            <button
              className="primary-action"
              onClick={() => navigate(`/sales-orders/new?inquiryId=${inquiry.InquiryID}`)}
            >
              Create Sales Order
            </button>
          </PermissionGate>
          <button className="secondary-action" onClick={() => navigate("/inquiries")}>
            Back to List
          </button>
        </div>
      </section>

      <section className="content-grid">
        <div className="info-panel panel panel-strong">
          <p className="section-label">Inquiry Summary</p>
          <div className="detail-card-grid">
            <div className="detail-card-row">
              <span className="detail-card-key">Category</span>
              <span className="detail-card-val">
                <span className={`status-badge ${isBattery ? "status-pending" : "status-approved"}`}>
                  {isBattery ? "Batteries" : "Tyres"}
                </span>
              </span>
            </div>
            {walkinCustomer ? (
              <>
                <div className="detail-card-row">
                  <span className="detail-card-key">Customer</span>
                  <span className="detail-card-val">
                    {walkinCustomer.CustomerName} (Walk-in)
                  </span>
                </div>
                {/* Derived from the shared schema so a new walk-in field shows up here automatically. */}
                {WALKIN_CUSTOMER_FIELDS.filter((field) => field.key !== "CustomerName").map((field) => {
                  const value = walkinCustomer[field.key]
                  if (!value) return null
                  return (
                    <div className="detail-card-row" key={field.key}>
                      <span className="detail-card-key">{field.label}</span>
                      <span className="detail-card-val">{value}</span>
                    </div>
                  )
                })}
              </>
            ) : (
              <div className="detail-card-row">
                <span className="detail-card-key">Customer</span>
                <span className="detail-card-val">
                  {registeredCustomer?.CustomerCode
                    ? `${registeredCustomer.CustomerCode} - ${registeredCustomer.CustomerName}`
                    : registeredCustomer?.CustomerName ||
                      (inquiry.CustomerID ? `Customer #${inquiry.CustomerID}` : "-")}
                </span>
              </div>
            )}
            <div className="detail-card-row">
              <span className="detail-card-key">Date Created</span>
              <span className="detail-card-val">{inquiry.Date}</span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Requested Date</span>
              <span className="detail-card-val">{inquiry.RequestedDate || "-"}</span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Status</span>
              <span className="detail-card-val">
                {inquiry.IsCompleted ? (
                  <span className="status-badge status-completed">Completed</span>
                ) : (
                  <span className="status-badge status-pending">Pending</span>
                )}
              </span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Conversion</span>
              <span className="detail-card-val">
                {inquiry.ConvertedSOID ? (
                  <Link className="link" to={`/sales-orders/${inquiry.ConvertedSOID}`}>
                    <span className="status-badge status-completed">SO #{inquiry.ConvertedSOID}</span>
                  </Link>
                ) : (
                  <span className="status-badge status-pending">Not Converted</span>
                )}
              </span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Delivery Readiness</span>
              <span className="detail-card-val delivery-readiness-inline">
                <StatusBadge label={deliveryReadiness.label} tone={deliveryReadiness.tone} />
                <span className="delivery-readiness-sub">{deliveryReadiness.detailText}</span>
              </span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Payment Status</span>
              <span className="detail-card-val delivery-readiness-inline">
                <StatusBadge
                  label={inquiry.IsPaymentCompleted === 1 ? "Completed" : "Pending"}
                  tone={inquiry.IsPaymentCompleted === 1 ? "completed" : "pending"}
                />
                <span className="delivery-readiness-sub">
                  Paid Rs {(inquiry.SettledAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  {" · "}
                  Due Rs {(inquiry.RemainingAmount ?? totalValue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="info-panel panel panel-strong">
          <p className="section-label">Additional Notes</p>
          <div className="detail-notes-block">
            <p>{inquiry.Notes || "No additional notes provided for this inquiry."}</p>
          </div>
        </div>
      </section>

      {inquiry.items && inquiry.items.length > 0 ? (
        <InquiryUnifiedItemsTable items={inquiry.items} />
      ) : (
        <InquirySpecificationsCard
          inquiryId={inquiry.InquiryID}
          isBattery={isBattery}
          items={rawItems}
          totalQty={totalQty}
          totalValue={totalValue}
        />
      )}

      <PermissionGate permission="violations.view">
        <ViolationSection
          violations={violations}
          onApprove={handleApproveViolation}
          onViewDetails={(violationId) => navigate(`/deviations/${violationId}`)}
        />
      </PermissionGate>

      {paymentOrderView && ((inquiry.Payments?.length ?? 0) > 0 || showMakePaymentButton || inquiry.IsPaymentCompleted !== 1) && (
        <PaymentDetailsSection
          order={paymentOrderView}
          subtitle={paymentSubtitle}
          showMakePayment={showMakePaymentButton}
          onMakePayment={openInquiryPaymentModal}
          onCompleteCheque={handleCompleteCheque}
          onReceiptsChanged={() => void refresh()}
          onPrintCustomerReceipt={printPaymentReceipt.handlePrint}
          onDownloadCustomerReceipt={printPaymentReceipt.handleDownload}
          printingReceiptPaymentId={printPaymentReceipt.printingPaymentId}
          downloadingReceiptPaymentId={printPaymentReceipt.downloadingPaymentId}
          onPrintSummaryReceipt={printPaymentReceipt.handlePrintSummary}
          onDownloadSummaryReceipt={printPaymentReceipt.handleDownloadSummary}
          isPrintingSummaryReceipt={printPaymentReceipt.isPrintingSummary}
          isDownloadingSummaryReceipt={printPaymentReceipt.isDownloadingSummary}
          disabled={isBusyPaymentAction}
        />
      )}

      <InquiryDeliveriesCard
        deliveries={inquiry.LinkedDeliveries ?? []}
        hasLinkedSo={deliveryReadiness.hasSo}
        isPaymentCompleted={inquiry.IsPaymentCompleted === 1}
        completingDeliveryId={completingDeliveryId}
        payingDeliveryId={isSubmittingPayment ? (paymentTargetDelivery?.ID ?? null) : null}
        disabled={isBusyPaymentAction}
        onCompleteDelivery={handleCompleteDelivery}
        onPayDelivery={openDeliveryPaymentModal}
      />

      <PermissionGate permission="so.view">
        <LinkedSalesOrdersCard inquiryId={inquiry.InquiryID} />
      </PermissionGate>

      <PaymentModalController
        isOpen={isPaymentModalOpen}
        onClose={closePaymentModal}
        onConfirm={handleMakePayment}
        confirmLabel={paymentModalConfirmLabel}
        cancelLabel={paymentTargetDelivery ? "Skip payment" : undefined}
        submitting={isSubmittingPayment}
        form={paymentForm}
      />

      <PrinterModal
        isOpen={printPaymentReceipt.isPrinterModalOpen}
        onClose={printPaymentReceipt.closePrinterModal}
      />
    </main>
  )
}
