"use client"
import { Link, Navigate } from "@/lib/router"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import { ProductFormDialog } from "../../products/components/ProductFormDialog"
import { useUnifiedSalesOrderCreatePage } from "../hooks/useUnifiedSalesOrderCreatePage"

export default function UnifiedSalesOrderCreatePage() {
  const {
    canCreate,
    canManageProducts,
    productTypes,
    customers,
    selectedCustomerId,
    setSelectedCustomerId,
    orderDate,
    setOrderDate,
    upfrontCash,
    setUpfrontCash,
    lines,
    netTotal,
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
  } = useUnifiedSalesOrderCreatePage()

  if (!canCreate) {
    return <Navigate to="/sales-orders" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales · Unified Order</p>
          <h1>Create Unified Sales Order</h1>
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
              <label className="form-label">Order Date *</label>
              <input
                type="date"
                className="form-control"
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Upfront Cash Payment (Optional)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                className="form-control"
                placeholder="0.00"
                value={upfrontCash}
                onChange={(e) => setUpfrontCash(e.target.value)}
              />
            </div>
          </div>

          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 mb-0">Order Items</h2>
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
              <span className="text-muted me-2">Net Order Total:</span>
              <strong>Rs. {netTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
            </div>
            <div className="d-flex gap-2">
              <Link className="secondary-action" to="/sales-orders">
                Cancel
              </Link>
              <button type="submit" className="primary-action" disabled={submitting}>
                {submitting ? "Creating..." : "Create Unified Sales Order"}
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
