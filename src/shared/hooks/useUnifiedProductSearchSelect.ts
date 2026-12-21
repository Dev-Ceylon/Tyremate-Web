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

  useEffect(() => {
    setQuery(value ? `${value.Code} — ${value.Name}` : "")
  }, [value])

  const runSearch = useCallback(
    async (term: string) => {
      const seq = ++requestSeqRef.current
      setLoading(true)
      try {
        const items = await window.api.products.search({
          query: term,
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
    const timer = setTimeout(() => {
      void runSearch(query)
    }, 250)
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

  const handleChoose = useCallback(
    (item: ProductRecord) => {
      onSelect(item)
      setQuery(`${item.Code} — ${item.Name}`)
      setIsOpen(false)
    },
    [onSelect],
  )

  return {
    query,
    results,
    isOpen,
    loading,
    handleInputChange,
    handleFocus,
    handleChoose,
  }
}
