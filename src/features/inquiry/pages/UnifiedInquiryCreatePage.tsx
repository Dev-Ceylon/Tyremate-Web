"use client"
import { Link, Navigate } from "@/lib/router"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import { ProductFormDialog } from "../../products/components/ProductFormDialog"
import { useUnifiedInquiryCreatePage } from "../hooks/useUnifiedInquiryCreatePage"

export default function UnifiedInquiryCreatePage() {
  const {
    canCreate,
    canManageProducts,
    productTypes,
    customers,
    selectedCustomerId,
    setSelectedCustomerId,
    reminderDate,
    setReminderDate,
    notes,
    setNotes,
    lines,
    totalAmount,
    submitting,
    error,
    isCreateProductOpen,
    handleAddLine,
    handleRemoveLine,
    handleSelectLineProduct,
    handleUpdateLine,
    handleOpenCreateProduct,
    handleCloseCreateProduct,
    handleProductCreated,
    handleSubmit,
  } = useUnifiedInquiryCreatePage()

  if (!canCreate) {
    return <Navigate to="/inquiries" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales · Unified Inquiry</p>
          <h1>Create Unified Inquiry</h1>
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

      <section className="panel panel-strong p-4">
        <form onSubmit={handleSubmit}>
          <div className="row g-3 mb-4">
            <div className="col-md-5">
              <label className="form-label">Customer *</label>
              <select
                className="form-select"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value === "" ? "" : Number(e.target.value))}
                required
              >
                <option value="">Select customer...</option>
                {customers.map((c) => (
                  <option key={c.CustomerID} value={c.CustomerID}>
                    {c.Name} ({c.CustomerCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label">Follow-up Reminder Date</label>
              <input
                type="date"
                className="form-control"
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Notes</label>
              <input
                type="text"
                className="form-control"
                placeholder="Optional customer inquiry notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 mb-0">Product Lines</h2>
            <button type="button" className="secondary-action" onClick={handleAddLine}>
              + Add Product Line
            </button>
          </div>

          <div className="d-flex flex-column gap-3 mb-4">
            {lines.map((line, index) => (
              <div key={line.id} className="border rounded p-3">
                <div className="row g-2 align-items-end">
                  <div className="col-md-2">
                    <label className="form-label small">Type Filter</label>
                    <select
                      className="form-select form-select-sm"
                      value={line.productTypeFilterId ?? ""}
                      onChange={(e) =>
                        handleUpdateLine(line.id, {
                          productTypeFilterId: e.target.value === "" ? null : Number(e.target.value),
                        })
                      }
                    >
                      <option value="">All Types</option>
                      {productTypes.map((pt) => (
                        <option key={pt.Id} value={pt.Id}>
                          {pt.Name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-md-4">
                    <label className="form-label small">Product #{index + 1} *</label>
                    <div className="d-flex gap-1">
                      <div className="flex-grow-1">
                        <UnifiedProductSearchSelect
                          value={line.product}
                          productTypeId={line.productTypeFilterId}
                          onSelect={(prod) => handleSelectLineProduct(line.id, prod)}
                        />
                      </div>
                      {canManageProducts && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => handleOpenCreateProduct(line.id)}
                          title="Create New Product"
                        >
                          +
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="col-md-1">
                    <label className="form-label small">Qty</label>
                    <input
                      type="number"
                      min="1"
                      className="form-control form-control-sm"
                      value={line.quantity}
                      onChange={(e) => handleUpdateLine(line.id, { quantity: Number(e.target.value || 1) })}
                    />
                  </div>

                  <div className="col-md-2">
                    <label className="form-label small">Unit Price</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="form-control form-control-sm"
                      value={line.unitPrice}
                      onChange={(e) => handleUpdateLine(line.id, { unitPrice: Number(e.target.value || 0) })}
                    />
                  </div>

                  <div className="col-md-2">
                    <label className="form-label small">Discount %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      className="form-control form-control-sm"
                      value={line.discountPercent}
                      onChange={(e) => handleUpdateLine(line.id, { discountPercent: Number(e.target.value || 0) })}
                    />
                  </div>

                  <div className="col-md-1 text-end">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => handleRemoveLine(line.id)}
                      disabled={lines.length <= 1}
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="d-flex justify-content-between align-items-center pt-3 border-top">
            <div>
              <span className="text-muted me-2">Estimated Net Total:</span>
              <strong>Rs. {totalAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
            <div className="d-flex gap-2">
              <Link className="secondary-action" to="/inquiries">
                Cancel
              </Link>
              <button type="submit" className="primary-action" disabled={submitting}>
                {submitting ? "Creating..." : "Create Unified Inquiry"}
              </button>
            </div>
          </div>
        </form>
      </section>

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
