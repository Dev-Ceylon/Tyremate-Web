import { useCallback, useEffect, useMemo, useState } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import type { PosCatalogProduct } from "../models/pos"
import { posClient } from "../services/posClient"

export function useBarcodeLabels() {
  const { showToast } = useToast()
  const [products, setProducts] = useState<PosCatalogProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(24)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [labelCounts, setLabelCounts] = useState<Record<number, number>>({})
  const [generating, setGenerating] = useState(false)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await posClient.getCatalog({
        page,
        limit,
        search: debouncedSearch,
      })
      setProducts(res.items || [])
      setTotal(res.total || 0)
      setTotalPages(res.totalPages || 1)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Load failed",
        message: err instanceof Error ? err.message : "Could not load products",
      })
    } finally {
      setLoading(false)
    }
  }, [page, limit, debouncedSearch, showToast])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  const setLabelCount = useCallback((productId: number, count: number) => {
    const safe = Math.max(0, Math.min(100, Math.floor(Number(count || 0))))
    setLabelCounts((prev) => ({ ...prev, [productId]: safe }))
  }, [])

  const generateMissingBarcodes = useCallback(async () => {
    setGenerating(true)
    try {
      const res = await posClient.generateMissingBarcodes()
      await loadProducts()
      showToast({
        variant: "success",
        title: "Barcodes generated",
        message: `Generated ${res.updatedCount} missing barcode(s).`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Generation failed",
        message: err instanceof Error ? err.message : "Could not generate barcodes",
      })
    } finally {
      setGenerating(false)
    }
  }, [loadProducts, showToast])

  const labelsToPrint = useMemo(() => {
    const list: Array<{ key: string; product: PosCatalogProduct; code: string }> = []
    for (const p of products) {
      const count = labelCounts[p.Id] ?? 1
      const code = p.Barcode || p.Code
      for (let i = 0; i < count; i++) {
        list.push({ key: `${p.Id}-${i}`, product: p, code })
      }
    }
    return list
  }, [products, labelCounts])

  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  return {
    products,
    loading,
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    labelCounts,
    setLabelCount,
    generating,
    generateMissingBarcodes,
    labelsToPrint,
    handlePrint,
  }
}
