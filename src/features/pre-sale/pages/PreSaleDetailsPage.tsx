"use client"
import { Link, Navigate, useNavigate } from "@/lib/router"
import { usePreSaleDetails } from "../hooks/usePreSaleDetails"
import { usePreSaleDetailsActions } from "../hooks/usePreSaleDetailsActions"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import PermissionGate from "../../../shared/components/PermissionGate"
import { WALKIN_CUSTOMER_FIELDS } from "../../../shared/walkinCustomer/models/walkinCustomer"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { LoadingState } from "../../../shared/ui/progress"
import { LinkedSalesOrdersCard } from "../components/LinkedSalesOrdersCard"
import { PreSaleDeliveriesCard } from "../components/PreSaleDeliveriesCard"
import { PreSaleUnifiedItemsTable } from "../components/PreSaleUnifiedItemsTable"
import { ViolationSection } from "../../violations/components/ViolationSection"
import { PaymentDetailsSection } from "../../sales-order/components/details/PaymentDetailsSection"
import { PaymentModalController } from "../../../shared/payment/ui/PaymentModalController"
import { PrinterModal } from "../../printer/components/PrinterModal"

export default function PreSaleDetailsPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const { preSale, violations, summary, loading, error, refresh } = usePreSaleDetails()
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
    openPreSalePaymentModal,
    openDeliveryPaymentModal,
    closePaymentModal,
    isSubmittingPayment,
    isBusyPaymentAction,
    handleMakePayment,
    handleCompleteCheque,
    printPaymentReceipt,
  } = usePreSaleDetailsActions({ preSale, refresh })

  if (!hasPermission("presale.view")) return <Navigate to="/pre-sales" replace />
  if (loading) return <main className="app-shell"><LoadingState message="Loading pre sale details…" /></main>
  if (error || !preSale || !summary) {
    return <main className="app-shell"><p className="hero-text error-text">{error || "Pre Sale not found"}</p></main>
  }

  const {
    totalValue,
    deliveryReadiness,
    walkinCustomer,
    registeredCustomer,
  } = summary

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales Pre Sale Detail</p>
          <h1>Pre Sale #PS-{preSale.PreSaleID}</h1>
          <p className="hero-text">Detailed breakdown of customer requirements and specification tracking.</p>
        </div>
        <div className="header-actions">
          <PermissionGate permission="so.create">
            <button
              className="primary-action"
              onClick={() => navigate(`/sales-orders/new?preSaleId=${preSale.PreSaleID}`)}
            >
              Create Sales Order
            </button>
          </PermissionGate>
          <button className="secondary-action" onClick={() => navigate("/pre-sales")}>
            Back to List
          </button>
        </div>
      </section>

      <section className="content-grid">
        <div className="info-panel panel panel-strong">
          <p className="section-label">Pre Sale Summary</p>
          <div className="detail-card-grid">
            <div className="detail-card-row">
              <span className="detail-card-key">Category</span>
              <span className="detail-card-val">
                <span className="status-badge status-approved">Unified</span>
              </span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Date</span>
              <span className="detail-card-val">{preSale.Date}</span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Customer</span>
              <span className="detail-card-val">
                {walkinCustomer ? (
                  <>
                    <span className="font-semibold">{walkinCustomer.CustomerName}</span>{" "}
                    <span className="status-badge status-pending">Walk-in</span>
                  </>
                ) : (
                  <>
                    {registeredCustomer?.CustomerName || preSale.CustomerName || "-"}{" "}
                    {(registeredCustomer?.CustomerCode || preSale.CustomerCode) && (
                      <span className="secondary-text">
                        ({registeredCustomer?.CustomerCode || preSale.CustomerCode})
                      </span>
                    )}
                  </>
                )}
              </span>
            </div>
            {walkinCustomer
              ? WALKIN_CUSTOMER_FIELDS.filter((f) => f.key !== "CustomerName").map((f) => {
                  const val = walkinCustomer[f.key]
                  if (!val) return null
                  return (
                    <div key={f.key} className="detail-card-row">
                      <span className="detail-card-key">{f.label}</span>
                      <span className="detail-card-val">{val}</span>
                    </div>
                  )
                })
              : null}
            <div className="detail-card-row">
              <span className="detail-card-key">Status</span>
              <span className="detail-card-val">
                {preSale.IsCompleted ? (
                  <span className="status-badge status-completed">Completed</span>
                ) : (
                  <span className="status-badge status-pending">Pending</span>
                )}
              </span>
            </div>
            <div className="detail-card-row">
              <span className="detail-card-key">Converted SO</span>
              <span className="detail-card-val">
                {preSale.ConvertedSOID ? (
                  <Link className="link" to={`/sales-orders/${preSale.ConvertedSOID}`}>
                    SO #{preSale.ConvertedSOID}
                  </Link>
                ) : (
                  <span className="secondary-text">Not Converted</span>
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
                  label={preSale.IsPaymentCompleted === 1 ? "Completed" : "Pending"}
                  tone={preSale.IsPaymentCompleted === 1 ? "completed" : "pending"}
                />
                <span className="delivery-readiness-sub">
                  Paid Rs {(preSale.SettledAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  {" · "}
                  Due Rs {(preSale.RemainingAmount ?? totalValue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="info-panel panel panel-strong">
          <p className="section-label">Additional Notes</p>
          <div className="detail-notes-block">
            <p>{preSale.Notes || "No additional notes provided for this pre sale."}</p>
          </div>
        </div>
      </section>

      <PreSaleUnifiedItemsTable items={preSale.items ?? []} />

      <PermissionGate permission="violations.view">
        <ViolationSection
          violations={violations}
          onApprove={handleApproveViolation}
          onViewDetails={(violationId) => navigate(`/deviations/${violationId}`)}
        />
      </PermissionGate>

      {paymentOrderView && ((preSale.Payments?.length ?? 0) > 0 || showMakePaymentButton || preSale.IsPaymentCompleted !== 1) && (
        <PaymentDetailsSection
          order={paymentOrderView}
          subtitle={paymentSubtitle}
          showMakePayment={showMakePaymentButton}
          onMakePayment={openPreSalePaymentModal}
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

      <PreSaleDeliveriesCard
        deliveries={preSale.LinkedDeliveries ?? []}
        hasLinkedSo={deliveryReadiness.hasSo}
        isPaymentCompleted={preSale.IsPaymentCompleted === 1}
        completingDeliveryId={completingDeliveryId}
        payingDeliveryId={isSubmittingPayment ? (paymentTargetDelivery?.ID ?? null) : null}
        disabled={isBusyPaymentAction}
        onCompleteDelivery={handleCompleteDelivery}
        onPayDelivery={openDeliveryPaymentModal}
      />

      <PermissionGate permission="so.view">
        <LinkedSalesOrdersCard preSaleId={preSale.PreSaleID} />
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
