"use client"
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import type {
  ProductRecord,
  ProductStorageBatchRecord,
  ProductStorageRecord,
  ProductTypeRecord,
} from "../../products/models/productTypes"

const PAGE_LIMIT = 25

export function useUnifiedProductStoragePage() {
  const { hasPermission } = useAuthorization()
  const canView = hasPermission("inventory.view")
  const canManage = hasPermission("inventory.manage")

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [branches, setBranches] = useState<any[]>([])
  const [locations, setLocations] = useState<any[]>([])
  const [selectedBranchId, setSelectedBranchId] = useState<number | "">("")
  const [selectedLocationId, setSelectedLocationId] = useState<number | "">("")
  const [selectedTypeId, setSelectedTypeId] = useState<number | "">("")
  const [searchInput, setSearchInput] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [items, setItems] = useState<ProductStorageRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Stock-In Modal State
  const [isStockInOpen, setIsStockInOpen] = useState(false)
  const [stockInProduct, setStockInProduct] = useState<ProductRecord | null>(null)
  const [stockInLocationId, setStockInLocationId] = useState<number>(0)
  const [stockInQty, setStockInQty] = useState("1")
  const [stockInBatchCode, setStockInBatchCode] = useState("")
  const [stockInDotOrSerial, setStockInDotOrSerial] = useState("")
  const [stockInExpiryDate, setStockInExpiryDate] = useState("")
  const [stockInUnitCost, setStockInUnitCost] = useState("")
  const [savingStockIn, setSavingStockIn] = useState(false)

  // Batch Viewer Modal State
  const [batchStorage, setBatchStorage] = useState<ProductStorageRecord | null>(null)
  const [batches, setBatches] = useState<ProductStorageBatchRecord[]>([])
  const [loadingBatches, setLoadingBatches] = useState(false)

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
      window.api.storageLocations.getStorageLocations().catch(() => []),
    ]).then(([typesRes, branchesRes, locsRes]) => {
      if (cancelled) return
      setProductTypes(typesRes.items || [])
      setBranches(branchesRes || [])
      setLocations(locsRes || [])
      if ((locsRes || []).length > 0) {
        setStockInLocationId(locsRes[0].Id)
      }
    })
    return () => {
      cancelled = true
    }
  }, [canView])

  const loadStorage = useCallback(async () => {
    if (!canView) return
    setLoading(true)
    setError(null)
    try {
      const res = await window.api.productStorage.getPaged({
        page,
        limit: PAGE_LIMIT,
        branchId: selectedBranchId === "" ? null : selectedBranchId,
        locationId: selectedLocationId === "" ? null : selectedLocationId,
        productTypeId: selectedTypeId === "" ? null : selectedTypeId,
        search: searchQuery,
      })
      setItems(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load unified storage")
    } finally {
      setLoading(false)
    }
  }, [canView, page, searchQuery, selectedBranchId, selectedLocationId, selectedTypeId])

  useEffect(() => {
    void loadStorage()
  }, [loadStorage])

  const handleBranchChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedBranchId(e.target.value === "" ? "" : Number(e.target.value))
    setPage(1)
  }, [])

  const handleLocationChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedLocationId(e.target.value === "" ? "" : Number(e.target.value))
    setPage(1)
  }, [])

  const handleTypeChange = useCallback((e: ChangeEvent<HTMLSelectElement>) => {
    setSelectedTypeId(e.target.value === "" ? "" : Number(e.target.value))
    setPage(1)
  }, [])

  const handleTypeTabChange = useCallback((key: string) => {
    setSelectedTypeId(key === "all" ? "" : Number(key))
    setPage(1)
  }, [])

  const handleSearchChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setSearchInput(e.target.value)
  }, [])

  const handleClearFilters = useCallback(() => {
    setSelectedBranchId("")
    setSelectedLocationId("")
    setSelectedTypeId("")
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
    selectedBranchId !== "" ||
    selectedLocationId !== "" ||
    selectedTypeId !== "" ||
    searchInput.trim() !== ""

  const stats = useMemo(() => {
    const onHand = items.reduce((sum, r) => sum + Number(r.Quantity || 0), 0)
    const reserved = items.reduce((sum, r) => sum + Number(r.ReservedQuantity || 0), 0)
    const available = items.reduce((sum, r) => sum + Number(r.AvailableQuantity || 0), 0)
    return { onHand, reserved, available }
  }, [items])

  const handleOpenStockIn = useCallback(() => {
    setStockInProduct(null)
    setStockInQty("1")
    setStockInBatchCode("")
    setStockInDotOrSerial("")
    setStockInExpiryDate("")
    setStockInUnitCost("")
    setIsStockInOpen(true)
  }, [])

  const handleCloseStockIn = useCallback(() => {
    setIsStockInOpen(false)
  }, [])

  const handleSubmitStockIn = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      if (!stockInProduct || !stockInLocationId) return
      setSavingStockIn(true)
      setError(null)
      try {
        await window.api.productStorage.stockIn({
          productId: stockInProduct.Id,
          locationId: stockInLocationId,
          quantity: Number(stockInQty || 0),
          batchCode: stockInBatchCode.trim() || null,
          dotOrSerial: stockInDotOrSerial.trim() || null,
          expiryDate: stockInExpiryDate || null,
          unitCost: stockInUnitCost ? Number(stockInUnitCost) : stockInProduct.CostPrice,
        })
        setIsStockInOpen(false)
        void loadStorage()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to add stock")
      } finally {
        setSavingStockIn(false)
      }
    },
    [
      loadStorage,
      stockInBatchCode,
      stockInDotOrSerial,
      stockInExpiryDate,
      stockInLocationId,
      stockInProduct,
      stockInQty,
      stockInUnitCost,
    ],
  )

  const handleOpenBatches = useCallback(async (row: ProductStorageRecord) => {
    setBatchStorage(row)
    setLoadingBatches(true)
    try {
      const res = await window.api.productStorage.listBatches(row.Id, { page: 1, limit: 50 })
      setBatches(res.items)
    } catch {
      setBatches([])
    } finally {
      setLoadingBatches(false)
    }
  }, [])

  const handleCloseBatches = useCallback(() => {
    setBatchStorage(null)
    setBatches([])
  }, [])

  const handlePrevPage = useCallback(() => setPage((p) => Math.max(1, p - 1)), [])
  const handleNextPage = useCallback(() => setPage((p) => Math.min(totalPages, p + 1)), [totalPages])

  return {
    canView,
    canManage,
    productTypes,
    branches,
    locations,
    selectedBranchId,
    selectedLocationId,
    selectedTypeId,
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
    isStockInOpen,
    stockInProduct,
    setStockInProduct,
    stockInLocationId,
    setStockInLocationId,
    stockInQty,
    setStockInQty,
    stockInBatchCode,
    setStockInBatchCode,
    stockInDotOrSerial,
    setStockInDotOrSerial,
    stockInExpiryDate,
    setStockInExpiryDate,
    stockInUnitCost,
    setStockInUnitCost,
    savingStockIn,
    batchStorage,
    batches,
    loadingBatches,
    handleBranchChange,
    handleLocationChange,
    handleTypeChange,
    handleTypeTabChange,
    handleSearchChange,
    handleClearFilters,
    handleOpenStockIn,
    handleCloseStockIn,
    handleSubmitStockIn,
    handleOpenBatches,
    handleCloseBatches,
    handlePrevPage,
    handleNextPage,
  }
}
