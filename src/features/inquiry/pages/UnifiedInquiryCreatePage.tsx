"use client"
import { useCallback, type ChangeEvent } from "react"
import { AlertTriangle } from "lucide-react"
import { Link, Navigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { WalkinCustomerFields } from "../../../shared/walkinCustomer/ui/WalkinCustomerFields"
import { CreateCustomerDialog } from "../../master-data/customers/components/CreateCustomerDialog"
import { CustomerCreditBanner } from "../../master-data/customers/components/CustomerCreditBanner"
import { ProductFormDialog } from "../../products/components/ProductFormDialog"
import { CustomerSearchSelect } from "../../sales-order/components/CustomerSearchSelect"
import { UnifiedInquiryLineRow } from "../components/UnifiedInquiryLineRow"
import { useUnifiedInquiryCreatePage } from "../hooks/useUnifiedInquiryCreatePage"

export default function UnifiedInquiryCreatePage() {
  const {
    canCreate,
    canManageProducts,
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
    reminderDate,
    setReminderDate,
    notes,
    setNotes,
    lines,
    stockByProductId,
    discountViolations,
    totalAmount,
    submitting,
    error,
    isCreateCustomerOpen,
    isCreateProductOpen,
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
    handleOpenCreateProduct,
    handleCloseCreateProduct,
    handleProductCreated,
    handleSubmit,
  } = useUnifiedInquiryCreatePage()

  const handleSelectRegisteredMode = useCallback(() => {
    handleChangeCustomerMode("registered")
  }, [handleChangeCustomerMode])

  const handleSelectWalkinMode = useCallback(() => {
    handleChangeCustomerMode("walkin")
  }, [handleChangeCustomerMode])

  const handleReminderDateChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      setReminderDate(e.target.value)
    },
    [setReminderDate],
  )

  const handleNotesChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      setNotes(e.target.value)
    },
    [setNotes],
  )

  if (!canCreate) {
    return <Navigate to="/inquiries" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales · Inquiry</p>
          <h1>Create Inquiry</h1>
          <p className="hero-text">
            Quote any combination of product types (Tyres, Batteries, Lubricants, Alloys, etc.) in one inquiry.
          </p>
        </div>
        <div className="header-actions">
          <Link className="ghost-link" to="/inquiries">
            Back to Inquiries
          </Link>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="table-panel panel panel-strong">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-form-full-span po-top-bar">
            <div className="inq-date-field">
              <label className="field-label inq-date-label">
                <span className="po-date-label">Follow-up Reminder Date</span>
                <input
                  type="date"
                  className="text-input inq-date-input"
                  value={reminderDate}
                  onChange={handleReminderDateChange}
                  disabled={submitting}
                  required
                />
              </label>
            </div>
          </div>

          <div className="login-form-full-span">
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
                <PermissionGate permission="customers.manage">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={handleOpenCreateCustomer}
                    disabled={submitting}
                  >
                    + New Customer
                  </button>
                </PermissionGate>
              </div>

              {selectedCustomerId !== "" && (
                <div className="login-form-full-span">
                  <CustomerCreditBanner
                    evaluation={creditEvaluation ?? null}
                    loading={creditEvaluationLoading}
                    error={creditEvaluationError}
                    mode="inquiry"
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
            <h2>Product Lines</h2>
            <button
              type="button"
              className="secondary-action"
              onClick={handleAddLine}
              disabled={submitting}
            >
              + Add Product Line
            </button>
          </div>

          <div className="table-scroll table-scroll-wide so-order-lines-scroll login-form-full-span">
            <table className="product-table so-form-table so-order-lines-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-center">Unit Price</th>
                  <th>Discount (%)</th>
                  <th>Qty</th>
                  <th className="text-center">On Hand</th>
                  <th className="text-center">To Order</th>
                  <th className="text-right">Line Total</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <UnifiedInquiryLineRow
                    key={line.id}
                    line={line}
                    index={index}
                    productTypes={productTypes}
                    availableStock={
                      line.product
                        ? (stockByProductId[line.product.Id] ?? Number(line.product.AvailableQuantity ?? 0))
                        : 0
                    }
                    canManageProducts={canManageProducts}
                    canRemove={lines.length > 1}
                    submitting={submitting}
                    onSelectProduct={handleSelectLineProduct}
                    onUpdate={handleUpdateLine}
                    onOpenCreateProduct={handleOpenCreateProduct}
                    onRemove={handleRemoveLine}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <label className="field-label login-form-full-span">
            Notes
            <textarea
              className="text-input"
              rows={3}
              placeholder="Optional customer inquiry notes"
              value={notes}
              onChange={handleNotesChange}
              disabled={submitting}
            />
          </label>

          {discountViolations.length > 0 && (
            <div
              className="inq-discount-violation-banner login-form-full-span"
              role="alert"
              aria-live="polite"
            >
              <div className="inq-discount-violation-header">
                <AlertTriangle size={16} aria-hidden="true" />
                <strong>
                  Discount Policy Deviation Detected ({discountViolations.length}{" "}
                  {discountViolations.length === 1 ? "line" : "lines"})
                </strong>
              </div>
              <p className="inq-discount-violation-desc">
                You can still save this inquiry, and an Over Max Discount (OVMAX) policy deviation will be logged for Admin / Manager review:
              </p>
              <ul className="inq-discount-violation-list">
                {discountViolations.map((v) => (
                  <li key={v.lineId}>
                    <strong>
                      Line {v.rowIndex} ({v.itemLabel}):
                    </strong>{" "}
                    Applied {v.appliedDiscount}% vs Max {v.maxDiscount}%{" "}
                    <span className="error-text font-medium">(+{v.discountExcess}% excess)</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="so-unified-footer login-form-full-span">
            <div className="so-unified-totals">
              <div>
                <span className="secondary-text">Estimated Net Total: </span>
                <strong>
                  Rs {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
            </div>
            <div className="header-actions form-submit-row">
              <Link className="secondary-action" to="/inquiries">
                Cancel
              </Link>
              <button type="submit" className="primary-action" disabled={submitting}>
                {submitting ? "Creating..." : "Create Inquiry"}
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
    </main>
  )
}
