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
  const requestSeqRef = useRef(0)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setQuery(value ? `${value.Code} — ${value.Name}` : "")
  }, [value])

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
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
