"use client"
import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import type { ProductTypeRecord } from "../models/productTypes"

const PAGE_LIMIT = 25

export function useProductTypesPage() {
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("productTypes.manage")

  const [items, setItems] = useState<ProductTypeRecord[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ProductTypeRecord | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1)
      setSearchQuery(searchInput.trim())
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const loadTypes = useCallback(async () => {
    if (!canManage) return
    setLoading(true)
    setError(null)
    try {
      const res = await window.api.productTypes.list({
        search: searchQuery,
        page,
        limit: PAGE_LIMIT,
      })
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load product types")
    } finally {
      setLoading(false)
    }
  }, [canManage, page, searchQuery])

  useEffect(() => {
    void loadTypes()
  }, [loadTypes])

  const handleSearchInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value)
  }, [])

  const handleOpenCreate = useCallback(() => {
    setEditingItem(null)
    setIsDialogOpen(true)
  }, [])

  const handleOpenEdit = useCallback((item: ProductTypeRecord) => {
    setEditingItem(item)
    setIsDialogOpen(true)
  }, [])

  const handleCloseDialog = useCallback(() => {
    setIsDialogOpen(false)
  }, [])

  const handleSaved = useCallback((saved: ProductTypeRecord, isEdit: boolean) => {
    if (isEdit) {
      setItems((prev) => prev.map((row) => (row.Id === saved.Id ? saved : row)))
    } else {
      setItems((prev) => [saved, ...prev.slice(0, PAGE_LIMIT - 1)])
      setTotal((prev) => prev + 1)
    }
  }, [])

  const handleToggleActive = useCallback(async (item: ProductTypeRecord) => {
    try {
      const updated = await window.api.productTypes.setActive(item.Id, !item.IsActive)
      setItems((prev) => prev.map((row) => (row.Id === updated.Id ? updated : row)))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update product type status")
    }
  }, [])

  const handlePrevPage = useCallback(() => {
    setPage((p) => Math.max(1, p - 1))
  }, [])

  const handleNextPage = useCallback(() => {
    setPage((p) => Math.min(totalPages, p + 1))
  }, [totalPages])

  return {
    canManage,
    items,
    total,
    page,
    totalPages,
    searchInput,
    loading,
    error,
    isDialogOpen,
    editingItem,
    handleSearchInputChange,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseDialog,
    handleSaved,
    handleToggleActive,
    handlePrevPage,
    handleNextPage,
  }
}
