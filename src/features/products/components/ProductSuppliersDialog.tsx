"use client"
import { useProductSuppliersDialog } from "../hooks/useProductSuppliersDialog"
import type { ProductRecord } from "../models/productTypes"

interface ProductSuppliersDialogProps {
  isOpen: boolean
  product: ProductRecord | null
  canManage: boolean
  onClose: () => void
}

export function ProductSuppliersDialog({
  isOpen,
  product,
  canManage,
  onClose,
}: ProductSuppliersDialogProps) {
  const {
    links,
    suppliers,
    supplierId,
    setSupplierId,
    supplierSku,
    setSupplierSku,
    lastCostPrice,
    setLastCostPrice,
    isPreferred,
    setIsPreferred,
    loading,
    saving,
    error,
    handleSave,
    handleRemove,
  } = useProductSuppliersDialog({ isOpen, product })

  if (!isOpen || !product) return null

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card panel tm-modal-card-md">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Product Suppliers</p>
            <h2>
              {product.Name} ({product.Code})
            </h2>
          </div>
          <button type="button" className="ghost-link" onClick={onClose}>
            Close
          </button>
        </div>

        {error && <div className="alert-banner alert-danger">{error}</div>}

        {canManage && (
          <form onSubmit={handleSave} className="border rounded p-3 mb-3">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="form-label">Supplier *</label>
                <select
                  className="form-select"
                  value={supplierId}
                  onChange={(e) => setSupplierId(Number(e.target.value))}
                  required
                >
                  {suppliers.map((s) => (
                    <option key={s.SupplierID} value={s.SupplierID}>
                      {s.Name} ({s.SupplierCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">Supplier SKU</label>
                <input
                  type="text"
                  className="form-control"
                  value={supplierSku}
                  onChange={(e) => setSupplierSku(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label">Cost Price</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={lastCostPrice}
                  onChange={(e) => setLastCostPrice(e.target.value)}
                />
              </div>
              <div className="col-md-3 d-flex align-items-center justify-content-between gap-2">
                <label className="small d-flex align-items-center gap-1">
                  <input
                    type="checkbox"
                    checked={isPreferred}
                    onChange={(e) => setIsPreferred(e.target.checked)}
                  />
                  Preferred
                </label>
                <button type="submit" className="primary-action" disabled={saving}>
                  {saving ? "Saving..." : "Link"}
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Supplier SKU</th>
                <th>Last Cost</th>
                <th>Preferred</th>
                {canManage && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="text-center py-3">
                    Loading suppliers...
                  </td>
                </tr>
              ) : links.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="text-center py-3">
                    No suppliers linked yet.
                  </td>
                </tr>
              ) : (
                links.map((link) => (
                  <tr key={link.Id}>
                    <td>
                      {link.SupplierName} ({link.SupplierCode})
                    </td>
                    <td>{link.SupplierSku || "-"}</td>
                    <td>{Number(link.LastCostPrice || 0).toFixed(2)}</td>
                    <td>{link.IsPreferred ? "Preferred" : "-"}</td>
                    {canManage && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleRemove(link.Id)}
                        >
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
