"use client"
import { useProductFormDialog } from "../hooks/useProductFormDialog"
import type { ProductRecord, ProductTypeRecord } from "../models/productTypes"

interface ProductFormDialogProps {
  isOpen: boolean
  productTypes: ProductTypeRecord[]
  initialItem: ProductRecord | null
  defaultProductTypeId?: number | null
  onClose: () => void
  onSaved: (saved: ProductRecord, isEdit: boolean) => void
}

export function ProductFormDialog({
  isOpen,
  productTypes,
  initialItem,
  defaultProductTypeId = null,
  onClose,
  onSaved,
}: ProductFormDialogProps) {
  const {
    isEdit,
    activeTypes,
    selectedType,
    productTypeId,
    code,
    name,
    setName,
    brand,
    setBrand,
    model,
    setModel,
    unit,
    setUnit,
    unitPrice,
    setUnitPrice,
    costPrice,
    setCostPrice,
    mrpWithoutVat,
    setMrpWithoutVat,
    mrpWithVat,
    setMrpWithVat,
    maxDiscountPercent,
    setMaxDiscountPercent,
    reorderLevel,
    setReorderLevel,
    warrantyMonths,
    setWarrantyMonths,
    isActive,
    setIsActive,
    attributes,
    saving,
    error,
    handleTypeChange,
    handleCodeChange,
    handleAttributeChange,
    handleSubmit,
  } = useProductFormDialog({
    isOpen,
    productTypes,
    initialItem,
    defaultProductTypeId,
    onClose,
    onSaved,
  })

  if (!isOpen) return null

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card panel tm-modal-card-lg">
        <div className="modal-header">
          <div>
            <p className="eyebrow">{isEdit ? "Edit Product" : "New Product"}</p>
            <h2>{isEdit ? `${initialItem?.Name} (${initialItem?.Code})` : "Create Product"}</h2>
          </div>
          <button type="button" className="ghost-link" onClick={onClose} disabled={saving}>
            Close
          </button>
        </div>

        {error && <div className="alert-banner alert-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label">Product Type *</label>
              <select
                className="form-select"
                value={productTypeId}
                onChange={handleTypeChange}
                required
              >
                {activeTypes.map((pt) => (
                  <option key={pt.Id} value={pt.Id}>
                    {pt.Name} ({pt.Code})
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">Code *</label>
              <input
                type="text"
                className="form-control"
                value={code}
                onChange={handleCodeChange}
                placeholder="e.g. LUB-0001"
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label">Unit</label>
              <input
                type="text"
                className="form-control"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label">Product Name *</label>
              <input
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Brand</label>
              <input
                type="text"
                className="form-control"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Model</label>
              <input
                type="text"
                className="form-control"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Selling Price</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Cost Price</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">MRP (Excl. VAT)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={mrpWithoutVat}
                onChange={(e) => setMrpWithoutVat(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">MRP (Incl. VAT)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="form-control"
                value={mrpWithVat}
                onChange={(e) => setMrpWithVat(e.target.value)}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label">Max Discount %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                className="form-control"
                value={maxDiscountPercent}
                onChange={(e) => setMaxDiscountPercent(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Reorder Level</label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">Warranty (Months)</label>
              <input
                type="number"
                min="0"
                className="form-control"
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
              />
            </div>
            <div className="col-md-3 d-flex align-items-end">
              <label className="form-check-label d-flex align-items-center gap-2 pb-2">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active
              </label>
            </div>
          </div>

          {selectedType && selectedType.AttributeSchema.length > 0 && (
            <div className="mt-4">
              <p className="section-label mb-2">{selectedType.Name} Attributes</p>
              <div className="row g-3">
                {selectedType.AttributeSchema.map((field) => {
                  const val = attributes[field.key]
                  if (field.type === "boolean") {
                    return (
                      <div key={field.key} className="col-md-4 d-flex align-items-center">
                        <label className="form-check-label d-flex align-items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(val)}
                            onChange={(e) => handleAttributeChange(field.key, e.target.checked)}
                          />
                          {field.label}
                        </label>
                      </div>
                    )
                  }
                  if (field.type === "select") {
                    return (
                      <div key={field.key} className="col-md-4">
                        <label className="form-label">
                          {field.label}
                          {field.required ? " *" : ""}
                        </label>
                        <select
                          className="form-select"
                          value={String(val ?? "")}
                          required={field.required}
                          onChange={(e) => handleAttributeChange(field.key, e.target.value)}
                        >
                          <option value="">Select {field.label}</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  }
                  return (
                    <div key={field.key} className="col-md-4">
                      <label className="form-label">
                        {field.label}
                        {field.required ? " *" : ""}
                      </label>
                      <input
                        type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                        step={field.type === "number" ? "any" : undefined}
                        className="form-control"
                        value={val === undefined || val === null ? "" : String(val)}
                        required={field.required}
                        onChange={(e) => handleAttributeChange(field.key, e.target.value)}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          <div className="d-flex justify-content-end gap-2 mt-4">
            <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Update Product" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
