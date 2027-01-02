import { useCallback } from "react"
import { Pause, Trash2, CreditCard } from "lucide-react"
import type { PosCartItem } from "../models/pos"
import type { PosCustomerOption, PosLocationOption } from "../hooks/usePosRegister"
import { computeLineTotal } from "../utils/posCalculations"

interface PosCartPanelProps {
  cart: PosCartItem[]
  orderDiscountPercent: number
  totals: {
    subtotal: number
    orderDiscountAmount: number
    netTotal: number
    itemCount: number
  }
  locations: PosLocationOption[]
  customers: PosCustomerOption[]
  selectedLocationId: number | null
  selectedCustomerId: number | null
  onLocationChange: (locationId: number | null) => void
  onCustomerChange: (customerId: number | null) => void
  onOrderDiscountChange: (discount: number) => void
  onUpdateQty: (productId: number, qty: number) => void
  onUpdateDiscount: (productId: number, discount: number) => void
  onRemoveItem: (productId: number) => void
  onClearCart: () => void
  onHoldCart: () => void
  onPayClick: () => void
}

export function PosCartPanel({
  cart,
  orderDiscountPercent,
  totals,
  locations,
  customers,
  selectedLocationId,
  selectedCustomerId,
  onLocationChange,
  onCustomerChange,
  onOrderDiscountChange,
  onUpdateQty,
  onUpdateDiscount,
  onRemoveItem,
  onClearCart,
  onHoldCart,
  onPayClick,
}: PosCartPanelProps) {
  const handleLocationSelect = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onLocationChange(e.target.value ? Number(e.target.value) : null)
    },
    [onLocationChange],
  )

  const handleCustomerSelect = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      onCustomerChange(e.target.value ? Number(e.target.value) : null)
    },
    [onCustomerChange],
  )

  const handleOrderDiscountInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onOrderDiscountChange(Number(e.target.value || 0))
    },
    [onOrderDiscountChange],
  )

  return (
    <aside className="panel panel-strong pos-cart-panel">
      <div className="pos-cart-selectors">
        <label className="field-group">
          <span>Counter Location</span>
          <select
            className="text-input"
            aria-label="Counter Location"
            value={selectedLocationId ?? ""}
            onChange={handleLocationSelect}
          >
            <option value="">All Locations</option>
            {locations.map((loc) => (
              <option key={loc.Id} value={loc.Id}>
                {loc.LocationName}
              </option>
            ))}
          </select>
        </label>
        <label className="field-group">
          <span>Customer</span>
          <select
            className="text-input"
            aria-label="Customer"
            value={selectedCustomerId ?? ""}
            onChange={handleCustomerSelect}
          >
            <option value="">Walk-in Customer</option>
            {customers.map((c) => (
              <option key={c.CustomerID} value={c.CustomerID}>
                {c.Name} ({c.CustomerCode})
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="pos-cart-items">
        {cart.length === 0 ? (
          <div className="empty-state">
            Cart is empty. Scan a barcode or tap a product tile to start.
          </div>
        ) : (
          cart.map((item) => (
            <div key={item.productId} className="pos-cart-row">
              <div className="pos-cart-row-head">
                <div>
                  <strong>{item.name}</strong>
                  <span className="muted-caption">
                    {item.code} · LKR {item.unitPrice.toFixed(2)}
                  </span>
                </div>
                <button
                  type="button"
                  className="ghost-danger-btn"
                  onClick={() => onRemoveItem(item.productId)}
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="pos-cart-row-controls">
                <div className="pos-qty-stepper">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => onUpdateQty(item.productId, item.quantity - 1)}
                    aria-label={`Decrease ${item.name} quantity`}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    className="text-input pos-mini-input"
                    value={item.quantity}
                    aria-label={`Quantity for ${item.name}`}
                    onChange={(e) => onUpdateQty(item.productId, Number(e.target.value || 1))}
                  />
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => onUpdateQty(item.productId, item.quantity + 1)}
                    aria-label={`Increase ${item.name} quantity`}
                  >
                    +
                  </button>
                </div>
                <label className="pos-disc-field">
                  <span>Disc %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="text-input pos-mini-input"
                    value={item.discountPercent}
                    aria-label={`Discount percent for ${item.name}`}
                    onChange={(e) => onUpdateDiscount(item.productId, Number(e.target.value || 0))}
                  />
                </label>
                <strong className="pos-line-total">
                  LKR {computeLineTotal(item).toFixed(2)}
                </strong>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pos-cart-summary">
        <div className="pos-summary-row">
          <span>Items ({totals.itemCount})</span>
          <span>LKR {totals.subtotal.toFixed(2)}</span>
        </div>
        <div className="pos-summary-row">
          <span>Order Discount (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            className="text-input pos-mini-input"
            value={orderDiscountPercent}
            aria-label="Order discount percent"
            onChange={handleOrderDiscountInput}
          />
        </div>
        <div className="pos-summary-total">
          <span>Net Total</span>
          <strong>LKR {totals.netTotal.toFixed(2)}</strong>
        </div>

        <div className="pos-cart-actions">
          <button
            type="button"
            className="secondary-action"
            disabled={cart.length === 0}
            onClick={onHoldCart}
            title="Hold cart (F8)"
          >
            <Pause size={15} aria-hidden="true" />
            <span>Hold (F8)</span>
          </button>
          <button
            type="button"
            className="secondary-action"
            disabled={cart.length === 0}
            onClick={onClearCart}
          >
            Clear
          </button>
          <button
            type="button"
            className="primary-action pos-pay-btn"
            disabled={cart.length === 0}
            onClick={onPayClick}
          >
            <CreditCard size={16} aria-hidden="true" />
            <span>Pay (F4)</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
