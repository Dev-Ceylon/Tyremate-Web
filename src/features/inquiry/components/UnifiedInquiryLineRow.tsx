import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import { Icons } from "../../../shared/ui/icons/icon"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import type { UnifiedInquiryDraftLine } from "../hooks/useUnifiedInquiryCreatePage"

type UnifiedInquiryLineRowProps = {
  line: UnifiedInquiryDraftLine
  index: number
  productTypes: ProductTypeRecord[]
  availableStock: number
  canManageProducts: boolean
  canRemove: boolean
  submitting: boolean
  onSelectProduct: (lineId: string, product: ProductRecord | null) => void
  onUpdate: (lineId: string, patch: Partial<UnifiedInquiryDraftLine>) => void
  onOpenCreateProduct: (lineId: string) => void
  onRemove: (lineId: string) => void
}

export function UnifiedInquiryLineRow({
  line,
  index,
  productTypes,
  availableStock,
  canManageProducts,
  canRemove,
  submitting,
  onSelectProduct,
  onUpdate,
  onOpenCreateProduct,
  onRemove,
}: UnifiedInquiryLineRowProps) {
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
  const lineTotal = Math.max(0, gross - discountAmount)
  const maxDiscount =
    line.product?.MaxDiscountPercent !== null && line.product?.MaxDiscountPercent !== undefined
      ? Number(line.product.MaxDiscountPercent)
      : null
  const isDiscountExceeded = maxDiscount !== null && line.discountPercent > maxDiscount
  const toOrderQty = line.product ? Math.max(0, line.quantity - availableStock) : null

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
      if (raw.trim() === "") {
        onUpdate(line.id, { unitPrice: 0 })
        return
      }
      const parsed = Number(raw)
      if (Number.isFinite(parsed) && parsed >= 0) {
        onUpdate(line.id, { unitPrice: parsed })
      }
    },
    [line.id, onUpdate],
  )

  const handlePriceBlur = useCallback(() => {
    const parsed = Number(priceText)
    const normalized = priceText.trim() !== "" && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
    onUpdate(line.id, { unitPrice: normalized })
    setPriceText(String(normalized))
  }, [line.id, onUpdate, priceText])

  const handleDiscountChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setDiscountText(raw)
      if (raw.trim() === "") {
        onUpdate(line.id, { discountPercent: 0 })
        return
      }
      const parsed = Number(raw)
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
        onUpdate(line.id, { discountPercent: parsed })
      }
    },
    [line.id, onUpdate],
  )

  const handleDiscountBlur = useCallback(() => {
    const parsed = Number(discountText)
    const normalized =
      discountText.trim() !== "" && Number.isFinite(parsed)
        ? Math.min(100, Math.max(0, parsed))
        : 0
    onUpdate(line.id, { discountPercent: normalized })
    setDiscountText(String(normalized))
  }, [discountText, line.id, onUpdate])

  const handleQtyChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const raw = e.target.value
      setQtyText(raw)
      if (raw.trim() === "") return
      const parsed = Math.floor(Number(raw))
      if (Number.isFinite(parsed) && parsed >= 1) {
        onUpdate(line.id, { quantity: parsed })
      }
    },
    [line.id, onUpdate],
  )

  const handleQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(qtyText))
    const normalized = qtyText.trim() !== "" && Number.isFinite(parsed) && parsed >= 1 ? parsed : 1
    onUpdate(line.id, { quantity: normalized })
    setQtyText(String(normalized))
  }, [line.id, onUpdate, qtyText])

  const handleRemoveClick = useCallback(() => {
    onRemove(line.id)
  }, [line.id, onRemove])

  return (
    <tr>
      <td>
        <div className="so-unified-product-picker">
          <select
            className="text-input so-unified-type-select"
            aria-label={`Product type filter for line ${index + 1}`}
            value={line.productTypeFilterId ?? ""}
            onChange={handleTypeFilterChange}
            disabled={submitting}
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
          type="text"
          inputMode="decimal"
          aria-label={`Unit price for line ${index + 1}`}
          className="text-input input-narrow"
          value={priceText}
          onChange={handlePriceChange}
          onBlur={handlePriceBlur}
          disabled={submitting}
        />
      </td>

      <td className="so-discount-cell">
        <div className="qty-input-container qty-input-stacked so-discount-container">
          <input
            type="text"
            inputMode="decimal"
            aria-label={`Discount percentage for line ${index + 1}`}
            className={`text-input ${isDiscountExceeded ? "discount-input-exceeded" : ""}`}
            value={discountText}
            onChange={handleDiscountChange}
            onBlur={handleDiscountBlur}
            disabled={submitting}
            placeholder={maxDiscount !== null ? `Max ${maxDiscount}%` : undefined}
          />
          <span className="qty-label-row so-discount-label-row">
            <span className="qty-available-label">Amt: {discountAmount.toFixed(2)}</span>
            <span
              className={`qty-available-label ${
                isDiscountExceeded ? "error-text font-medium" : ""
              }`}
            >
              Max: {maxDiscount !== null ? `${maxDiscount}%` : "-"}
            </span>
          </span>
        </div>
      </td>

      <td>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`Quantity for line ${index + 1}`}
          className="text-input input-narrow"
          value={qtyText}
          onChange={handleQtyChange}
          onBlur={handleQtyBlur}
          disabled={submitting}
        />
      </td>

      <td className="text-center">
        <span>{line.product ? availableStock : "-"}</span>
      </td>

      <td className="text-center">
        <span>
          {toOrderQty === null ? (
            "-"
          ) : (
            <StatusBadge label={String(toOrderQty)} tone={toOrderQty <= 0 ? "completed" : "pending"} />
          )}
        </span>
      </td>

      <td className="text-right">
        <span className="table-count">
          Rs {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </td>

      <td className="text-center">
        <button
          type="button"
          className="secondary-action table-action po-icon-btn po-icon-btn-danger"
          onClick={handleRemoveClick}
          disabled={submitting || !canRemove}
          title="Remove line"
          aria-label={`Remove line ${index + 1}`}
        >
          <Icons.Trash size={14} />
        </button>
      </td>
    </tr>
  )
}
