import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import type { CustomerRecord } from "../../master-data/customers/models/customer"

const MAX_VISIBLE_OPTIONS = 100

type Props = {
  customers: CustomerRecord[]
  value: number | ""
  onChange: (value: number | "") => void
  onSearchChange?: (term: string) => void
  totalCount?: number
  disabled?: boolean
  loading?: boolean
  required?: boolean
}

function getCustomerLabel(customer: CustomerRecord) {
  return `${customer.CustomerCode} - ${customer.Name}`
}

function getSearchText(customer: CustomerRecord) {
  return [
    customer.CustomerCode,
    customer.Name,
    customer.Contact ?? "",
    customer.TinNo ?? "",
    customer.VatNo ?? "",
  ]
    .join(" ")
    .toLowerCase()
}

export function CustomerSearchSelect({
  customers,
  value,
  onChange,
  onSearchChange,
  totalCount,
  disabled = false,
  loading = false,
  required = false,
}: Props) {
  const id = useId()
  const listboxId = `${id}-listbox`
  const rootRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const lastSearchTermRef = useRef("")

  const selected = useMemo(
    () => (value === "" ? null : customers.find((c) => c.CustomerID === value) ?? null),
    [customers, value],
  )

  const filtered = useMemo(() => {
    // With server search enabled the list already contains only matching rows.
    // Keep the local filter as a fallback for callers that do not pass onSearchChange.
    if (onSearchChange) return customers
    const q = query.trim().toLowerCase()
    if (!q) return customers
    const tokens = q.split(/\s+/).filter(Boolean)
    return customers.filter((customer) => {
      const hay = getSearchText(customer)
      return tokens.every((t) => hay.includes(t))
    })
  }, [customers, onSearchChange, query])

  const visible = useMemo(() => filtered.slice(0, MAX_VISIBLE_OPTIONS), [filtered])

  useEffect(() => {
    if (!onSearchChange || query === lastSearchTermRef.current) return
    const timer = window.setTimeout(() => {
      lastSearchTermRef.current = query
      onSearchChange(query)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, onSearchChange])

  useEffect(() => {
    if (!open) return
    setActiveIndex((prev) => {
      if (visible.length === 0) return 0
      return Math.min(prev, visible.length - 1)
    })
  }, [open, visible.length])

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery("")
      }
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [])

  const closeMenu = useCallback(() => {
    setOpen(false)
    setQuery("")
    setActiveIndex(0)
  }, [])

  const selectCustomer = useCallback((customerId: number) => {
    onChange(customerId)
    setOpen(false)
    setQuery("")
    setActiveIndex(0)
  }, [onChange])

  const clearSelection = useCallback(() => {
    onChange("")
    setQuery("")
    setActiveIndex(0)
    setOpen(true)
    inputRef.current?.focus()
  }, [onChange])

  const handleInputFocus = useCallback(() => {
    if (disabled) return
    setOpen(true)
    setQuery("")
    setActiveIndex(0)
  }, [disabled])

  const handleInputClick = useCallback(() => {
    if (disabled || open) return
    setOpen(true)
    setActiveIndex(0)
  }, [disabled, open])

  const handleClearMouseDown = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault()
    clearSelection()
  }, [clearSelection])

  const displayValue = open
    ? query !== ""
      ? query
      : selected
        ? getCustomerLabel(selected)
        : ""
    : selected
      ? getCustomerLabel(selected)
      : ""

  const handleInputChange = (next: string) => {
    if (!open) setOpen(true)
    setQuery(next)
    setActiveIndex(0)
    if (next === "" && value !== "") {
      onChange("")
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(0)
        return
      }
      setActiveIndex((i) => Math.min(i + 1, Math.max(visible.length - 1, 0)))
      return
    }
    if (e.key === "ArrowUp") {
      e.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(0)
        return
      }
      setActiveIndex((i) => Math.max(i - 1, 0))
      return
    }
    if (e.key === "Enter") {
      if (open) {
        e.preventDefault()
        const option = visible[activeIndex]
        if (option) selectCustomer(option.CustomerID)
      }
      return
    }
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault()
        e.stopPropagation()
        closeMenu()
      }
      return
    }
    if (e.key === "Tab") {
      closeMenu()
    }
  }

  const showClear = !disabled && (value !== "" || query.length > 0)

  return (
    <div className={`tm-select-loading-wrap tm-customer-search ${isLoadingClass(loading)}`} ref={rootRef}>
      <div className="tm-customer-search-control">
        <input
          ref={inputRef}
          id={id}
          className="text-input tm-customer-search-input"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={open && visible[activeIndex] ? `${id}-opt-${visible[activeIndex].CustomerID}` : undefined}
          aria-required={required}
          aria-invalid={required && value === ""}
          required={required}
          autoComplete="off"
          placeholder="Search customer by name, code, or phone..."
          value={displayValue}
          disabled={disabled}
          onFocus={handleInputFocus}
          onClick={handleInputClick}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        {showClear ? (
          <button
            type="button"
            className="tm-customer-search-clear"
            aria-label="Clear selected customer"
            onMouseDown={handleClearMouseDown}
          >
            ×
          </button>
        ) : null}
        {loading && (
          <span className="tm-select-spinner" aria-hidden="true" title="Loading customers...">
            <span className="tm-spinner tm-spinner-xs" />
          </span>
        )}
      </div>

      {open && !disabled ? (
        <div className="tm-customer-search-listbox" role="listbox" id={listboxId}>
          {visible.length === 0 ? (
            <div className="tm-customer-search-empty">
              {loading ? "Searching customers..." : "No matching customers"}
            </div>
          ) : (
            <>
              {visible.map((customer, index) => {
                const isSelected = customer.CustomerID === value
                const isActive = index === activeIndex
                return (
                  <button
                    key={customer.CustomerID}
                    id={`${id}-opt-${customer.CustomerID}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`tm-customer-search-option${isActive ? " is-active" : ""}${isSelected ? " is-selected" : ""}`}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      selectCustomer(customer.CustomerID)
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <span className="tm-customer-search-option-main">{getCustomerLabel(customer)}</span>
                    {customer.Contact ? <span className="tm-customer-search-option-meta">{customer.Contact}</span> : null}
                  </button>
                )
              })}
              {(typeof totalCount === "number" ? totalCount > visible.length : filtered.length > visible.length) ? (
                <div className="tm-customer-search-footer">
                  Showing first {visible.length} of {typeof totalCount === "number" ? totalCount : filtered.length} matches. Refine your search.
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {/* Preserve form-required semantics for registered customer selection */}
      {required ? (
        <input
          tabIndex={-1}
          aria-hidden="true"
          className="tm-customer-search-required-shadow"
          value={value !== "" ? String(value) : query}
          onChange={() => {}}
          disabled={disabled}
          required={required}
        />
      ) : null}
    </div>
  )
}

function isLoadingClass(loading: boolean) {
  return loading ? "is-loading" : ""
}
