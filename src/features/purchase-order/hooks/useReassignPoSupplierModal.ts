import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import type { PoItemRecord, PoItemSupplierRecord } from "../models/purchaseOrder"

export type ReassignSupplierOption = {
  supplierId: number
  supplierName: string
  supplierCode?: string
  lastCostPrice?: number
  isLinked: boolean
  isSameRejectedSupplier: boolean
}

type UseReassignPoSupplierModalArgs = {
  isOpen: boolean
  item: PoItemRecord | null
  rejectedSupplier: PoItemSupplierRecord | null
  onSubmit: (payload: {
    SupplierId: number
    Qty: number
    UnitCost: number
    ExpectedDeliveryDate: string | null
  }) => Promise<void>
}

export function useReassignPoSupplierModal({
  isOpen,
  item,
  rejectedSupplier,
  onSubmit,
}: UseReassignPoSupplierModalArgs) {
  const [options, setOptions] = useState<ReassignSupplierOption[]>([])
  const [loadingSuppliers, setLoadingSuppliers] = useState(false)
  const [supplierId, setSupplierId] = useState<number>(0)
  const [qtyText, setQtyText] = useState<string>("1")
  const [unitCostText, setUnitCostText] = useState<string>("0")
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const maxAssignableQty = useMemo(() => {
    if (!item) return 1
    const activeQty = (item.Suppliers || [])
      .filter((s) => s.IsApproved === null || s.IsApproved === undefined || Number(s.IsApproved) === 1)
      .reduce((sum, s) => sum + Number(s.Qty || 0), 0)
    return Math.max(1, Number(item.Qty || 0) - activeQty)
  }, [item])

  useEffect(() => {
    if (!isOpen || !item || !rejectedSupplier) return

    let cancelled = false
    setSupplierId(rejectedSupplier.SupplierId)
    setQtyText(String(Math.min(rejectedSupplier.Qty || 1, maxAssignableQty)))
    setUnitCostText(String(rejectedSupplier.UnitCost ?? item.UnitPrice ?? 0))
    setExpectedDeliveryDate(rejectedSupplier.ExpectedDeliveryDate || "")
    setError(null)
    setLoadingSuppliers(true)

    Promise.all([
      window.api.productSuppliers.listByProduct(item.ProductId, { page: 1, limit: 100 }),
      window.api.suppliers.getSuppliers(),
    ])
      .then(([linkedResult, allSuppliers]) => {
        if (cancelled) return
        const linkedMap = new Map<number, { lastCostPrice?: number }>()
        ;(linkedResult?.items || []).forEach((l) => {
          const id = Number(l.SupplierId)
          if (id > 0) {
            linkedMap.set(id, {
              lastCostPrice: l.LastCostPrice !== undefined && l.LastCostPrice !== null
                ? Number(l.LastCostPrice)
                : undefined,
            })
          }
        })

        const built: ReassignSupplierOption[] = (allSuppliers || [])
          .map((s) => {
            const id = Number(s.SupplierID)
            const linked = linkedMap.get(id)
            return {
              supplierId: id,
              supplierName: s.Name,
              supplierCode: s.SupplierCode,
              lastCostPrice: linked?.lastCostPrice,
              isLinked: Boolean(linked),
              isSameRejectedSupplier: id === rejectedSupplier.SupplierId,
            }
          })
          .sort((a: ReassignSupplierOption, b: ReassignSupplierOption) => {
            if (a.isLinked !== b.isLinked) return a.isLinked ? -1 : 1
            return a.supplierName.localeCompare(b.supplierName)
          })

        setOptions(built)
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || "Failed to load suppliers")
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSuppliers(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, item, rejectedSupplier, maxAssignableQty])

  const handleSupplierChange = useCallback(
    (nextSupplierId: number) => {
      setSupplierId(nextSupplierId)
      const matched = options.find((opt) => opt.supplierId === nextSupplierId)
      if (matched && matched.lastCostPrice !== undefined) {
        setUnitCostText(String(matched.lastCostPrice))
      }
    },
    [options],
  )

  const handleQtyChange = useCallback((value: string) => {
    setQtyText(value)
  }, [])

  const handleQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(qtyText))
    if (!Number.isFinite(parsed) || parsed < 1) {
      setQtyText("1")
      return
    }
    setQtyText(String(Math.min(parsed, maxAssignableQty)))
  }, [qtyText, maxAssignableQty])

  const handleUnitCostChange = useCallback((value: string) => {
    setUnitCostText(value)
  }, [])

  const handleUnitCostBlur = useCallback(() => {
    const parsed = Number(unitCostText)
    if (!Number.isFinite(parsed) || parsed < 0 || unitCostText.trim() === "") {
      setUnitCostText("0")
    }
  }, [unitCostText])

  const handleEtaChange = useCallback((value: string) => {
    setExpectedDeliveryDate(value)
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      if (!supplierId) {
        setError("Please select a supplier.")
        return
      }
      const parsedQty = Math.floor(Number(qtyText))
      if (!Number.isInteger(parsedQty) || parsedQty <= 0 || parsedQty > maxAssignableQty) {
        setError(`Quantity must be between 1 and ${maxAssignableQty}.`)
        return
      }
      const parsedCost = Number(unitCostText)
      if (!Number.isFinite(parsedCost) || parsedCost < 0) {
        setError("Unit cost must be 0 or greater.")
        return
      }

      setSubmitting(true)
      setError(null)
      try {
        await onSubmit({
          SupplierId: supplierId,
          Qty: parsedQty,
          UnitCost: parsedCost,
          ExpectedDeliveryDate: expectedDeliveryDate.trim() || null,
        })
      } catch (err: any) {
        setError(err?.message || "Failed to reassign supplier.")
      } finally {
        setSubmitting(false)
      }
    },
    [supplierId, qtyText, unitCostText, expectedDeliveryDate, maxAssignableQty, onSubmit],
  )

  return {
    options,
    loadingSuppliers,
    supplierId,
    qtyText,
    unitCostText,
    expectedDeliveryDate,
    maxAssignableQty,
    submitting,
    error,
    handleSupplierChange,
    handleQtyChange,
    handleQtyBlur,
    handleUnitCostChange,
    handleUnitCostBlur,
    handleEtaChange,
    handleSubmit,
  }
}
