"use client"
import { useCallback } from "react"
import { Link, Navigate } from "@/lib/router"
import { ProductFormDialog } from "../../products/components/ProductFormDialog"
import { CreateCustomerDialog } from "../../master-data/customers/components/CreateCustomerDialog"
import { CustomerCreditBanner } from "../../master-data/customers/components/CustomerCreditBanner"
import { WalkinCustomerFields } from "../../../shared/walkinCustomer/ui/WalkinCustomerFields"
import { PaymentModalController } from "../../../shared/payment/ui/PaymentModalController"
import { WorkflowProgressOverlay } from "../../../shared/ui/WorkflowProgressOverlay"
import { CustomerSearchSelect } from "../components/CustomerSearchSelect"
import { GatePassPaymentOverrideModal } from "../components/GatePassPaymentOverrideModal"
import { UnifiedQuantitySelectModal } from "../components/UnifiedQuantitySelectModal"
import { UnifiedSalesOrderLineRow } from "../components/UnifiedSalesOrderLineRow"
import { useUnifiedSalesOrderCreatePage } from "../hooks/useUnifiedSalesOrderCreatePage"

export default function UnifiedSalesOrderCreatePage() {
  const {
    canCreate,
    canManageProducts,
    isFromInquiry,
    productTypes,
    customers,
    customerTotalCount,
    loadingCustomers,
    customerMode,
    selectedCustomerId,
    walkinCustomer,
    walkinCustomerErrors,
    creditEvaluation,
    creditEvaluationLoading,
    creditEvaluationError,
    creditOverride,
    setCreditOverride,
    isCreateCustomerOpen,
    orderDate,
    lines,
    stockByProductId,
    netTotal,
    takingAmount,
    hasTakingNow,
    shortfallSummary,
    submitting,
    workflowStatusText,
    createdSoId,
    error,
    isCreateProductOpen,
    managedStockLine,
    isPaymentModalOpen,
    paymentForm,
    pendingGatePass,
    isIssuingOverride,
    handleChangeCustomerMode,
    handleSelectCustomer,
    handleSearchCustomers,
    handleChangeWalkinCustomer,
    handleOpenCreateCustomer,
    handleCloseCreateCustomer,
    handleCustomerCreated,
    handleAddLine,
    handleRemoveLine,
    handleSelectLineProduct,
    handleUpdateLine,
    handleChangeLineQty,
    handleChangeLineTakeNow,
    handleOpenManageStock,
    handleCloseManageStock,
    handleConfirmManageStock,
    handleOpenCreateProduct,
    handleCloseCreateProduct,
    handleProductCreated,
    handleFormSubmit,
    handleOpenAdvancePayment,
    handleClosePaymentModal,
    handlePaymentModalConfirm,
    handleSkipPayment,
    finishWithGatePassWithheld,
    handleIssueGatePassOverride,
  } = useUnifiedSalesOrderCreatePage()

  const handleSelectRegisteredMode = useCallback(() => {
    handleChangeCustomerMode("registered")
  }, [handleChangeCustomerMode])

  const handleSelectWalkinMode = useCallback(() => {
    handleChangeCustomerMode("walkin")
  }, [handleChangeCustomerMode])

  if (!canCreate) {
    return <Navigate to="/sales-orders" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales · New Order</p>
          <h1>Create Sales Order</h1>
          <p className="hero-text">
            Sell any mix of Tyres, Batteries, Lubricants, Alloys, or custom products in one Sales Order.
          </p>
        </div>
        <div className="header-actions">
          <Link className="ghost-link" to="/sales-orders">
            Back to Orders
          </Link>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="table-panel panel panel-strong">
        <form className="login-form" onSubmit={handleFormSubmit}>
          <div className="login-form-full-span so-customer-top-row">
            <div className="filter-tabs customer-mode-tabs">
              <button
                type="button"
                className={`filter-tab ${customerMode === "registered" ? "filter-tab-active" : ""}`}
                onClick={handleSelectRegisteredMode}
                disabled={submitting}
              >
                Registered Customer
              </button>
              <button
                type="button"
                className={`filter-tab ${customerMode === "walkin" ? "filter-tab-active" : ""}`}
                onClick={handleSelectWalkinMode}
                disabled={submitting}
              >
                Walk-in Customer
              </button>
            </div>
            <div className="po-date-badge">
              <span className="po-date-label">Date</span>
              <strong>{orderDate}</strong>
            </div>
          </div>

          {customerMode === "registered" ? (
            <>
              <label className="field-label">
                Customer *
                <CustomerSearchSelect
                  customers={customers}
                  value={selectedCustomerId}
                  onChange={handleSelectCustomer}
                  onSearchChange={handleSearchCustomers}
                  totalCount={customerTotalCount}
                  disabled={submitting}
                  loading={loadingCustomers}
                  required
                />
              </label>

              <div className="header-actions form-inline-action">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={handleOpenCreateCustomer}
                  disabled={submitting}
                >
                  + New Customer
                </button>
              </div>

              {selectedCustomerId !== "" && (
                <div className="login-form-full-span">
                  <CustomerCreditBanner
                    evaluation={creditEvaluation ?? null}
                    loading={creditEvaluationLoading}
                    error={creditEvaluationError}
                    mode="sales-order"
                    override={creditOverride}
                    onChangeOverride={setCreditOverride}
                    disabled={submitting}
                  />
                </div>
              )}
            </>
          ) : (
            <WalkinCustomerFields
              value={walkinCustomer}
              onChange={handleChangeWalkinCustomer}
              errors={walkinCustomerErrors}
              disabled={submitting}
            />
          )}

          <div className="login-form-full-span table-panel-header">
            <h2>Order Items</h2>
            <button type="button" className="secondary-action" onClick={handleAddLine} disabled={submitting}>
              + Add Product Line
            </button>
          </div>

          {shortfallSummary.totalQty > 0 && (
            <div className="info-banner login-form-full-span">
              <strong>Auto-PO Notice:</strong> Stock shortfall of{" "}
              <strong>{shortfallSummary.totalQty}</strong> unit(s) across{" "}
              <strong>{shortfallSummary.lineCount}</strong> line(s). An automated Pending Purchase Order
              will be created and linked when this Sales Order is saved.
            </div>
          )}

          <div className="table-scroll table-scroll-wide so-order-lines-scroll login-form-full-span">
            <table className="product-table so-form-table so-order-lines-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Unit Price</th>
                  <th>Discount (%)</th>
                  <th>Qty &amp; Stock</th>
                  {!isFromInquiry && <th>Take Now</th>}
                  <th className="text-right">Need To Order</th>
                  <th className="text-right">Line Total</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <UnifiedSalesOrderLineRow
                    key={line.id}
                    line={line}
                    index={index}
                    productTypes={productTypes}
                    availableStock={line.product ? (stockByProductId[line.product.Id] ?? 0) : 0}
                    canManageProducts={canManageProducts}
                    canRemove={lines.length > 1}
                    isFromInquiry={isFromInquiry}
                    submitting={submitting}
                    onSelectProduct={handleSelectLineProduct}
                    onUpdate={handleUpdateLine}
                    onChangeQty={handleChangeLineQty}
                    onChangeTakeNow={handleChangeLineTakeNow}
                    onManageStock={handleOpenManageStock}
                    onOpenCreateProduct={handleOpenCreateProduct}
                    onRemove={handleRemoveLine}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <div className="so-unified-footer login-form-full-span">
            <div className="so-unified-totals">
              <div>
                <span className="secondary-text">Net Order Total: </span>
                <strong>
                  Rs {netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
              {hasTakingNow && (
                <div>
                  <span className="secondary-text">Taking Now: </span>
                  <strong>
                    Rs {takingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </div>
              )}
            </div>
            <div className="header-actions form-submit-row">
              <Link className="secondary-action" to="/sales-orders">
                Cancel
              </Link>
              {!hasTakingNow && (
                <button
                  type="button"
                  className="secondary-action"
                  onClick={handleOpenAdvancePayment}
                  disabled={submitting}
                >
                  Create with Advance Payment
                </button>
              )}
              <button type="submit" className="primary-action" disabled={submitting}>
                {submitting
                  ? "Creating..."
                  : hasTakingNow
                    ? "Proceed to Payment & Deliver"
                    : "Create Sales Order"}
              </button>
            </div>
          </div>
        </form>
      </section>

      <CreateCustomerDialog
        isOpen={isCreateCustomerOpen}
        onClose={handleCloseCreateCustomer}
        onCreated={handleCustomerCreated}
      />

      <ProductFormDialog
        isOpen={isCreateProductOpen}
        productTypes={productTypes}
        initialItem={null}
        onClose={handleCloseCreateProduct}
        onSaved={handleProductCreated}
      />

      <UnifiedQuantitySelectModal
        isOpen={managedStockLine !== null && managedStockLine.product !== null}
        product={managedStockLine?.product ?? null}
        initialQty={managedStockLine?.quantity ?? 1}
        initialAllocations={managedStockLine?.allocations ?? []}
        onClose={handleCloseManageStock}
        onConfirm={handleConfirmManageStock}
      />

      <PaymentModalController
        isOpen={isPaymentModalOpen}
        onClose={handleClosePaymentModal}
        onConfirm={handlePaymentModalConfirm}
        confirmLabel={hasTakingNow ? "Pay & Deliver Now" : "Confirm Advance Payment & Create SO"}
        onSkip={handleSkipPayment}
        skipLabel={hasTakingNow ? "Skip Payment & Deliver" : "Create SO (No Advance)"}
        submitting={submitting}
        statusText={submitting ? workflowStatusText : null}
        form={paymentForm}
      />

      <GatePassPaymentOverrideModal
        isOpen={pendingGatePass !== null}
        shortfall={pendingGatePass?.eligibility.Shortfall ?? 0}
        settledAmount={pendingGatePass?.eligibility.SettledAmount ?? 0}
        requiredCoverage={pendingGatePass?.eligibility.RequiredCoverage ?? 0}
        submitting={isIssuingOverride}
        onIssueAnyway={handleIssueGatePassOverride}
        onKeepWithheld={finishWithGatePassWithheld}
      />

      <WorkflowProgressOverlay
        open={submitting && !isPaymentModalOpen && pendingGatePass === null}
        title={workflowStatusText || "Processing..."}
        createdSoId={createdSoId}
      />
    </main>
  )
}
