import { useCallback, useEffect, useRef, useState } from "react"
import { useDebouncedValue } from "../../../../shared/hooks/useDebouncedValue"
import type { ProductRecord } from "../../../products/models/productTypes"
import type { SupplierProductAssociation } from "../models/supplier"

type UseSupplierProductPickerParams = {
  isOpen: boolean
  productTypeId: number | null
  selectedProducts: SupplierProductAssociation[]
  onSave: (products: SupplierProductAssociation[]) => void
  onClose: () => void
}

export function useSupplierProductPicker({
  isOpen,
  productTypeId,
  selectedProducts,
  onSave,
  onClose,
}: UseSupplierProductPickerParams) {
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(10)
  const [items, setItems] = useState<ProductRecord[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draftMap, setDraftMap] = useState<Map<number, SupplierProductAssociation>>(new Map())
  const seqRef = useRef(0)

  useEffect(() => {
    if (!isOpen) return
    setSearchInput("")
    setPage(1)
    setDraftMap(new Map(selectedProducts.map((p) => [p.ProductId, { ...p }])))
  }, [isOpen, selectedProducts])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, productTypeId])

  useEffect(() => {
    if (!isOpen || !productTypeId) {
      setItems([])
      return
    }
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    window.api.products
      .getPaged({
        productTypeId,
        search: debouncedSearch || undefined,
        activeOnly: true,
        page,
        limit,
      })
      .then((res) => {
        if (seq !== seqRef.current) return
        setItems(res.items)
        setTotalCount(res.total)
        setTotalPages(res.totalPages)
      })
      .catch((err: unknown) => {
        if (seq !== seqRef.current) return
        setError(err instanceof Error ? err.message : "Failed to load products")
      })
      .finally(() => {
        if (seq === seqRef.current) setLoading(false)
      })
  }, [isOpen, productTypeId, debouncedSearch, page, limit])

  const toggleProduct = useCallback((product: ProductRecord) => {
    setDraftMap((prev) => {
      const next = new Map(prev)
      if (next.has(product.Id)) {
        next.delete(product.Id)
      } else {
        next.set(product.Id, {
          ProductId: product.Id,
          LastCostPrice: Number(product.CostPrice || 0),
          SupplierSku: null,
          IsPreferred: false,
          ProductCode: product.Code,
          ProductName: product.Name,
          ProductTypeId: product.ProductTypeId,
          ProductTypeCode: product.ProductTypeCode,
          ProductTypeName: product.ProductTypeName,
        })
      }
      return next
    })
  }, [])

  const updateCostPrice = useCallback((productId: number, raw: string) => {
    const parsed = raw === "" ? 0 : Math.max(0, Number(raw) || 0)
    setDraftMap((prev) => {
      const existing = prev.get(productId)
      if (!existing) return prev
      const next = new Map(prev)
      next.set(productId, { ...existing, LastCostPrice: parsed })
      return next
    })
  }, [])

  const togglePreferred = useCallback((productId: number) => {
    setDraftMap((prev) => {
      const existing = prev.get(productId)
      if (!existing) return prev
      const next = new Map(prev)
      next.set(productId, { ...existing, IsPreferred: !existing.IsPreferred })
      return next
    })
  }, [])

  const handleApply = useCallback(() => {
    onSave(Array.from(draftMap.values()))
    onClose()
  }, [draftMap, onSave, onClose])

  return {
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    items,
    totalCount,
    totalPages,
    loading,
    error,
    draftMap,
    toggleProduct,
    updateCostPrice,
    togglePreferred,
    handleApply,
  }
}
