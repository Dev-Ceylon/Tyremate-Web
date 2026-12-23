import { useCallback, useEffect, useMemo, useState } from "react"
import type {
  ProductRecord,
  ProductStorageBatchRecord,
  ProductStorageRecord,
} from "../../products/models/productTypes"

export interface UnifiedSoLineAllocation {
  ProductStorageId: number
  LocationId: number
  LocationName: string
  BatchId: number | null
  BatchLabel: string | null
  AllocatedQty: number
}

export interface StorageLocationWithBatches {
  storage: ProductStorageRecord
  batches: ProductStorageBatchRecord[]
}

type UseUnifiedQuantitySelectModalArgs = {
  isOpen: boolean
  product: ProductRecord | null
  initialQty: number
  initialAllocations: UnifiedSoLineAllocation[]
  onConfirm: (nextQty: number, allocations: UnifiedSoLineAllocation[]) => void
}

export function useUnifiedQuantitySelectModal({
  isOpen,
  product,
  initialQty,
  initialAllocations,
  onConfirm,
}: UseUnifiedQuantitySelectModalArgs) {
  const [locations, setLocations] = useState<StorageLocationWithBatches[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [requestedQtyText, setRequestedQtyText] = useState(String(Math.max(1, initialQty || 1)))
  // Keyed by `storage-${storageId}` (when no batches) or `batch-${storageId}-${batchId}`
  const [qtyByKey, setQtyByKey] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!isOpen || !product) return
    let cancelled = false
    setLoading(true)
    setError(null)
    setRequestedQtyText(String(Math.max(1, initialQty || 1)))

    const seedMap: Record<string, number> = {}
    for (const alloc of initialAllocations || []) {
      const key = alloc.BatchId
        ? `batch-${alloc.ProductStorageId}-${alloc.BatchId}`
        : `storage-${alloc.ProductStorageId}`
      seedMap[key] = (seedMap[key] || 0) + Number(alloc.AllocatedQty || 0)
    }
    setQtyByKey(seedMap)

    window.api.productStorage
      .getByProductIds([product.Id])
      .then(async (summaries) => {
        if (cancelled) return
        const summary = (summaries || []).find((s) => Number(s.ProductId) === Number(product.Id))
        const rawLocations = summary?.Locations || []

        const enriched = await Promise.all(
          rawLocations.map(async (storage) => {
            try {
              const res = await window.api.productStorage.listBatches(storage.Id, {
                includeEmpty: false,
                page: 1,
                limit: 100,
              })
              const batches = Array.isArray(res) ? res : res?.items || []
              return { storage, batches }
            } catch {
              return { storage, batches: [] as ProductStorageBatchRecord[] }
            }
          }),
        )

        if (!cancelled) {
          setLocations(enriched)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load product stock and batches.")
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, product, initialQty, initialAllocations])

  const requestedQty = useMemo(() => {
    const parsed = Math.floor(Number(requestedQtyText))
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
  }, [requestedQtyText])

  const totalSelectedFromStock = useMemo(
    () => Object.values(qtyByKey).reduce((sum, n) => sum + (Number.isFinite(n) && n > 0 ? n : 0), 0),
    [qtyByKey],
  )

  const totalAvailable = useMemo(
    () => locations.reduce((sum, loc) => sum + Math.max(0, Number(loc.storage.AvailableQuantity || 0)), 0),
    [locations],
  )

  const needToOrderQty = Math.max(0, requestedQty - totalSelectedFromStock)

  const handleRequestedQtyChange = useCallback((value: string) => {
    setRequestedQtyText(value)
  }, [])

  const handleRequestedQtyBlur = useCallback(() => {
    const parsed = Math.floor(Number(requestedQtyText))
    const normalized = Math.max(1, Number.isFinite(parsed) ? parsed : 1, totalSelectedFromStock)
    setRequestedQtyText(String(normalized))
  }, [requestedQtyText, totalSelectedFromStock])

  const handleSetEntryQty = useCallback((key: string, rawValue: string, maxAllowed: number) => {
    const parsed = Math.floor(Number(rawValue.replace(/[^0-9]/g, "")))
    const nextVal = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, Math.max(0, maxAllowed)) : 0
    setQtyByKey((prev) => {
      const next = { ...prev, [key]: nextVal }
      const newTotal = Object.values(next).reduce((s, v) => s + (v > 0 ? v : 0), 0)
      setRequestedQtyText((curr) => {
        const currNum = Math.floor(Number(curr)) || 1
        return newTotal > currNum ? String(newTotal) : curr
      })
      return next
    })
  }, [])

  const handleAutoAllocateFifo = useCallback(() => {
    let remaining = requestedQty
    const nextMap: Record<string, number> = {}

    for (const loc of locations) {
      if (remaining <= 0) break
      const locAvail = Math.max(0, Number(loc.storage.AvailableQuantity || 0))
      if (locAvail <= 0) continue

      if (loc.batches.length > 0) {
        let locRemaining = Math.min(remaining, locAvail)
        for (const batch of loc.batches) {
          if (locRemaining <= 0) break
          const bQty = Math.max(0, Number(batch.Quantity || 0))
          if (bQty <= 0) continue
          const take = Math.min(locRemaining, bQty)
          nextMap[`batch-${loc.storage.Id}-${batch.Id}`] = take
          locRemaining -= take
          remaining -= take
        }
      } else {
        const take = Math.min(remaining, locAvail)
        nextMap[`storage-${loc.storage.Id}`] = take
        remaining -= take
      }
    }

    setQtyByKey(nextMap)
  }, [locations, requestedQty])

  const handleClearSelection = useCallback(() => {
    setQtyByKey({})
  }, [])

  const handleConfirmClick = useCallback(() => {
    const built: UnifiedSoLineAllocation[] = []

    for (const loc of locations) {
      if (loc.batches.length > 0) {
        for (const batch of loc.batches) {
          const qty = qtyByKey[`batch-${loc.storage.Id}-${batch.Id}`] || 0
          if (qty > 0) {
            built.push({
              ProductStorageId: loc.storage.Id,
              LocationId: loc.storage.LocationId,
              LocationName: loc.storage.LocationName || loc.storage.LocationCode || `Location #${loc.storage.LocationId}`,
              BatchId: batch.Id,
              BatchLabel: batch.DotOrSerial || batch.BatchCode || `Batch #${batch.Id}`,
              AllocatedQty: qty,
            })
          }
        }
      } else {
        const qty = qtyByKey[`storage-${loc.storage.Id}`] || 0
        if (qty > 0) {
          built.push({
            ProductStorageId: loc.storage.Id,
            LocationId: loc.storage.LocationId,
            LocationName: loc.storage.LocationName || loc.storage.LocationCode || `Location #${loc.storage.LocationId}`,
            BatchId: null,
            BatchLabel: null,
            AllocatedQty: qty,
          })
        }
      }
    }

    const finalQty = Math.max(requestedQty, totalSelectedFromStock)
    onConfirm(finalQty, built)
  }, [locations, qtyByKey, requestedQty, totalSelectedFromStock, onConfirm])

  return {
    locations,
    loading,
    error,
    requestedQtyText,
    requestedQty,
    qtyByKey,
    totalAvailable,
    totalSelectedFromStock,
    needToOrderQty,
    handleRequestedQtyChange,
    handleRequestedQtyBlur,
    handleSetEntryQty,
    handleAutoAllocateFifo,
    handleClearSelection,
    handleConfirmClick,
  }
}
