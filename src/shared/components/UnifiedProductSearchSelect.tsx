"use client"
import type { ProductRecord } from "../../features/products/models/productTypes"
import { useUnifiedProductSearchSelect } from "../hooks/useUnifiedProductSearchSelect"

interface UnifiedProductSearchSelectProps {
  value: ProductRecord | null
  productTypeId?: number | null
  placeholder?: string
  disabled?: boolean
  onSelect: (product: ProductRecord | null) => void
}

export function UnifiedProductSearchSelect({
  value,
  productTypeId = null,
  placeholder = "Search product by code, name, brand...",
  disabled = false,
  onSelect,
}: UnifiedProductSearchSelectProps) {
  const {
    query,
    results,
    isOpen,
    loading,
    handleInputChange,
    handleFocus,
    handleChoose,
  } = useUnifiedProductSearchSelect({ value, productTypeId, onSelect })

  return (
    <div className="position-relative tm-product-search-control">
      <input
        type="search"
        className="form-control"
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={handleFocus}
        onChange={handleInputChange}
      />

      {isOpen && !disabled && (
        <div className="list-group position-absolute w-100 shadow-sm mt-1 tm-search-dropdown-menu">
          {loading ? (
            <div className="list-group-item text-muted small">Searching products...</div>
          ) : results.length === 0 ? (
            <div className="list-group-item text-muted small">No matching products found.</div>
          ) : (
            results.map((item) => (
              <button
                key={item.Id}
                type="button"
                className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                onClick={() => handleChoose(item)}
              >
                <span>
                  <strong>{item.Code}</strong> — {item.Name}
                  {item.ProductTypeName ? ` (${item.ProductTypeName})` : ""}
                </span>
                <span className="text-muted small">{Number(item.UnitPrice || 0).toFixed(2)}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
