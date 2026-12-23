"use client"
import { useCallback } from "react"
import { createPortal } from "react-dom"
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
    containerRef,
    dropdownRef,
    dropdownCoords,
    query,
    results,
    isOpen,
    loading,
    handleInputChange,
    handleFocus,
    handleClear,
    handleChoose,
  } = useUnifiedProductSearchSelect({ value, productTypeId, onSelect })

  const handleOptionClick = useCallback(
    (item: ProductRecord) => {
      handleChoose(item)
    },
    [handleChoose],
  )

  return (
    <div ref={containerRef} className="tm-product-search">
      <div className="tm-product-search-control">
        <input
          type="text"
          className="text-input tm-product-search-input"
          value={query}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={handleFocus}
          onChange={handleInputChange}
        />
        {query && !disabled && (
          <button
            type="button"
            className="tm-product-search-clear"
            aria-label="Clear search"
            onClick={handleClear}
          >
            ×
          </button>
        )}
      </div>

      {isOpen &&
        !disabled &&
        dropdownCoords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={dropdownRef}
            className="tm-product-search-listbox tm-product-search-dropdown tm-product-search-portal"
            role="listbox"
            style={{
              top: dropdownCoords.top,
              left: dropdownCoords.left,
              width: dropdownCoords.width,
            }}
          >
            {loading ? (
              <div className="tm-product-search-empty">Searching products...</div>
            ) : results.length === 0 ? (
              <div className="tm-product-search-empty">No matching products found.</div>
            ) : (
              results.map((item) => {
                const brandModel = [item.Brand, item.Model].filter(Boolean).join(" · ")
                const metaParts = [
                  item.ProductTypeName || item.ProductTypeCode,
                  item.AvailableQuantity !== undefined ? `Stock: ${Number(item.AvailableQuantity ?? 0)}` : null,
                  item.Unit,
                  `Price: Rs ${Number(item.UnitPrice || 0).toFixed(2)}`,
                  `Cost: Rs ${Number(item.CostPrice || 0).toFixed(2)}`,
                ].filter(Boolean)

                return (
                  <button
                    key={item.Id}
                    type="button"
                    role="option"
                    aria-selected={value?.Id === item.Id}
                    className={`tm-product-search-option ${value?.Id === item.Id ? "is-selected" : ""}`}
                    onClick={() => handleOptionClick(item)}
                  >
                    <span className="tm-product-search-option-main">
                      <strong>{item.Code}</strong> — {item.Name}
                      {brandModel ? ` (${brandModel})` : ""}
                    </span>
                    <span className="tm-product-search-option-meta">
                      {metaParts.join(" · ")}
                    </span>
                  </button>
                )
              })
            )}
          </div>,
          document.body,
        )}
    </div>
  )
}
