"use client"
import { useProductTypeFormDialog } from "../hooks/useProductTypeFormDialog"
import type { ProductAttributeFieldType, ProductTypeRecord } from "../models/productTypes"

interface ProductTypeFormDialogProps {
  isOpen: boolean
  initialItem: ProductTypeRecord | null
  onClose: () => void
  onSaved: (saved: ProductTypeRecord, isEdit: boolean) => void
}

export function ProductTypeFormDialog({
  isOpen,
  initialItem,
  onClose,
  onSaved,
}: ProductTypeFormDialogProps) {
  const {
    isEdit,
    isSystem,
    code,
    name,
    setName,
    description,
    setDescription,
    defaultUnit,
    setDefaultUnit,
    trackStock,
    setTrackStock,
    trackBatch,
    setTrackBatch,
    trackExpiry,
    setTrackExpiry,
    trackWarranty,
    setTrackWarranty,
    trackRecharge,
    setTrackRecharge,
    supportsDag,
    setSupportsDag,
    allowDiscount,
    setAllowDiscount,
    isActive,
    setIsActive,
    fields,
    optionsTextByIndex,
    saving,
    error,
    handleAddField,
    handleRemoveField,
    handleFieldChange,
    handleOptionsTextChange,
    handleCodeChange,
    handleSubmit,
  } = useProductTypeFormDialog({ isOpen, initialItem, onClose, onSaved })

  if (!isOpen) return null

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card panel tm-modal-card-lg">
        <div className="modal-header">
          <div>
            <p className="eyebrow">{isEdit ? "Edit Product Type" : "New Product Type"}</p>
            <h2>{isEdit ? `${initialItem?.Name} (${initialItem?.Code})` : "Create Product Type"}</h2>
          </div>
          <button type="button" className="ghost-link" onClick={onClose} disabled={saving}>
            Close
          </button>
        </div>

        {error && <div className="alert-banner alert-danger">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label">Code *</label>
              <input
                type="text"
                className="form-control"
                value={code}
                onChange={handleCodeChange}
                placeholder="e.g. LUBRICANT"
                disabled={isSystem}
                required
              />
              {isSystem && <small className="text-muted">System type code is locked.</small>}
            </div>
            <div className="col-md-5">
              <label className="form-label">Name *</label>
              <input
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lubricant"
                required
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Default Unit</label>
              <input
                type="text"
                className="form-control"
                value={defaultUnit}
                onChange={(e) => setDefaultUnit(e.target.value)}
                placeholder="Nos / Liters / Kg"
              />
            </div>
            <div className="col-12">
              <label className="form-label">Description</label>
              <input
                type="text"
                className="form-control"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>
          </div>

          <div className="mt-3">
            <p className="section-label mb-2">Capability Flags</p>
            <div className="d-flex flex-wrap gap-3">
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
                Track Stock
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} />
                Track Batch
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} />
                Track Expiry
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={trackWarranty} onChange={(e) => setTrackWarranty(e.target.checked)} />
                Track Warranty
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={trackRecharge} onChange={(e) => setTrackRecharge(e.target.checked)} />
                Track Recharge
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={supportsDag} onChange={(e) => setSupportsDag(e.target.checked)} />
                Supports DAG
              </label>
              <label className="form-check-label d-flex align-items-center gap-1">
                <input type="checkbox" checked={allowDiscount} onChange={(e) => setAllowDiscount(e.target.checked)} />
                Allow Discount
              </label>
              {!isSystem && (
                <label className="form-check-label d-flex align-items-center gap-1">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                  Active
                </label>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <p className="section-label mb-0">Custom Attribute Schema</p>
              <button type="button" className="secondary-action" onClick={handleAddField}>
                + Add Field
              </button>
            </div>

            {fields.length === 0 ? (
              <p className="text-muted">No custom attributes defined. Products will use core fields only.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {fields.map((field, idx) => (
                  <div key={idx} className="border rounded p-2">
                    <div className="row g-2 align-items-center">
                      <div className="col-md-3">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Key (e.g. viscosity)"
                          value={field.key}
                          onChange={(e) => handleFieldChange(idx, { key: e.target.value })}
                          required
                        />
                      </div>
                      <div className="col-md-3">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Label (e.g. Viscosity)"
                          value={field.label}
                          onChange={(e) => handleFieldChange(idx, { label: e.target.value })}
                          required
                        />
                      </div>
                      <div className="col-md-2">
                        <select
                          className="form-select form-select-sm"
                          value={field.type}
                          onChange={(e) =>
                            handleFieldChange(idx, { type: e.target.value as ProductAttributeFieldType })
                          }
                        >
                          <option value="text">Text</option>
                          <option value="number">Number</option>
                          <option value="select">Select</option>
                          <option value="date">Date</option>
                          <option value="boolean">Yes/No</option>
                        </select>
                      </div>
                      <div className="col-md-3 d-flex gap-2 align-items-center">
                        <label className="small d-flex align-items-center gap-1">
                          <input
                            type="checkbox"
                            checked={Boolean(field.required)}
                            onChange={(e) => handleFieldChange(idx, { required: e.target.checked })}
                          />
                          Req
                        </label>
                        <label className="small d-flex align-items-center gap-1">
                          <input
                            type="checkbox"
                            checked={Boolean(field.searchable)}
                            onChange={(e) => handleFieldChange(idx, { searchable: e.target.checked })}
                          />
                          Search
                        </label>
                      </div>
                      <div className="col-md-1 text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleRemoveField(idx)}
                          title="Remove field"
                        >
                          ×
                        </button>
                      </div>
                      {field.type === "select" && (
                        <div className="col-12">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Comma-separated options (e.g. 5W-30, 10W-40, 20W-50)"
                            value={optionsTextByIndex[idx] ?? (field.options || []).join(", ")}
                            onChange={(e) => handleOptionsTextChange(idx, e.target.value)}
                            required
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="d-flex justify-content-end gap-2 mt-4">
            <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update Product Type" : "Create Product Type"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
