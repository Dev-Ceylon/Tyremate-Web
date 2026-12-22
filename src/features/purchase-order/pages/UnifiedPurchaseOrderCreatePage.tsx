import { useCallback, type ChangeEvent } from "react"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import { UnifiedPurchaseOrderLineRow } from "../components/UnifiedPurchaseOrderLineRow"
import { useUnifiedPurchaseOrderCreatePage } from "../hooks/useUnifiedPurchaseOrderCreatePage"

export default function UnifiedPurchaseOrderCreatePage() {
  const {
    selectedProductTypeId,
    typeTabs,
    suppliers,
    locations,
    date,
    soId,
    isAdminApproved,
    lines,
    totalUnits,
    netTotal,
    isSubmitting,
    error,
    handleTypeTabChange,
    handleDateChange,
    handleSoIdChange,
    handleAdminApprovedChange,
    handleAddProduct,
    handleUpdateLine,
    handleDuplicateLine,
    handleRemoveLine,
    handleCancel,
    handleSubmit,
  } = useUnifiedPurchaseOrderCreatePage()

  const onDateInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => handleDateChange(e.target.value),
    [handleDateChange],
  )
  const onSoIdInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => handleSoIdChange(e.target.value),
    [handleSoIdChange],
  )
  const onApprovedInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => handleAdminApprovedChange(e.target.checked),
    [handleAdminApprovedChange],
  )

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Purchasing</p>
          <h1>Create Purchase Order</h1>
          <p className="hero-text">Order any mix of product types with supplier and storage allocations.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={handleCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-action"
            disabled={isSubmitting || lines.length === 0}
            onClick={handleSubmit}
          >
            {isSubmitting ? "Creating PO..." : "Create Purchase Order"}
          </button>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="catalog-kpi-strip" aria-label="Purchase order summary">
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Line Items</span>
          <strong className="catalog-kpi-value">{lines.length}</strong>
          <span className="secondary-text">Distinct products on order</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Total Units</span>
          <strong className="catalog-kpi-value">{totalUnits.toLocaleString()}</strong>
          <span className="secondary-text">Across all order lines</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Estimated Net Total</span>
          <strong className="catalog-kpi-value">
            Rs {netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </strong>
          <span className="secondary-text">After line discounts</span>
        </div>
      </section>

      <section className="table-panel panel panel-strong filter-tabs-spacing">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Order Details</p>
            <h2>PO Metadata</h2>
          </div>
        </div>

        <div className="form-grid-3">
          <label className="field-label">
            <span>PO Date</span>
            <input type="date" className="text-input" value={date} onChange={onDateInput} />
          </label>
          <label className="field-label">
            <span>Linked Sales Order ID (optional)</span>
            <input
              type="number"
              className="text-input"
              placeholder="e.g. 104"
              value={soId}
              onChange={onSoIdInput}
            />
          </label>
          <label className="field-label checkbox-field">
            <input type="checkbox" checked={isAdminApproved} onChange={onApprovedInput} />
            <span>Pre-approve PO (Admin)</span>
          </label>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Line Items</p>
            <h2>Add Products</h2>
          </div>
          <span className="stat-badge">
            {lines.length} line{lines.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="filter-tabs-spacing">
          <FilterTabs
            tabs={typeTabs}
            activeKey={selectedProductTypeId === null ? "all" : String(selectedProductTypeId)}
            onChange={handleTypeTabChange}
          />
        </div>

        <div className="filter-tabs-spacing">
          <UnifiedProductSearchSelect
            value={null}
            productTypeId={selectedProductTypeId}
            onSelect={handleAddProduct}
            placeholder="Search product by code, name, brand, or model..."
          />
        </div>

        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Unit Cost</th>
                <th className="text-right">Disc %</th>
                <th>Supplier</th>
                <th>ETA</th>
                <th>Location</th>
                <th className="text-right">Line Total</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={9} className="table-empty">
                    Search and select products above to add PO lines.
                  </td>
                </tr>
              ) : (
                lines.map((line) => (
                  <UnifiedPurchaseOrderLineRow
                    key={line.key}
                    line={line}
                    suppliers={suppliers}
                    locations={locations}
                    onUpdate={handleUpdateLine}
                    onDuplicate={handleDuplicateLine}
                    onRemove={handleRemoveLine}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
