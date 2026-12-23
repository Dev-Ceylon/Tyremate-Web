"use client"
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react"
import type { ProductRecord } from "../../features/products/models/productTypes"

interface UseUnifiedProductSearchSelectOptions {
  value: ProductRecord | null
  productTypeId?: number | null
  onSelect: (product: ProductRecord | null) => void
}

export function useUnifiedProductSearchSelect({
  value,
  productTypeId = null,
  onSelect,
}: UseUnifiedProductSearchSelectOptions) {
  const [query, setQuery] = useState(value ? `${value.Code} — ${value.Name}` : "")
  const [results, setResults] = useState<ProductRecord[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number
    left: number
    width: number
  } | null>(null)
  const requestSeqRef = useRef(0)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const dropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setQuery(value ? `${value.Code} — ${value.Name}` : "")
  }, [value])

  useEffect(() => {
    if (!isOpen) {
      setDropdownCoords(null)
      return
    }

    const updatePosition = () => {
      const el = containerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const minWidth = Math.max(rect.width, 320)
      const maxWidth = Math.max(240, window.innerWidth - 24)
      const width = Math.min(minWidth, maxWidth)
      const left = Math.min(rect.left, Math.max(12, window.innerWidth - width - 12))
      setDropdownCoords({
        top: rect.bottom + 4,
        left,
        width,
      })
    }

    updatePosition()

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener("mousedown", handlePointerDown)
    window.addEventListener("scroll", updatePosition, true)
    window.addEventListener("resize", updatePosition)
    return () => {
      document.removeEventListener("mousedown", handlePointerDown)
      window.removeEventListener("scroll", updatePosition, true)
      window.removeEventListener("resize", updatePosition)
    }
  }, [isOpen])

  const runSearch = useCallback(
    async (term: string) => {
      const seq = ++requestSeqRef.current
      setLoading(true)
      try {
        const cleanedTerm = term.replace(/\s*—\s*/g, " ").trim()
        const items = await window.api.products.search({
          query: cleanedTerm,
          productTypeId,
          activeOnly: true,
          limit: 25,
        })
        if (seq === requestSeqRef.current) {
          setResults(items)
        }
      } catch {
        if (seq === requestSeqRef.current) {
          setResults([])
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false)
        }
      }
    },
    [productTypeId],
  )

  useEffect(() => {
    if (!isOpen) return
    const delay = query.trim() === "" ? 0 : 250
    const timer = setTimeout(() => {
      void runSearch(query)
    }, delay)
    return () => clearTimeout(timer)
  }, [isOpen, query, runSearch])

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value
      setQuery(next)
      setIsOpen(true)
      if (value && next === "") {
        onSelect(null)
      }
    },
    [onSelect, value],
  )

  const handleFocus = useCallback(() => {
    setIsOpen(true)
  }, [])

  const handleClear = useCallback(() => {
    setQuery("")
    if (value) {
      onSelect(null)
    }
    setIsOpen(true)
  }, [onSelect, value])

  const handleChoose = useCallback(
    (item: ProductRecord) => {
      onSelect(item)
      setQuery(value ? `${item.Code} — ${item.Name}` : "")
      setIsOpen(false)
    },
    [onSelect, value],
  )

  return {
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
  }
}
