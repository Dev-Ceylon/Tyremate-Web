"use client"
import { AppModal } from "../../../shared/ui/modal/AppModal"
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

  const modalTitle = isEdit
    ? `Edit Product Type — ${initialItem?.Name ?? ""} (${initialItem?.Code ?? ""})`
    : "Create Product Type"

  return (
    <AppModal
      isOpen={isOpen}
      title={modalTitle}
      onClose={onClose}
      closeDisabled={saving}
    >
      {error && <div className="alert-banner alert-danger">{error}</div>}

      <form className="login-form" onSubmit={handleSubmit}>
        <label className="field-label">
          <span>Code *</span>
          <input
            type="text"
            className="text-input"
            value={code}
            onChange={handleCodeChange}
            placeholder="e.g. LUBRICANT"
            disabled={isSystem}
            required
          />
          {isSystem && <span className="secondary-text">System type code is locked.</span>}
        </label>

        <label className="field-label">
          <span>Name *</span>
          <input
            type="text"
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Lubricant"
            required
          />
        </label>

        <label className="field-label">
          <span>Default Unit</span>
          <input
            type="text"
            className="text-input"
            value={defaultUnit}
            onChange={(e) => setDefaultUnit(e.target.value)}
            placeholder="Nos / Liters / Kg"
          />
        </label>

        <label className="field-label">
          <span>Description</span>
          <input
            type="text"
            className="text-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description"
          />
        </label>

        <div className="login-form-full-span">
          <p className="section-label">Capability Flags</p>
          <div className="product-type-flags-grid">
            <label className="product-type-flag-item">
              <input type="checkbox" checked={trackStock} onChange={(e) => setTrackStock(e.target.checked)} />
              <span>Track Stock</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} />
              <span>Track Batch</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} />
              <span>Track Expiry</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={trackWarranty} onChange={(e) => setTrackWarranty(e.target.checked)} />
              <span>Track Warranty</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={trackRecharge} onChange={(e) => setTrackRecharge(e.target.checked)} />
              <span>Track Recharge</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={supportsDag} onChange={(e) => setSupportsDag(e.target.checked)} />
              <span>Supports DAG</span>
            </label>
            <label className="product-type-flag-item">
              <input type="checkbox" checked={allowDiscount} onChange={(e) => setAllowDiscount(e.target.checked)} />
              <span>Allow Discount</span>
            </label>
            {!isSystem && (
              <label className="product-type-flag-item">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                <span>Active</span>
              </label>
            )}
          </div>
        </div>

        <div className="login-form-full-span">
          <div className="product-type-schema-header">
            <p className="section-label">Custom Attribute Schema</p>
            <button type="button" className="secondary-action catalog-btn-sm" onClick={handleAddField}>
              + Add Field
            </button>
          </div>

          {fields.length === 0 ? (
            <p className="secondary-text">No custom attributes defined. Products will use core fields only.</p>
          ) : (
            <div className="product-type-schema-list">
              {fields.map((field, idx) => (
                <div key={idx} className="product-type-schema-row">
                  <div className="product-type-schema-inputs">
                    <input
                      type="text"
                      className="text-input"
                      placeholder="Key (e.g. viscosity)"
                      value={field.key}
                      onChange={(e) => handleFieldChange(idx, { key: e.target.value })}
                      required
                    />
                    <input
                      type="text"
                      className="text-input"
                      placeholder="Label (e.g. Viscosity)"
                      value={field.label}
                      onChange={(e) => handleFieldChange(idx, { label: e.target.value })}
                      required
                    />
                    <select
                      className="text-input"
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
                    <div className="product-type-schema-checks">
                      <label className="product-type-flag-item">
                        <input
                          type="checkbox"
                          checked={Boolean(field.required)}
                          onChange={(e) => handleFieldChange(idx, { required: e.target.checked })}
                        />
                        <span>Req</span>
                      </label>
                      <label className="product-type-flag-item">
                        <input
                          type="checkbox"
                          checked={Boolean(field.searchable)}
                          onChange={(e) => handleFieldChange(idx, { searchable: e.target.checked })}
                        />
                        <span>Search</span>
                      </label>
                    </div>
                    <button
                      type="button"
                      className="text-link danger-text"
                      onClick={() => handleRemoveField(idx)}
                      title="Remove field"
                    >
                      Remove
                    </button>
                  </div>

                  {field.type === "select" && (
                    <input
                      type="text"
                      className="text-input"
                      placeholder="Comma-separated options (e.g. 5W-30, 10W-40, 20W-50)"
                      value={optionsTextByIndex[idx] ?? (field.options || []).join(", ")}
                      onChange={(e) => handleOptionsTextChange(idx, e.target.value)}
                      required
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Update Product Type" : "Create Product Type"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
