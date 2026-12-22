"use client"
import { useCallback, type ChangeEvent, type FormEvent } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import type { ProductRecord } from "../../products/models/productTypes"

interface StorageLocationOption {
  Id: number
  LocationName: string
  LocationCode: string
}

interface ProductStockInDialogProps {
  isOpen: boolean
  saving: boolean
  product: ProductRecord | null
  locationId: number
  locations: StorageLocationOption[]
  quantity: string
  unitCost: string
  batchCode: string
  dotOrSerial: string
  expiryDate: string
  onProductChange: (product: ProductRecord | null) => void
  onLocationChange: (locationId: number) => void
  onQuantityChange: (value: string) => void
  onUnitCostChange: (value: string) => void
  onBatchCodeChange: (value: string) => void
  onDotOrSerialChange: (value: string) => void
  onExpiryDateChange: (value: string) => void
  onClose: () => void
  onSubmit: (e: FormEvent) => void
}

export function ProductStockInDialog({
  isOpen,
  saving,
  product,
  locationId,
  locations,
  quantity,
  unitCost,
  batchCode,
  dotOrSerial,
  expiryDate,
  onProductChange,
  onLocationChange,
  onQuantityChange,
  onUnitCostChange,
  onBatchCodeChange,
  onDotOrSerialChange,
  onExpiryDateChange,
  onClose,
  onSubmit,
}: ProductStockInDialogProps) {
  const handleLocationSelect = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => onLocationChange(Number(e.target.value)),
    [onLocationChange],
  )
  const handleQtyInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onQuantityChange(e.target.value),
    [onQuantityChange],
  )
  const handleUnitCostInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUnitCostChange(e.target.value),
    [onUnitCostChange],
  )
  const handleBatchCodeInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onBatchCodeChange(e.target.value),
    [onBatchCodeChange],
  )
  const handleDotInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onDotOrSerialChange(e.target.value),
    [onDotOrSerialChange],
  )
  const handleExpiryInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onExpiryDateChange(e.target.value),
    [onExpiryDateChange],
  )

  return (
    <AppModal
      isOpen={isOpen}
      title="Unified Stock In"
      onClose={onClose}
      closeDisabled={saving}
    >
      <form className="login-form" onSubmit={onSubmit}>
        <div className="field-label login-form-full-span">
          <span>Product *</span>
          <UnifiedProductSearchSelect
            value={product}
            onSelect={onProductChange}
          />
        </div>

        <label className="field-label login-form-full-span">
          <span>Location *</span>
          <select
            className="text-input"
            value={locationId}
            onChange={handleLocationSelect}
            required
          >
            {locations.map((loc) => (
              <option key={loc.Id} value={loc.Id}>
                {loc.LocationName} ({loc.LocationCode})
              </option>
            ))}
          </select>
        </label>

        <label className="field-label">
          <span>Quantity *</span>
          <input
            type="number"
            min="1"
            className="text-input"
            value={quantity}
            onChange={handleQtyInput}
            required
          />
        </label>

        <label className="field-label">
          <span>Unit Cost (Rs)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            className="text-input"
            value={unitCost}
            onChange={handleUnitCostInput}
          />
        </label>

        <label className="field-label">
          <span>Batch Code</span>
          <input
            type="text"
            className="text-input"
            value={batchCode}
            onChange={handleBatchCodeInput}
            placeholder="Optional lot/batch code"
          />
        </label>

        <label className="field-label">
          <span>DOT / Serial</span>
          <input
            type="text"
            className="text-input"
            value={dotOrSerial}
            onChange={handleDotInput}
            placeholder="e.g. 1426 or Serial #"
          />
        </label>

        <label className="field-label login-form-full-span">
          <span>Expiry Date</span>
          <input
            type="date"
            className="text-input"
            value={expiryDate}
            onChange={handleExpiryInput}
          />
        </label>

        <div className="header-actions">
          <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={saving || !product}>
            {saving ? "Saving..." : "Save Stock In"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
