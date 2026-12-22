import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import { Icons } from "../../../shared/ui/icons/icon"
import type { UnifiedPOLineDraft } from "../hooks/useUnifiedPurchaseOrderCreatePage"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type { StorageLocationRecord } from "../../master-data/storage-locations/models/storageLocation"

interface UnifiedPurchaseOrderLineRowProps {
  line: UnifiedPOLineDraft
  suppliers: SupplierRecord[]
  locations: StorageLocationRecord[]
  onUpdate: (lineKey: string, patch: Partial<UnifiedPOLineDraft>) => void
  onDuplicate: (lineKey: string) => void
  onRemove: (lineKey: string) => void
}

export function UnifiedPurchaseOrderLineRow({
  line,
  suppliers,
  locations,
  onUpdate,
  onDuplicate,
  onRemove,
}: UnifiedPurchaseOrderLineRowProps) {
  const lineKey = line.key
  const [qtyInput, setQtyInput] = useState(String(line.qty))

  useEffect(() => {
    setQtyInput((prev) => {
      if (prev === "" && line.qty === 0) return ""
      if (Number(prev) === line.qty && prev !== "") return prev
      return String(line.qty)
    })
  }, [line.qty])

  const lineTotal = line.qty * line.unitPrice * (1 - line.discountPercent / 100)
  const validLocations = locations.filter(
    (loc) =>
      (loc as { AllowedProductTypeId?: number | null }).AllowedProductTypeId == null ||
      Number((loc as { AllowedProductTypeId?: number | null }).AllowedProductTypeId) === Number(line.product.ProductTypeId),
  )

  const handleQtyChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setQtyInput(raw)
      if (raw.trim() === "") {
        onUpdate(lineKey, { qty: 0 })
        return
      }
      const parsed = Math.floor(Number(raw))
      onUpdate(lineKey, { qty: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0 })
    },
    [lineKey, onUpdate],
  )

  const handleQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(qtyInput))
    const normalized = qtyInput.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    setQtyInput(String(normalized))
    if (normalized !== line.qty) {
      onUpdate(lineKey, { qty: normalized })
    }
  }, [line.qty, lineKey, onUpdate, qtyInput])

  const handleUnitCostChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(lineKey, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
    },
    [lineKey, onUpdate],
  )

  const handleDiscountChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(lineKey, {
        discountPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
      })
    },
    [lineKey, onUpdate],
  )

  const handleSupplierChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onUpdate(lineKey, { supplierId: e.target.value ? Number(e.target.value) : null })
    },
    [lineKey, onUpdate],
  )

  const handleEtaChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(lineKey, { expectedDeliveryDate: e.target.value })
    },
    [lineKey, onUpdate],
  )

  const handleLocationChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onUpdate(lineKey, { locationId: e.target.value ? Number(e.target.value) : null })
    },
    [lineKey, onUpdate],
  )

  const handleDuplicateClick = useCallback(() => {
    onDuplicate(lineKey)
  }, [lineKey, onDuplicate])

  const handleRemoveClick = useCallback(() => {
    onRemove(lineKey)
  }, [lineKey, onRemove])

  return (
    <tr>
      <td>
        <div className="catalog-type-code-cell">
          <span className="mono-text catalog-code-pill">{line.product.Code}</span>
          <span className="catalog-product-name">{line.product.Name}</span>
        </div>
        <div className="secondary-text">{line.product.ProductTypeName}</div>
      </td>
      <td className="text-right">
        <input
          type="number"
          min={0}
          className="text-input input-narrow"
          value={qtyInput}
          onChange={handleQtyChange}
          onBlur={handleQtyBlur}
        />
      </td>
      <td className="text-right">
        <input
          type="number"
          min={0}
          step="0.01"
          className="text-input input-narrow"
          value={line.unitPrice}
          onChange={handleUnitCostChange}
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
          onChange={handleDiscountChange}
        />
      </td>
      <td>
        <select
          className="text-input"
          value={line.supplierId ?? ""}
          onChange={handleSupplierChange}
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
          onChange={handleEtaChange}
        />
      </td>
      <td>
        <select
          className="text-input"
          value={line.locationId ?? ""}
          onChange={handleLocationChange}
        >
          <option value="">Allocate later</option>
          {validLocations.map((loc) => (
            <option key={loc.Id} value={loc.Id}>
              {loc.LocationCode} — {loc.LocationName}
            </option>
          ))}
        </select>
      </td>
      <td className="text-right mono-text">
        <strong>Rs {lineTotal.toFixed(2)}</strong>
      </td>
      <td>
        <div className="table-actions catalog-row-actions">
          <button
            type="button"
            className="row-action-btn row-action-icon-btn row-action-duplicate"
            onClick={handleDuplicateClick}
            title={`Duplicate ${line.product.Name}`}
            aria-label={`Duplicate ${line.product.Name}`}
          >
            <Icons.Copy size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="row-action-btn row-action-icon-btn row-action-remove"
            onClick={handleRemoveClick}
            title={`Remove ${line.product.Name}`}
            aria-label={`Remove ${line.product.Name}`}
          >
            <Icons.Trash size={16} aria-hidden="true" />
          </button>
        </div>
      </td>
    </tr>
  )
}
