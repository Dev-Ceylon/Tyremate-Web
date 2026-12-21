"use client"
import { AppModal } from "../../../shared/ui/modal/AppModal"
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

  const modalTitle = isEdit
    ? `Edit Product — ${initialItem?.Name ?? ""} (${initialItem?.Code ?? ""})`
    : "Create New Product"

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
          <span>Product Type *</span>
          <select
            className="text-input"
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
        </label>

        <label className="field-label">
          <span>Code *</span>
          <input
            type="text"
            className="text-input"
            value={code}
            onChange={handleCodeChange}
            placeholder="e.g. LUB-0001"
            required
          />
        </label>

        <label className="field-label login-form-full-span">
          <span>Product Name *</span>
          <input
            type="text"
            className="text-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter product name"
            required
          />
        </label>

        <label className="field-label">
          <span>Brand</span>
          <input
            type="text"
            className="text-input"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            placeholder="e.g. Shell"
          />
        </label>

        <label className="field-label">
          <span>Model</span>
          <input
            type="text"
            className="text-input"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="e.g. Helix 5W-30"
          />
        </label>

        <label className="field-label">
          <span>Unit</span>
          <input
            type="text"
            className="text-input"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="e.g. Pcs, Liters"
          />
        </label>

        <label className="field-label">
          <span>Selling Price (Rs)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="text-input"
            value={unitPrice}
            onChange={(e) => setUnitPrice(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>Cost Price (Rs)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="text-input"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>MRP (Excl. VAT)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="text-input"
            value={mrpWithoutVat}
            onChange={(e) => setMrpWithoutVat(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>MRP (Incl. VAT)</span>
          <input
            type="number"
            step="0.01"
            min="0"
            className="text-input"
            value={mrpWithVat}
            onChange={(e) => setMrpWithVat(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>Max Discount %</span>
          <input
            type="number"
            step="0.01"
            min="0"
            max="100"
            className="text-input"
            value={maxDiscountPercent}
            onChange={(e) => setMaxDiscountPercent(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>Reorder Level</span>
          <input
            type="number"
            min="0"
            className="text-input"
            value={reorderLevel}
            onChange={(e) => setReorderLevel(e.target.value)}
          />
        </label>

        <label className="field-label">
          <span>Warranty (Months)</span>
          <input
            type="number"
            min="0"
            className="text-input"
            value={warrantyMonths}
            onChange={(e) => setWarrantyMonths(e.target.value)}
          />
        </label>

        <label className="field-label checkbox-field">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>Active in catalog</span>
        </label>

        {selectedType && selectedType.AttributeSchema.length > 0 && (
          <>
            <div className="login-form-full-span">
              <p className="section-label">{selectedType.Name} Attributes</p>
            </div>
            {selectedType.AttributeSchema.map((field) => {
              const val = attributes[field.key]
              if (field.type === "boolean") {
                return (
                  <label key={field.key} className="field-label checkbox-field">
                    <input
                      type="checkbox"
                      checked={Boolean(val)}
                      onChange={(e) => handleAttributeChange(field.key, e.target.checked)}
                    />
                    <span>{field.label}</span>
                  </label>
                )
              }
              if (field.type === "select") {
                return (
                  <label key={field.key} className="field-label">
                    <span>
                      {field.label}
                      {field.required ? " *" : ""}
                    </span>
                    <select
                      className="text-input"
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
                  </label>
                )
              }
              return (
                <label key={field.key} className="field-label">
                  <span>
                    {field.label}
                    {field.required ? " *" : ""}
                  </span>
                  <input
                    type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                    step={field.type === "number" ? "any" : undefined}
                    className="text-input"
                    value={val === undefined || val === null ? "" : String(val)}
                    required={field.required}
                    onChange={(e) => handleAttributeChange(field.key, e.target.value)}
                  />
                </label>
              )
            })}
          </>
        )}

        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Update Product" : "Create Product"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
