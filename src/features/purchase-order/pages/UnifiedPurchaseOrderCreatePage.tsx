import { useCallback } from "react"
import { useUnifiedPurchaseOrderCreatePage } from "../hooks/useUnifiedPurchaseOrderCreatePage"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"

export default function UnifiedPurchaseOrderCreatePage() {
  const {
    productTypes,
    selectedProductTypeId,
    suppliers,
    locations,
    date,
    soId,
    isAdminApproved,
    lines,
    netTotal,
    isSubmitting,
    error,
    handleProductTypeFilterChange,
    handleDateChange,
    handleSoIdChange,
    handleAdminApprovedChange,
    handleAddProduct,
    handleUpdateLine,
    handleRemoveLine,
    handleCancel,
    handleSubmit,
  } = useUnifiedPurchaseOrderCreatePage()

  const onTypeChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => handleProductTypeFilterChange(e.target.value),
    [handleProductTypeFilterChange],
  )
  const onDateInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => handleDateChange(e.target.value),
    [handleDateChange],
  )
  const onSoIdInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => handleSoIdChange(e.target.value),
    [handleSoIdChange],
  )
  const onApprovedInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => handleAdminApprovedChange(e.target.checked),
    [handleAdminApprovedChange],
  )

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Purchasing</p>
          <h1>Create Unified Purchase Order</h1>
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

      {error && <p className="hero-text error-text">{error}</p>}

      <section className="panel panel-strong mt-4">
        <div className="form-grid-3">
          <label className="form-field">
            <span>PO Date</span>
            <input type="date" className="text-input" value={date} onChange={onDateInput} />
          </label>
          <label className="form-field">
            <span>Linked Sales Order ID (optional)</span>
            <input
              type="number"
              className="text-input"
              placeholder="e.g. 104"
              value={soId}
              onChange={onSoIdInput}
            />
          </label>
          <label className="form-field checkbox-field">
            <input type="checkbox" checked={isAdminApproved} onChange={onApprovedInput} />
            <span>Pre-approve PO (Admin)</span>
          </label>
        </div>
      </section>

      <section className="panel panel-strong mt-4">
        <div className="table-panel-header">
          <h2>Add Products</h2>
          <div className="header-actions">
            <select
              className="select-input"
              value={selectedProductTypeId ?? ""}
              onChange={onTypeChange}
            >
              <option value="">All Product Types</option>
              {productTypes.map((pt) => (
                <option key={pt.Id} value={pt.Id}>
                  {pt.Name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <UnifiedProductSearchSelect
          value={null}
          productTypeId={selectedProductTypeId}
          onSelect={handleAddProduct}
          placeholder="Search product by code, name, brand, or model..."
        />

        <div className="table-scroll mt-4">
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
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={9} className="empty-state-message">
                    Search and select products above to add PO lines.
                  </td>
                </tr>
              ) : (
                lines.map((line) => {
                  const lineTotal = line.qty * line.unitPrice * (1 - line.discountPercent / 100)
                  const validLocations = locations.filter(
                    (loc) =>
                      (loc as { AllowedProductTypeId?: number | null }).AllowedProductTypeId == null ||
                      Number((loc as { AllowedProductTypeId?: number | null }).AllowedProductTypeId) === Number(line.product.ProductTypeId),
                  )
                  return (
                    <tr key={line.key}>
                      <td>
                        <strong>{line.product.Code}</strong> — {line.product.Name}
                        <div className="secondary-text">{line.product.ProductTypeName}</div>
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          min={1}
                          className="text-input input-narrow"
                          value={line.qty}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              qty: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                        />
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          className="text-input input-narrow"
                          value={line.unitPrice}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              unitPrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.1"
                          className="text-input input-narrow"
                          value={line.discountPercent}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              discountPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                            })
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="select-input"
                          value={line.supplierId ?? ""}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              supplierId: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                        >
                          <option value="">Select supplier...</option>
                          {suppliers.map((s) => (
                            <option key={s.SupplierID} value={s.SupplierID}>
                              {s.Name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          type="date"
                          className="text-input"
                          value={line.expectedDeliveryDate}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              expectedDeliveryDate: e.target.value,
                            })
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="select-input"
                          value={line.locationId ?? ""}
                          onChange={(e) =>
                            handleUpdateLine(line.product.Id, {
                              locationId: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                        >
                          <option value="">Allocate later</option>
                          {validLocations.map((loc) => (
                            <option key={loc.Id} value={loc.Id}>
                              {loc.LocationCode} — {loc.LocationName}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="text-right">
                        <strong>Rs {lineTotal.toFixed(2)}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-link danger-text"
                          onClick={() => handleRemoveLine(line.product.Id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="table-panel-footer">
          <span className="stat-badge">
            Estimated Net Total: Rs {netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </section>
    </main>
  )
}
