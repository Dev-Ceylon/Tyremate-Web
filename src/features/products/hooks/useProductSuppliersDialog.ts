"use client"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type { ProductRecord, ProductSupplierRecord } from "../models/productTypes"

interface UseProductSuppliersDialogOptions {
  isOpen: boolean
  product: ProductRecord | null
}

export function useProductSuppliersDialog({ isOpen, product }: UseProductSuppliersDialogOptions) {
  const [links, setLinks] = useState<ProductSupplierRecord[]>([])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [supplierId, setSupplierId] = useState<number>(0)
  const [supplierSku, setSupplierSku] = useState("")
  const [lastCostPrice, setLastCostPrice] = useState("0")
  const [isPreferred, setIsPreferred] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!isOpen || !product) return
    setLoading(true)
    setError(null)
    try {
      const [linksRes, suppliersRes] = await Promise.all([
        window.api.productSuppliers.listByProduct(product.Id, { page: 1, limit: 50 }),
        window.api.suppliers.getSuppliers(),
      ])
      setLinks(linksRes.items)
      setSuppliers(suppliersRes)
      if (suppliersRes.length > 0 && supplierId === 0) {
        setSupplierId(suppliersRes[0].SupplierID)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppliers")
    } finally {
      setLoading(false)
    }
  }, [isOpen, product, supplierId])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleSave = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      if (!product || !supplierId) return
      setSaving(true)
      setError(null)
      try {
        await window.api.productSuppliers.upsert({
          productId: product.Id,
          supplierId,
          supplierSku: supplierSku.trim() || null,
          lastCostPrice: Number(lastCostPrice || 0),
          isPreferred,
        })
        setSupplierSku("")
        setLastCostPrice("0")
        setIsPreferred(false)
        const refreshed = await window.api.productSuppliers.listByProduct(product.Id, { page: 1, limit: 50 })
        setLinks(refreshed.items)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save supplier mapping")
      } finally {
        setSaving(false)
      }
    },
    [isPreferred, lastCostPrice, product, supplierId, supplierSku],
  )

  const handleRemove = useCallback(
    async (linkId: number) => {
      if (!product) return
      try {
        await window.api.productSuppliers.remove(linkId)
        setLinks((prev) => prev.filter((item) => item.Id !== linkId))
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to remove supplier mapping")
      }
    },
    [product],
  )

  return {
    links,
    suppliers,
    supplierId,
    setSupplierId,
    supplierSku,
    setSupplierSku,
    lastCostPrice,
    setLastCostPrice,
    isPreferred,
    setIsPreferred,
    loading,
    saving,
    error,
    handleSave,
    handleRemove,
  }
}
