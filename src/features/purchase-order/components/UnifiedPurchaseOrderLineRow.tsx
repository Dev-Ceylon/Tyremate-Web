import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import type { UnifiedPOLineDraft } from "../hooks/useUnifiedPurchaseOrderCreatePage"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type { StorageLocationRecord } from "../../master-data/storage-locations/models/storageLocation"

interface UnifiedPurchaseOrderLineRowProps {
  line: UnifiedPOLineDraft
  suppliers: SupplierRecord[]
  locations: StorageLocationRecord[]
  onUpdate: (productId: number, patch: Partial<UnifiedPOLineDraft>) => void
  onRemove: (productId: number) => void
}

export function UnifiedPurchaseOrderLineRow({
  line,
  suppliers,
  locations,
  onUpdate,
  onRemove,
}: UnifiedPurchaseOrderLineRowProps) {
  const productId = line.product.Id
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
        onUpdate(productId, { qty: 0 })
        return
      }
      const parsed = Math.floor(Number(raw))
      onUpdate(productId, { qty: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0 })
    },
    [onUpdate, productId],
  )

  const handleQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(qtyInput))
    const normalized = qtyInput.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    setQtyInput(String(normalized))
    if (normalized !== line.qty) {
      onUpdate(productId, { qty: normalized })
    }
  }, [line.qty, onUpdate, productId, qtyInput])

  const handleUnitCostChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(productId, { unitPrice: Math.max(0, Number(e.target.value) || 0) })
    },
    [onUpdate, productId],
  )

  const handleDiscountChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(productId, {
        discountPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
      })
    },
    [onUpdate, productId],
  )

  const handleSupplierChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onUpdate(productId, { supplierId: e.target.value ? Number(e.target.value) : null })
    },
    [onUpdate, productId],
  )

  const handleEtaChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onUpdate(productId, { expectedDeliveryDate: e.target.value })
    },
    [onUpdate, productId],
  )

  const handleLocationChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onUpdate(productId, { locationId: e.target.value ? Number(e.target.value) : null })
    },
    [onUpdate, productId],
  )

  const handleRemoveClick = useCallback(() => {
    onRemove(productId)
  }, [onRemove, productId])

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
      <td className="text-right">
        <button
          type="button"
          className="text-link danger-text"
          onClick={handleRemoveClick}
        >
          Remove
        </button>
      </td>
    </tr>
  )
}
