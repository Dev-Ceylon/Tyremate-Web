import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import { Icons } from "../../../shared/ui/icons/icon"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import type { UnifiedSoDraftLine } from "../hooks/useUnifiedSalesOrderCreatePage"

type UnifiedSalesOrderLineRowProps = {
  line: UnifiedSoDraftLine
  index: number
  productTypes: ProductTypeRecord[]
  availableStock: number
  canManageProducts: boolean
  canRemove: boolean
  isFromInquiry: boolean
  submitting: boolean
  onSelectProduct: (lineId: string, product: ProductRecord | null) => void
  onUpdate: (lineId: string, patch: Partial<UnifiedSoDraftLine>) => void
  onChangeQty: (lineId: string, nextQty: number) => void
  onChangeTakeNow: (lineId: string, nextTakeNow: number) => void
  onManageStock: (lineId: string) => void
  onOpenCreateProduct: (lineId: string) => void
  onRemove: (lineId: string) => void
}

export function UnifiedSalesOrderLineRow({
  line,
  index,
  productTypes,
  availableStock,
  canManageProducts,
  canRemove,
  isFromInquiry,
  submitting,
  onSelectProduct,
  onUpdate,
  onChangeQty,
  onChangeTakeNow,
  onManageStock,
  onOpenCreateProduct,
  onRemove,
}: UnifiedSalesOrderLineRowProps) {
  const [qtyText, setQtyText] = useState(String(line.quantity))
  const [priceText, setPriceText] = useState(String(line.unitPrice))
  const [discountText, setDiscountText] = useState(String(line.discountPercent))

  useEffect(() => {
    setQtyText(String(line.quantity))
  }, [line.quantity])

  useEffect(() => {
    setPriceText(String(line.unitPrice))
  }, [line.unitPrice])

  useEffect(() => {
    setDiscountText(String(line.discountPercent))
  }, [line.discountPercent])

  const gross = Number(line.unitPrice || 0) * Number(line.quantity || 0)
  const discountAmount = gross * (Number(line.discountPercent || 0) / 100)
  const lineTotal = gross - discountAmount
  const maxDiscount = line.product ? Number(line.product.MaxDiscountPercent ?? 0) : null
  const isDiscountExceeded = maxDiscount !== null && line.discountPercent > maxDiscount

  const allocatedFromStock = line.allocations
    ? line.allocations.reduce((sum, a) => sum + Number(a.AllocatedQty || 0), 0)
    : Math.min(availableStock, line.quantity)
  const needToOrderQty = Math.max(0, line.quantity - allocatedFromStock)
  const collectableQty = Math.max(0, line.quantity - needToOrderQty)

  const handleTypeFilterChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onUpdate(line.id, {
        productTypeFilterId: e.target.value === "" ? null : Number(e.target.value),
      })
    },
    [line.id, onUpdate],
  )

  const handleProductSelect = useCallback(
    (prod: ProductRecord | null) => {
      onSelectProduct(line.id, prod)
    },
    [line.id, onSelectProduct],
  )

  const handleCreateProductClick = useCallback(() => {
    onOpenCreateProduct(line.id)
  }, [line.id, onOpenCreateProduct])

  const handlePriceChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setPriceText(raw)
      const parsed = Number(raw)
      if (raw.trim() === "") {
        onUpdate(line.id, { unitPrice: 0 })
      } else if (Number.isFinite(parsed) && parsed >= 0) {
        onUpdate(line.id, { unitPrice: parsed })
      }
    },
    [line.id, onUpdate],
  )

  const handlePriceBlur = useCallback(() => {
    const parsed = Number(priceText)
    const normalized = priceText.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    setPriceText(String(normalized))
    onUpdate(line.id, { unitPrice: normalized })
  }, [line.id, onUpdate, priceText])

  const handleDiscountChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setDiscountText(raw)
      const parsed = Number(raw)
      if (raw.trim() === "") {
        onUpdate(line.id, { discountPercent: 0 })
      } else if (Number.isFinite(parsed) && parsed >= 0) {
        onUpdate(line.id, { discountPercent: Math.min(100, parsed) })
      }
    },
    [line.id, onUpdate],
  )

  const handleDiscountBlur = useCallback(() => {
    const parsed = Number(discountText)
    const normalized =
      discountText.trim() !== "" && Number.isFinite(parsed) && parsed >= 0
        ? Math.min(100, parsed)
        : 0
    setDiscountText(String(normalized))
    onUpdate(line.id, { discountPercent: normalized })
  }, [discountText, line.id, onUpdate])

  const handleQtyChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setQtyText(raw)
      if (raw.trim() === "") {
        onChangeQty(line.id, 0)
        return
      }
      const parsed = Math.floor(Number(raw))
      onChangeQty(line.id, Number.isFinite(parsed) && parsed >= 0 ? parsed : 0)
    },
    [line.id, onChangeQty],
  )

  const handleQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(qtyText))
    const normalized = qtyText.trim() !== "" && Number.isFinite(parsed) && parsed >= 1 ? parsed : 1
    setQtyText(String(normalized))
    onChangeQty(line.id, normalized)
  }, [line.id, onChangeQty, qtyText])

  const handleManageStockClick = useCallback(() => {
    onManageStock(line.id)
  }, [line.id, onManageStock])

  const handleTakeNowInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const parsed = Number(e.target.value.replace(/[^0-9]/g, ""))
      onChangeTakeNow(line.id, Number.isFinite(parsed) ? parsed : 0)
    },
    [line.id, onChangeTakeNow],
  )

  const handleTakeNowAll = useCallback(() => {
    onChangeTakeNow(line.id, collectableQty)
  }, [collectableQty, line.id, onChangeTakeNow])

  const handleTakeNowZero = useCallback(() => {
    onChangeTakeNow(line.id, 0)
  }, [line.id, onChangeTakeNow])

  const handleRemoveClick = useCallback(() => {
    onRemove(line.id)
  }, [line.id, onRemove])

  return (
    <tr>
      <td>
        <div className="so-unified-product-picker">
          <select
            className="text-input so-unified-type-select"
            value={line.productTypeFilterId ?? ""}
            onChange={handleTypeFilterChange}
            disabled={submitting}
            aria-label={`Product type filter for line ${index + 1}`}
          >
            <option value="">All Types</option>
            {productTypes.map((pt) => (
              <option key={pt.Id} value={pt.Id}>
                {pt.Name}
              </option>
            ))}
          </select>
          <div className="so-unified-search-wrap">
            <UnifiedProductSearchSelect
              value={line.product}
              productTypeId={line.productTypeFilterId}
              onSelect={handleProductSelect}
            />
          </div>
          {canManageProducts && (
            <button
              type="button"
              className="secondary-action so-unified-new-prod-btn"
              onClick={handleCreateProductClick}
              disabled={submitting}
              title="Create New Product"
              aria-label="Create New Product"
            >
              +
            </button>
          )}
        </div>
      </td>

      <td>
        <input
          type="number"
          min="0"
          step="0.01"
          className="text-input input-narrow"
          value={priceText}
          onChange={handlePriceChange}
          onBlur={handlePriceBlur}
          disabled={submitting}
          aria-label={`Unit price for line ${index + 1}`}
        />
      </td>

      <td className="so-discount-cell">
        <div className="qty-input-container qty-input-stacked so-discount-container">
          <input
            type="text"
            inputMode="decimal"
            className={`text-input ${isDiscountExceeded ? "discount-input-exceeded" : ""}`}
            value={discountText}
            onChange={handleDiscountChange}
            onBlur={handleDiscountBlur}
            disabled={submitting}
            aria-label={`Discount percent for line ${index + 1}`}
          />
          <span className="qty-label-row so-discount-label-row">
            <span className="qty-available-label">Amt: {discountAmount.toFixed(2)}</span>
            <span className={`qty-available-label ${isDiscountExceeded ? "error-text font-medium" : ""}`}>
              Max: {maxDiscount !== null ? `${maxDiscount}%` : "-"}
            </span>
          </span>
        </div>
      </td>

      <td>
        <div className="qty-input-container qty-input-stacked">
          <div className="qty-manage-wrap">
            <input
              type="text"
              inputMode="numeric"
              className="text-input qty-manage-input"
              value={qtyText}
              onChange={handleQtyChange}
              onBlur={handleQtyBlur}
              disabled={submitting}
              aria-label={`Quantity for line ${index + 1}`}
            />
            <button
              type="button"
              className="qty-manage-button"
              onClick={handleManageStockClick}
              disabled={submitting || !line.product}
              title="Select storage locations and batches"
            >
              Select
            </button>
          </div>
          <span className="qty-label-row">
            <span className="qty-available-label">Available: {availableStock}</span>
            {line.allocations && line.allocations.length > 0 && (
              <span className="qty-available-label qty-managed-badge">
                Lots: {line.allocations.length}
              </span>
            )}
          </span>
        </div>
      </td>

      {!isFromInquiry && (
        <td>
          <div className="qty-input-container qty-input-stacked take-now-cell">
            <div className="take-now-input-row">
              <input
                type="text"
                inputMode="numeric"
                className="text-input take-now-input"
                value={line.takeNowQty}
                onChange={handleTakeNowInput}
                disabled={submitting || collectableQty === 0}
                aria-label={`Take now quantity for line ${index + 1}`}
              />
              <div className="take-now-quick">
                <button
                  type="button"
                  className="take-now-quick-button"
                  onClick={handleTakeNowAll}
                  disabled={submitting || collectableQty === 0}
                >
                  All
                </button>
                <button
                  type="button"
                  className="take-now-quick-button"
                  onClick={handleTakeNowZero}
                  disabled={submitting || line.takeNowQty === 0}
                >
                  0
                </button>
              </div>
            </div>
            <span className="qty-available-label">Max: {collectableQty}</span>
          </div>
        </td>
      )}

      <td className="text-right">
        <span className={needToOrderQty > 0 ? "status-badge status-pending" : "secondary-text"}>
          {needToOrderQty}
        </span>
      </td>

      <td className="text-right unified-po-amount-cell">
        <strong>
          Rs {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </strong>
      </td>

      <td>
        <button
          type="button"
          className="row-action-btn row-action-icon-btn row-action-remove"
          onClick={handleRemoveClick}
          disabled={submitting || !canRemove}
          title="Remove line"
          aria-label="Remove line"
        >
          <Icons.Trash size={16} aria-hidden="true" />
        </button>
      </td>
    </tr>
  )
}
