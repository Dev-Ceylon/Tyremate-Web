import { CheckCircle2 } from "lucide-react"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { useSpecificationFilters } from "../hooks/useSpecificationFilters"
import type {
  InquirySpecificationItem,
  SpecificationDeliveryFilter,
  SpecificationStockFilter,
} from "../utils/inquirySpecificationFilter"

type InquirySpecificationsCardProps = {
  inquiryId: number
  isBattery: boolean
  items: InquirySpecificationItem[]
  totalQty: number
  totalValue: number
}

/**
 * Displays the Tyre or Battery Specifications table with interactive brand,
 * size/capacity, delivery progress, stock readiness, and keyword filters.
 */
export function InquirySpecificationsCard({
  inquiryId,
  isBattery,
  items,
  totalQty,
  totalValue,
}: InquirySpecificationsCardProps) {
  const {
    filters,
    filterOptions,
    filteredItems,
    isFiltering,
    filteredTotals,
    setSearchQuery,
    setBrand,
    setSecondaryValue,
    setDeliveryStatus,
    setStockStatus,
    resetFilters,
  } = useSpecificationFilters({ inquiryId, isBattery, items })

  const secondaryLabel = isBattery ? "Capacity" : "Size"
  const secondaryAllLabel = isBattery ? "All Capacities" : "All Sizes"
  const unitLabel = (qty: number) =>
    isBattery ? `batter${qty !== 1 ? "ies" : "y"}` : `tyre${qty !== 1 ? "s" : ""}`

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <h2>{isBattery ? "Battery Specifications" : "Tyre Specifications"}</h2>
        <div className="header-actions">
          <span className="stat-badge">
            {totalQty} {unitLabel(totalQty)}
          </span>
          <span className="stat-badge">
            Rs {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="table-filter-controls">
        <div className="search-input-wrapper">
          <input
            type="text"
            className="text-input search-input"
            aria-label={isBattery ? "Search battery specifications" : "Search tyre specifications"}
            placeholder={
              isBattery
                ? "Search brand, model, capacity, part no..."
                : "Search brand, size, pattern..."
            }
            value={filters.searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {filters.searchQuery ? (
            <button
              type="button"
              className="search-clear-button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear specification search"
            >
              ✕
            </button>
          ) : null}
        </div>

        <div className="table-filter-field">
          <label className="filter-field-label" htmlFor="spec-brand-filter">
            Brand
          </label>
          <select
            id="spec-brand-filter"
            className="text-input"
            value={filters.brand}
            onChange={(e) => setBrand(e.target.value)}
          >
            <option value="all">All Brands</option>
            {filterOptions.brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </div>

        <div className="table-filter-field">
          <label className="filter-field-label" htmlFor="spec-secondary-filter">
            {secondaryLabel}
          </label>
          <select
            id="spec-secondary-filter"
            className="text-input"
            value={filters.secondaryValue}
            onChange={(e) => setSecondaryValue(e.target.value)}
          >
            <option value="all">{secondaryAllLabel}</option>
            {filterOptions.secondaryValues.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        </div>

        <div className="table-filter-field">
          <label className="filter-field-label" htmlFor="spec-delivery-filter">
            Delivery
          </label>
          <select
            id="spec-delivery-filter"
            className="text-input"
            value={filters.deliveryStatus}
            onChange={(e) => setDeliveryStatus(e.target.value as SpecificationDeliveryFilter)}
          >
            <option value="all">All Deliveries</option>
            <option value="delivered">Delivered</option>
            <option value="pending">Pending Completion</option>
            <option value="remaining">Undelivered</option>
          </select>
        </div>

        <div className="table-filter-field">
          <label className="filter-field-label" htmlFor="spec-stock-filter">
            Stock
          </label>
          <select
            id="spec-stock-filter"
            className="text-input"
            value={filters.stockStatus}
            onChange={(e) => setStockStatus(e.target.value as SpecificationStockFilter)}
          >
            <option value="all">All Stock</option>
            <option value="in_stock">Ready in Stock</option>
            <option value="to_order">Need to Order</option>
          </select>
        </div>

        {isFiltering ? (
          <button
            type="button"
            className="secondary-action"
            onClick={resetFilters}
          >
            Reset Filters
          </button>
        ) : null}
      </div>

      {isFiltering ? (
        <div className="search-results-info">
          <p className="hero-text">
            Showing {filteredItems.length} of {items.length} line{items.length === 1 ? "" : "s"} ·{" "}
            {filteredTotals.qty} of {totalQty} {unitLabel(totalQty)} · Rs{" "}
            {filteredTotals.value.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
      ) : null}

      <div className="table-scroll tm-table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>{isBattery ? "Battery (Brand)" : "Tyre (Brand)"}</th>
              <th>{isBattery ? "Model (Capacity / Voltage)" : "Size - Pattern"}</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Disc %</th>
              <th className="text-right">Qty</th>
              <th className="text-right">On Hand</th>
              <th className="text-right">To Order</th>
              <th className="text-center">Delivered</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center text-muted spec-empty-cell">
                  <div className="spec-empty-cell-inner">
                    <span>
                      {isFiltering
                        ? "No specifications match the selected filters."
                        : "No specifications recorded for this inquiry."}
                    </span>
                    {isFiltering ? (
                      <button
                        type="button"
                        className="text-link"
                        onClick={resetFilters}
                      >
                        Reset Filters
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ) : (
              filteredItems.map((item: any) => {
                const lineTotal = item.Price * item.Qty * (1 - item.Discount / 100)
                const available = item.AvailableQuantity ?? 0
                const toOrder = item.NeedToOrderQty ?? 0
                const orderedQty = Number(item.Qty ?? 0) || 0
                const deliveredQty = Number(item.DeliveredQty ?? 0) || 0
                const pendingDeliveryQty = Number(item.PendingDeliveryQty ?? 0) || 0
                const isFullyDelivered = orderedQty > 0 && deliveredQty >= orderedQty
                const specText = isBattery
                  ? `${item.Model || "N/A"} (${item.Capacity || "N/A"} ${item.Voltage || "N/A"})`
                  : `${item.Size || "N/A"} - ${item.Pattern || "N/A"}`

                return (
                  <tr key={item.ID}>
                    <td className="text-muted">{item.Brand || "NA"}</td>
                    <td>
                      <span className="font-medium">{specText}</span>
                    </td>
                    <td className="text-right">Rs {item.Price.toLocaleString()}</td>
                    <td className="text-right">
                      <span
                        className={
                          item.DiscountOffered != null && Number(item.Discount) > Number(item.DiscountOffered)
                            ? "error-text font-medium"
                            : undefined
                        }
                        title={
                          item.DiscountOffered != null
                            ? `Max allowed discount: ${item.DiscountOffered}%`
                            : undefined
                        }
                      >
                        {item.Discount}%
                      </span>
                      {item.DiscountOffered != null && (
                        <div className="secondary-text text-xs">Max: {item.DiscountOffered}%</div>
                      )}
                    </td>
                    <td className="text-right font-bold">{item.Qty}</td>
                    <td className="text-right">{available}</td>
                    <td className="text-right">
                      <StatusBadge
                        label={toOrder.toString()}
                        tone={toOrder <= 0 ? "completed" : "pending"}
                      />
                    </td>
                    <td className="text-center">
                      {isFullyDelivered ? (
                        <span
                          className="status-badge status-completed inquiry-delivered-pill"
                          title={`All ${orderedQty} delivered`}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span>{deliveredQty}/{orderedQty} Delivered</span>
                        </span>
                      ) : deliveredQty > 0 || pendingDeliveryQty > 0 ? (
                        <div className="delivery-readiness-stack">
                          <span
                            className={`status-badge ${deliveredQty > 0 ? "status-arrived" : "status-pending"}`}
                          >
                            {deliveredQty}/{orderedQty}
                          </span>
                          {pendingDeliveryQty > 0 ? (
                            <span className="delivery-readiness-sub">
                              {pendingDeliveryQty} pending
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="secondary-text">0/{orderedQty}</span>
                      )}
                    </td>
                    <td className="text-right font-medium">
                      Rs {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
