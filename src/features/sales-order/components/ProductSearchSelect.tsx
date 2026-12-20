import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import type { TyreRecord } from "../../master-data/tyres/models/tyre"
import type { BatteryRecord } from "../../master-data/batteries/models/battery"

export type ProductCategory = "tyre" | "battery"

type ProductOption = {
  id: number
  primary: string
  searchText: string
  meta: string
}

type Props = {
  category: ProductCategory
  tyres: TyreRecord[]
  batteries: BatteryRecord[]
  value: number | ""
  onChange: (value: number | "") => void
  onSearchChange?: (term: string) => void
  totalCount?: number
  disabled?: boolean
  loading?: boolean
  required?: boolean
  ariaLabel?: string
  inputId?: string
}

export function getTyreOptionLabel(tyre: TyreRecord) {
  return `${tyre.Brand || "NA"} / ${tyre.Size || "NA"}`
}

export function getBatteryOptionLabel(battery: BatteryRecord) {
  return `${battery.Brand || "NA"} ${battery.Model || "NA"} (${battery.Capacity || "NA"} ${battery.Voltage || "NA"})`
}

function asText(value: unknown): string {
  return value === null || value === undefined ? "" : String(value)
}

function supplierText(record: { SupplierCodes?: string | null; SupplierNames?: string | null }): string {
  return [record.SupplierCodes, record.SupplierNames].filter(Boolean).join(" · ")
}

function stockText(record: { AvailableQuantity?: number | null }): string {
  return record.AvailableQuantity === null || record.AvailableQuantity === undefined
    ? ""
    : `Stock: ${record.AvailableQuantity}`
}

function tyreOption(tyre: TyreRecord): ProductOption {
  const primary = getTyreOptionLabel(tyre)
  const searchText = [
    String(tyre.Id),
    tyre.Brand,
    tyre.Size,
    tyre.Pattern,
    tyre.LL_SR,
    tyre.PR,
    tyre.SideWall,
    tyre.DOT,
    tyre.SupplierCodes,
    tyre.SupplierNames,
  ]
    .map(asText)
    .join(" ")
    .toLowerCase()

  return {
    id: tyre.Id,
    primary,
    searchText,
    meta: [
      stockText(tyre),
      supplierText(tyre),
      [tyre.Pattern, tyre.SideWall].filter(Boolean).join(" / "),
    ]
      .filter(Boolean)
      .join(" · "),
  }
}

function batteryOption(battery: BatteryRecord): ProductOption {
  const primary = getBatteryOptionLabel(battery)
  const searchText = [
    String(battery.Id),
    battery.Brand,
    battery.Model,
    battery.Series,
    battery.Voltage,
    battery.Capacity,
    battery.Technology,
    battery.Application,
    battery.WarrantyMonths,
    battery.BatchCode,
    battery.SupplierCodes,
    battery.SupplierNames,
  ]
    .map(asText)
    .join(" ")
    .toLowerCase()

  return {
    id: battery.Id,
    primary,
    searchText,
    meta: [
      stockText(battery),
      supplierText(battery),
      [battery.Series, battery.Technology, battery.BatchCode].filter(Boolean).join(" / "),
    ]
      .filter(Boolean)
      .join(" · "),
  }
}

export function ProductSearchSelect({
  category,
  tyres,
  batteries,
  value,
  onChange,
  onSearchChange,
  totalCount,
  disabled = false,
  loading = false,
  required = false,
  ariaLabel,
  inputId,
}: Props) {
  const generatedId = useId()
  const id = inputId ?? generatedId
  const listboxId = `${id}-listbox`
  const rootRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)
  const debounceRef = useRef<number | null>(null)

  const isBattery = category === "battery"
  const options = useMemo(
    () => (isBattery ? batteries.map(batteryOption) : tyres.map(tyreOption)),
    [batteries, isBattery, tyres],
  )

  const selected = useMemo(
    () => (value === "" ? null : options.find((option) => option.id === value) ?? null),
    [options, value],
  )

  const normalizedQuery = query.trim().toLowerCase()
  const filtered = useMemo(() => {
    if (onSearchChange) return options
    if (!normalizedQuery) return options
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean)

    const scored = options
      .map((option) => {
        if (!tokens.every((token) => option.searchText.includes(token))) return null
        const primary = option.primary.toLowerCase()
        let score = 3
        if (String(option.id) === normalizedQuery || primary === normalizedQuery) score = 0
        else if (primary.startsWith(normalizedQuery)) score = 1
        else if (primary.includes(normalizedQuery)) score = 2
        return { option, score }
      })
      .filter((entry): entry is { option: ProductOption; score: number } => entry !== null)

    scored.sort(
      (a, b) =>
        a.score - b.score ||
        a.option.primary.localeCompare(b.option.primary) ||
        a.option.id - b.option.id,
    )
    return scored.map((entry) => entry.option)
  }, [normalizedQuery, onSearchChange, options])

  const visible = useMemo(() => filtered.slice(0, 100), [filtered])
  const resultTotal = onSearchChange ? (totalCount ?? filtered.length) : filtered.length

  const closeMenu = useCallback(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    setOpen(false)
    setQuery("")
    setActiveIndex(0)
    setMenuStyle(null)
  }, [])

  useEffect(() => {
    setQuery("")
    setActiveIndex(0)
  }, [category, value])

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
    }
  }, [])

  useEffect(() => {
    if (disabled || loading) closeMenu()
  }, [closeMenu, disabled, loading])

  useEffect(() => {
    if (!open) return
    setActiveIndex((prev) => (visible.length === 0 ? 0 : Math.min(prev, visible.length - 1)))
  }, [open, visible.length])

  const updateMenuPosition = useCallback(() => {
    const input = inputRef.current
    if (!input) return

    const rect = input.getBoundingClientRect()
    const gap = 4
    const width = Math.min(
      Math.max(rect.width, 220),
      Math.max(160, window.innerWidth - 16),
    )
    const below = window.innerHeight - rect.bottom - gap
    const above = rect.top - gap
    const flip = below < 160 && above > below
    const maxHeight = Math.min(280, Math.max(120, flip ? above : below))
    const top = flip
      ? Math.max(8, rect.top - gap - maxHeight)
      : rect.bottom + gap
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))

    setMenuStyle({ top, left, width, maxHeight })
  }, [])

  useEffect(() => {
    if (!open) return
    updateMenuPosition()
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
    }
  }, [open, updateMenuPosition])

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) closeMenu()
    }
    document.addEventListener("mousedown", onPointerDown)
    return () => document.removeEventListener("mousedown", onPointerDown)
  }, [closeMenu])

  const selectOption = (option: ProductOption) => {
    onChange(option.id)
    setQuery("")
    setActiveIndex(0)
    setOpen(false)
    setMenuStyle(null)
  }

  const clearSelection = () => {
    onChange("")
    setQuery("")
    setActiveIndex(0)
    setOpen(true)
    inputRef.current?.focus()
  }

  const displayValue = open
    ? normalizedQuery !== ""
      ? query
      : selected?.primary ?? ""
    : selected?.primary ?? ""

  const handleInputChange = (next: string) => {
    if (!open) setOpen(true)
    setQuery(next)
    setActiveIndex(0)
    if (next === "" && value !== "") onChange("")
    if (onSearchChange) {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      debounceRef.current = window.setTimeout(() => {
        onSearchChange(next.trim())
      }, 250)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (disabled || loading) return

    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(0)
        return
      }
      setActiveIndex((current) => Math.min(current + 1, Math.max(visible.length - 1, 0)))
      return
    }

    if (event.key === "ArrowUp") {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActiveIndex(0)
        return
      }
      setActiveIndex((current) => Math.max(current - 1, 0))
      return
    }

    if (event.key === "Enter") {
      if (open) {
        event.preventDefault()
        const option = visible[activeIndex]
        if (option) selectOption(option)
      }
      return
    }

    if (event.key === "Escape") {
      if (open) {
        event.preventDefault()
        event.stopPropagation()
        closeMenu()
      }
      return
    }

    if (event.key === "Tab") closeMenu()
  }

  const productWord = isBattery ? "battery" : "tyre"
  const loadingPlaceholder = isBattery ? "Loading batteries…" : "Loading tyres…"
  const emptyMessage = isBattery ? "No matching batteries" : "No matching tyres"
  const showClear = !disabled && !loading && (value !== "" || query.length > 0)

  return (
    <div
      className={`tm-select-loading-wrap tm-product-search ${loading ? "is-loading" : ""}`}
      ref={rootRef}
    >
      <div className="tm-product-search-control">
        <input
          ref={inputRef}
          id={id}
          className="text-input tm-product-search-input"
          type="text"
          role="combobox"
          aria-label={ariaLabel ?? (isBattery ? "Battery" : "Tyre")}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && visible[activeIndex]
              ? `${id}-opt-${visible[activeIndex].id}`
              : undefined
          }
          aria-required={required}
          aria-invalid={required && value === "" && !loading}
          required={required}
          autoComplete="off"
          placeholder={loading ? loadingPlaceholder : `Search or select ${productWord}…`}
          value={displayValue}
          disabled={disabled || loading}
          onFocus={() => {
            if (disabled || loading) return
            setOpen(true)
            setQuery("")
            setActiveIndex(0)
            updateMenuPosition()
          }}
          onChange={(event) => handleInputChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        {showClear ? (
          <button
            type="button"
            className="tm-product-search-clear"
            aria-label={`Clear selected ${productWord}`}
            onMouseDown={(event) => {
              event.preventDefault()
              clearSelection()
            }}
          >
            ×
          </button>
        ) : null}
        {loading ? (
          <span className="tm-select-spinner" aria-hidden="true" title={loadingPlaceholder}>
            <span className="tm-spinner tm-spinner-xs" />
          </span>
        ) : null}
      </div>

      {open && !disabled && !loading ? (
        <div
          className="tm-product-search-listbox"
          role="listbox"
          id={listboxId}
          aria-label={ariaLabel ?? (isBattery ? "Batteries" : "Tyres")}
          style={menuStyle ?? undefined}
        >
          {visible.length === 0 ? (
            <div className="tm-product-search-empty">{emptyMessage}</div>
          ) : (
            <>
              {visible.map((option, index) => {
                const isSelected = option.id === value
                const isActive = index === activeIndex
                return (
                  <button
                    key={option.id}
                    id={`${id}-opt-${option.id}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`tm-product-search-option${isActive ? " is-active" : ""}${isSelected ? " is-selected" : ""}`}
                    onMouseDown={(event) => {
                      event.preventDefault()
                      selectOption(option)
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    <span className="tm-product-search-option-main">{option.primary}</span>
                  </button>
                )
              })}
              {filtered.length > visible.length ? (
                <div className="tm-product-search-empty">
                  Showing first {visible.length} of {filtered.length} matches — type more to narrow
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {required ? (
        <input
          tabIndex={-1}
          aria-hidden="true"
          className="tm-product-search-required-shadow"
          value={value !== "" ? String(value) : query}
          onChange={() => {}}
          disabled={disabled || loading}
          required={required}
        />
      ) : null}
    </div>
  )
}
