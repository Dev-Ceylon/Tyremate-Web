"use client"
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import type { ProductRecord, ProductTypeRecord } from "../models/productTypes"

const PAGE_LIMIT = 25

export function useProductsCatalogPage() {
  const { hasPermission } = useAuthorization()
  const canView = hasPermission("products.view")
  const canManageProducts = hasPermission("products.manage")
  const canManageTypes = hasPermission("productTypes.manage")

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [selectedTypeId, setSelectedTypeId] = useState<number | "">("")
  const [activeFilter, setActiveFilter] = useState<"active" | "all">("active")
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [items, setItems] = useState<ProductRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const fetchSeqRef = useRef(0)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null)
  const [suppliersProduct, setSuppliersProduct] = useState<ProductRecord | null>(null)

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    window.api.productTypes
      .list({ page: 1, limit: 100 })
      .then((res) => {
        if (!cancelled) {
          setProductTypes(res.items)
        }
      })
      .catch(() => {
        // Non-fatal: catalog table still loads
      })
    return () => {
      cancelled = true
    }
  }, [canView])

  const loadProducts = useCallback(async () => {
    if (!canView) return
    const seq = ++fetchSeqRef.current
    setLoading(true)
    setError(null)
    try {
      const res = await window.api.products.getPaged({
        page,
        limit: PAGE_LIMIT,
        productTypeId: selectedTypeId === "" ? null : selectedTypeId,
        search: debouncedSearch,
        activeOnly: activeFilter === "active",
      })
      if (seq !== fetchSeqRef.current) return
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      if (seq === fetchSeqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load products")
      }
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false)
      }
    }
  }, [activeFilter, canView, page, debouncedSearch, selectedTypeId])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const handleTypeFilterChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value
    setSelectedTypeId(val === "" ? "" : Number(val))
    setPage(1)
  }, [])

  const handleTypeTabChange = useCallback((key: string) => {
    setSelectedTypeId(key === "all" ? "" : Number(key))
    setPage(1)
  }, [])

  const handleActiveFilterChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setActiveFilter(e.target.value === "all" ? "all" : "active")
    setPage(1)
  }, [])

  const handleStatusSegmentChange = useCallback((status: "active" | "all") => {
    setActiveFilter(status)
    setPage(1)
  }, [])

  const handleClearFilters = useCallback(() => {
    setSelectedTypeId("")
    setActiveFilter("active")
    setSearchInput("")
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

  const hasActiveFilters = selectedTypeId !== "" || activeFilter !== "active" || searchInput.trim() !== ""

  const handleSearchInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value)
  }, [])

  const handleOpenCreate = useCallback(() => {
    setEditingProduct(null)
    setIsFormOpen(true)
  }, [])

  const handleOpenEdit = useCallback((item: ProductRecord) => {
    setEditingProduct(item)
    setIsFormOpen(true)
  }, [])

  const handleCloseForm = useCallback(() => {
    setIsFormOpen(false)
  }, [])

  const handleSavedProduct = useCallback((saved: ProductRecord, isEdit: boolean) => {
    if (isEdit) {
      setItems((prev) => prev.map((row) => (row.Id === saved.Id ? saved : row)))
    } else {
      setItems((prev) => [saved, ...prev.slice(0, PAGE_LIMIT - 1)])
      setTotal((prev) => prev + 1)
    }
  }, [])

  const handleToggleActive = useCallback(async (item: ProductRecord) => {
    try {
      const updated = await window.api.products.setActive(item.Id, !item.IsActive)
      setItems((prev) => prev.map((row) => (row.Id === updated.Id ? updated : row)))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update product status")
    }
  }, [])

  const handleOpenSuppliers = useCallback((item: ProductRecord) => {
    setSuppliersProduct(item)
  }, [])

  const handleCloseSuppliers = useCallback(() => {
    setSuppliersProduct(null)
  }, [])

  const handlePrevPage = useCallback(() => {
    setPage((p) => Math.max(1, p - 1))
  }, [])

  const handleNextPage = useCallback(() => {
    setPage((p) => Math.min(totalPages, p + 1))
  }, [totalPages])

  return {
    canView,
    canManageProducts,
    canManageTypes,
    productTypes,
    selectedTypeId,
    activeFilter,
    searchInput,
    typeTabs,
    hasActiveFilters,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    isFormOpen,
    editingProduct,
    suppliersProduct,
    handleTypeFilterChange,
    handleTypeTabChange,
    handleActiveFilterChange,
    handleStatusSegmentChange,
    handleClearFilters,
    handleSearchInputChange,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseForm,
    handleSavedProduct,
    handleToggleActive,
    handleOpenSuppliers,
    handleCloseSuppliers,
    handlePrevPage,
    handleNextPage,
  }
}
