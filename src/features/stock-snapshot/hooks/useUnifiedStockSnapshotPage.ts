"use client"
import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import type { ProductTypeRecord, UnifiedStockSnapshotRecord } from "../../products/models/productTypes"

const PAGE_LIMIT = 25

export function useUnifiedStockSnapshotPage() {
  const { hasPermission } = useAuthorization()
  const canView = hasPermission("inventory.view")

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [branches, setBranches] = useState<any[]>([])
  const [selectedTypeId, setSelectedTypeId] = useState<number | "">("")
  const [selectedBranchId, setSelectedBranchId] = useState<number | "">("")
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [searchInput, setSearchInput] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [items, setItems] = useState<UnifiedStockSnapshotRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setSearchQuery(searchInput.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    Promise.all([
      window.api.productTypes.list({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
      window.api.branches.getBranches().catch(() => []),
    ]).then(([typesRes, branchesRes]) => {
      if (cancelled) return
      setProductTypes(typesRes.items || [])
      setBranches(branchesRes || [])
    })
    return () => {
      cancelled = true
    }
  }, [canView])

  const loadSnapshot = useCallback(async () => {
    if (!canView) return
    setLoading(true)
    setError(null)
    try {
      const res = await window.api.stockSnapshots.getUnifiedPaged({
        page,
        limit: PAGE_LIMIT,
        productTypeId: selectedTypeId === "" ? null : selectedTypeId,
        branchId: selectedBranchId === "" ? null : selectedBranchId,
        lowStockOnly,
        search: searchQuery,
      })
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load unified stock snapshot")
    } finally {
      setLoading(false)
    }
  }, [canView, lowStockOnly, page, searchQuery, selectedBranchId, selectedTypeId])

  useEffect(() => {
    void loadSnapshot()
  }, [loadSnapshot])

  const handleTypeChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedTypeId(e.target.value === "" ? "" : Number(e.target.value))
    setPage(1)
  }, [])

  const handleTypeTabChange = useCallback((key: string) => {
    setSelectedTypeId(key === "all" ? "" : Number(key))
    setPage(1)
  }, [])

  const handleBranchChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedBranchId(e.target.value === "" ? "" : Number(e.target.value))
    setPage(1)
  }, [])

  const handleLowStockToggle = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setLowStockOnly(e.target.checked)
    setPage(1)
  }, [])

  const handleSelectAllStock = useCallback(() => {
    setLowStockOnly(false)
    setPage(1)
  }, [])

  const handleSelectLowStockOnly = useCallback(() => {
    setLowStockOnly(true)
    setPage(1)
  }, [])

  const handleSearchChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value)
  }, [])

  const handleClearFilters = useCallback(() => {
    setSelectedTypeId("")
    setSelectedBranchId("")
    setLowStockOnly(false)
    setSearchInput("")
    setSearchQuery("")
    setPage(1)
  }, [])

  const typeTabs = useMemo(
    () => [
      { key: "all", label: "All Types" },
      ...productTypes.map((pt) => ({
        key: String(pt.Id),
        label: pt.Name,
      })),
    ],
    [productTypes],
  )

  const hasActiveFilters =
    selectedTypeId !== "" ||
    selectedBranchId !== "" ||
    lowStockOnly ||
    searchInput.trim() !== ""

  const stats = useMemo(() => {
    const onHand = items.reduce((sum, r) => sum + Number(r.OnHandQty || 0), 0)
    const reserved = items.reduce((sum, r) => sum + Number(r.ReservedQty || 0), 0)
    const available = items.reduce((sum, r) => sum + Number(r.AvailableToSellQty || 0), 0)
    const lowStockCount = items.filter(
      (r) => Number(r.AvailableToSellQty || 0) <= Number(r.ReorderLevel || 0),
    ).length
    return { onHand, reserved, available, lowStockCount }
  }, [items])

  const handlePrevPage = useCallback(() => setPage((p) => Math.max(1, p - 1)), [])
  const handleNextPage = useCallback(() => setPage((p) => Math.min(totalPages, p + 1)), [totalPages])

  return {
    canView,
    productTypes,
    branches,
    selectedTypeId,
    selectedBranchId,
    lowStockOnly,
    searchInput,
    typeTabs,
    hasActiveFilters,
    stats,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    handleTypeChange,
    handleTypeTabChange,
    handleBranchChange,
    handleLowStockToggle,
    handleSelectAllStock,
    handleSelectLowStockOnly,
    handleSearchChange,
    handleClearFilters,
    handlePrevPage,
    handleNextPage,
  }
}
