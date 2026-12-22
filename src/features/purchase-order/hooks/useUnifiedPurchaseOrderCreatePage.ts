import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "@/lib/router"
import { poClient } from "../services/poClient"
import { supplierService } from "../../master-data/suppliers/services/supplierService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type { StorageLocationRecord } from "../../master-data/storage-locations/models/storageLocation"

export interface UnifiedPOLineDraft {
  key: string
  product: ProductRecord
  qty: number
  unitPrice: number
  discountPercent: number
  supplierId: number | null
  expectedDeliveryDate: string
  locationId: number | null
  notes: string
}

const todayIso = () => new Date().toISOString().slice(0, 10)

export function useUnifiedPurchaseOrderCreatePage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [selectedProductTypeId, setSelectedProductTypeId] = useState<number | null>(null)
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [locations, setLocations] = useState<StorageLocationRecord[]>([])
  const [date, setDate] = useState<string>(todayIso)
  const [soId, setSoId] = useState<string>("")
  const [isAdminApproved, setIsAdminApproved] = useState<boolean>(false)
  const [lines, setLines] = useState<UnifiedPOLineDraft[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lineSeqRef = useRef(0)

  useEffect(() => {
    let active = true
    Promise.all([
      window.api.productTypes.list({ activeOnly: true, page: 1, limit: 100 }),
      supplierService.getSuppliers(),
      window.api.storageLocations.getStorageLocations(),
    ])
      .then(([typesRes, supRes, locRes]) => {
        if (!active) return
        setProductTypes(typesRes?.items || [])
        setSuppliers(supRes || [])
        setLocations(locRes || [])
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load PO master data")
      })
    return () => {
      active = false
    }
  }, [])

  const handleProductTypeFilterChange = useCallback((value: string) => {
    setSelectedProductTypeId(value ? Number(value) : null)
  }, [])

  const handleTypeTabChange = useCallback((key: string) => {
    setSelectedProductTypeId(key === "all" ? null : Number(key))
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

  const totalUnits = useMemo(
    () => lines.reduce((sum, l) => sum + Number(l.qty || 0), 0),
    [lines],
  )

  const handleDateChange = useCallback((value: string) => {
    setDate(value)
  }, [])

  const handleSoIdChange = useCallback((value: string) => {
    setSoId(value)
  }, [])

  const handleAdminApprovedChange = useCallback((checked: boolean) => {
    setIsAdminApproved(checked)
  }, [])

  const handleAddProduct = useCallback(async (product: ProductRecord | null) => {
    if (!product) return
    setError(null)
    let defaultSupplierId: number | null = null
    let defaultCost = Number(product.CostPrice || 0)
    try {
      const supList = await window.api.productSuppliers.listByProduct(product.Id, { page: 1, limit: 10 })
      const preferred = supList.items.find((s) => s.IsPreferred) || supList.items[0]
      if (preferred) {
        defaultSupplierId = preferred.SupplierId
        if (Number(preferred.LastCostPrice || 0) > 0) {
          defaultCost = Number(preferred.LastCostPrice)
        }
      }
    } catch {
      // Fallback to manual supplier selection
    }

    setLines((prev) => {
      if (prev.some((l) => l.product.Id === product.Id)) {
        return prev.map((l) =>
          l.product.Id === product.Id ? { ...l, qty: l.qty + 1 } : l,
        )
      }
      return [
        ...prev,
        {
          key: `po-line-${product.Id}-${++lineSeqRef.current}`,
          product,
          qty: 1,
          unitPrice: defaultCost,
          discountPercent: 0,
          supplierId: defaultSupplierId,
          expectedDeliveryDate: "",
          locationId: null,
          notes: "",
        },
      ]
    })
  }, [])

  const handleUpdateLine = useCallback(
    (lineKey: string, patch: Partial<UnifiedPOLineDraft>) => {
      setLines((prev) =>
        prev.map((l) => (l.key === lineKey ? { ...l, ...patch } : l)),
      )
    },
    [],
  )

  const handleDuplicateLine = useCallback((lineKey: string) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.key === lineKey)
      if (idx === -1) return prev
      const source = prev[idx]
      const copy: UnifiedPOLineDraft = {
        ...source,
        key: `po-line-${source.product.Id}-${++lineSeqRef.current}`,
      }
      return [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)]
    })
  }, [])

  const handleRemoveLine = useCallback((lineKey: string) => {
    setLines((prev) => prev.filter((l) => l.key !== lineKey))
  }, [])

  const netTotal = useMemo(() => {
    return lines.reduce((sum, l) => {
      const lineTotal = l.qty * l.unitPrice * (1 - l.discountPercent / 100)
      return sum + Math.round(lineTotal * 100) / 100
    }, 0)
  }, [lines])

  const handleCancel = useCallback(() => {
    navigate("/purchase-orders")
  }, [navigate])

  const handleSubmit = useCallback(async () => {
    if (lines.length === 0) {
      setError("Add at least one product line.")
      return
    }
    const invalidLine = lines.find((l) => !Number.isInteger(l.qty) || l.qty <= 0)
    if (invalidLine) {
      const msg = `Quantity for "${invalidLine.product.Name}" must be at least 1.`
      setError(msg)
      showToast({ variant: "error", title: "Invalid quantity", message: msg })
      return
    }
    setIsSubmitting(true)
    setError(null)
    try {
      const created = await poClient.createUnifiedPO({
        Date: date,
        SoID: soId.trim() ? Number(soId.trim()) : null,
        IsAdminApproved: isAdminApproved,
        Items: lines.map((l) => ({
          ProductId: l.product.Id,
          Qty: l.qty,
          UnitPrice: l.unitPrice,
          DiscountPercent: l.discountPercent,
          LocationId: l.locationId,
          Notes: l.notes || null,
          Suppliers: l.supplierId
            ? [
                {
                  SupplierId: l.supplierId,
                  Qty: l.qty,
                  UnitCost: l.unitPrice,
                  ExpectedDeliveryDate: l.expectedDeliveryDate || null,
                },
              ]
            : [],
        })),
      })
      showToast({
        variant: "success",
        title: `PO #${created.ID} created`,
        message: "Purchase order saved.",
      })
      navigate(`/purchase-orders/${created.ID}`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create unified PO"
      setError(msg)
      showToast({ variant: "error", title: "Create PO failed", message: msg })
    } finally {
      setIsSubmitting(false)
    }
  }, [lines, date, soId, isAdminApproved, navigate, showToast])

  return {
    productTypes,
    selectedProductTypeId,
    typeTabs,
    suppliers,
    locations,
    date,
    soId,
    isAdminApproved,
    lines,
    totalUnits,
    netTotal,
    isSubmitting,
    error,
    handleProductTypeFilterChange,
    handleTypeTabChange,
    handleDateChange,
    handleSoIdChange,
    handleAdminApprovedChange,
    handleAddProduct,
    handleUpdateLine,
    handleDuplicateLine,
    handleRemoveLine,
    handleCancel,
    handleSubmit,
  }
}
