import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { SoCategoryCounts, SoDetailedRecord, SoPagedResult } from "../models/salesOrder"
import { salesOrderService } from "../services/salesOrderService"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"
import type { SOCategory } from "../../../shared/constants/soCategoryConstants"

type ListCategory = "all" | SOCategory
type ListParams = { category: ListCategory; page: number; limit: number }
type FetchSOsOptions = { silent?: boolean; params?: Partial<ListParams> }

export function useSalesOrderList() {
  const [salesOrders, setSalesOrders] = useState<SoDetailedRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [category, setCategoryState] = useState<ListCategory>("all")
  const [page, setPageState] = useState(1)
  const [limit, setLimitState] = useState(25)
  const [totalCount, setTotalCount] = useState(0)
  const [categoryCounts, setCategoryCounts] = useState<SoCategoryCounts>({
    all: 0,
    tyre: 0,
    battery: 0,
  })

  const paramsRef = useRef<ListParams>({ category: "all", page: 1, limit: 25 })
  const fetchSeqRef = useRef(0)

  const fetchSOs = useCallback(async (options?: FetchSOsOptions) => {
    const seq = ++fetchSeqRef.current
    const silent = Boolean(options?.silent)
    const merged = { ...paramsRef.current, ...(options?.params ?? {}) }
    const next: ListParams = {
      category: merged.category,
      page: Math.max(1, merged.page || 1),
      limit: Math.max(1, merged.limit || 25),
    }
    paramsRef.current = next

    if (!silent) {
      setLoading(true)
    }
    try {
      const data: SoPagedResult = await salesOrderService.getSOsPaged({
        category: next.category,
        page: next.page,
        limit: next.limit,
        sortBy: "SoID",
        sortOrder: "DESC",
      })
      if (seq !== fetchSeqRef.current) return
      setSalesOrders(data.items ?? [])
      setTotalCount(data.totalCount ?? 0)
      setCategoryCounts(data.categoryCounts ?? { all: 0, tyre: 0, battery: 0 })
      setError(null)
    } catch (err) {
      if (seq === fetchSeqRef.current && !silent) {
        setError(err instanceof Error ? err.message : "Failed to fetch sales orders")
      }
    } finally {
      if (seq === fetchSeqRef.current && !silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void fetchSOs()
  }, [fetchSOs])

  useRealtimeRefresh(
    ["so", "inquiry"],
    useCallback(() => fetchSOs({ silent: true }), [fetchSOs]),
  )

  const applyParams = useCallback(
    (partial: Partial<ListParams>) => {
      const merged = { ...paramsRef.current, ...partial }
      const next: ListParams = {
        category: merged.category,
        page: Math.max(1, merged.page || 1),
        limit: Math.max(1, merged.limit || 25),
      }
      paramsRef.current = next
      setCategoryState(next.category)
      setPageState(next.page)
      setLimitState(next.limit)
      void fetchSOs({ params: next })
    },
    [fetchSOs],
  )

  const setCategory = useCallback(
    (next: ListCategory) => applyParams({ category: next, page: 1 }),
    [applyParams],
  )

  const setLimit = useCallback(
    (next: number) => applyParams({ limit: next, page: 1 }),
    [applyParams],
  )

  const setPage = useCallback(
    (next: number) => {
      const maxPage = Math.max(1, Math.ceil(totalCount / limit))
      applyParams({ page: Math.min(Math.max(1, next), maxPage) })
    },
    [applyParams, totalCount, limit],
  )

  const pagination = useMemo(
    () => ({
      page,
      limit,
      offset: (page - 1) * limit,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    }),
    [page, limit, totalCount],
  )

  const handleDelete = useCallback(
    async (soId: number) => {
      if (!window.confirm("Are you sure you want to delete this sales order?")) return

      setDeletingId(soId)
      try {
        await salesOrderService.deleteSalesOrder(soId)
        const isLastVisibleRow = salesOrders.length === 1 && paramsRef.current.page > 1
        const nextPage = isLastVisibleRow ? paramsRef.current.page - 1 : paramsRef.current.page
        setSalesOrders((prev) => prev.filter((so) => so.SoID !== soId))
        if (nextPage !== paramsRef.current.page) {
          applyParams({ page: nextPage })
        } else {
          await fetchSOs({ silent: true })
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Failed to delete sales order")
      } finally {
        setDeletingId(null)
      }
    },
    [applyParams, fetchSOs, salesOrders.length],
  )

  return {
    salesOrders,
    loading,
    error,
    deletingId,
    category,
    setCategory,
    page,
    limit,
    setPage,
    setLimit,
    pagination,
    totalCount,
    categoryCounts,
    refresh: fetchSOs,
    handleDelete,
  }
}
