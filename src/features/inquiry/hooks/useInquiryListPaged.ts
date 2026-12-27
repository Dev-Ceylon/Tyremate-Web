import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type {
  InquiryCategory,
  InquiryCategoryCounts,
  InquiryPagedResult,
  InquiryRecord,
} from "../models/inquiry"
import { inquiryService } from "../services/inquiryService"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"

export type InquiryConversionFilter = "all" | "converted" | "unconverted"
export type InquiryStatusFilter = "all" | "pending" | "completed"
export type InquiryDeliveryFilter = "all" | "ready" | "not_ready" | "delivered"
type ListCategory = "all" | InquiryCategory

type ListParams = {
  category: ListCategory
  conversion: InquiryConversionFilter
  status: InquiryStatusFilter
  delivery: InquiryDeliveryFilter
  date: string
  search: string
  page: number
  limit: number
}

type FetchInquiriesOptions = { silent?: boolean; params?: Partial<ListParams> }

const DEFAULT_PARAMS: ListParams = {
  category: "all",
  conversion: "all",
  status: "all",
  delivery: "all",
  date: "",
  search: "",
  page: 1,
  limit: 25,
}

export function useInquiryListPaged() {
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)

  const [categoryFilter, setCategoryState] = useState<ListCategory>("all")
  const [conversionFilter, setConversionState] = useState<InquiryConversionFilter>("all")
  const [statusFilter, setStatusState] = useState<InquiryStatusFilter>("all")
  const [deliveryFilter, setDeliveryState] = useState<InquiryDeliveryFilter>("all")
  const [dateFilter, setDateState] = useState("")
  const [searchQuery, setSearchInput] = useState("")

  const [page, setPageState] = useState(1)
  const [limit, setLimitState] = useState(25)
  const [totalCount, setTotalCount] = useState(0)
  const [categoryCounts, setCategoryCounts] = useState<InquiryCategoryCounts>({
    all: 0,
    tyre: 0,
    battery: 0,
  })

  const paramsRef = useRef<ListParams>(DEFAULT_PARAMS)
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fetchSeqRef = useRef(0)

  const fetchInquiries = useCallback(async (options?: FetchInquiriesOptions) => {
    const seq = ++fetchSeqRef.current
    const silent = Boolean(options?.silent)
    const merged = { ...paramsRef.current, ...(options?.params ?? {}) }
    const next: ListParams = {
      ...merged,
      page: Math.max(1, merged.page || 1),
      limit: Math.max(1, merged.limit || 25),
    }
    paramsRef.current = next

    if (!silent) {
      setLoading(true)
    }
    try {
      const data: InquiryPagedResult = await inquiryService.getInquiriesPaged({
        category: next.category,
        conversion: next.conversion,
        status: next.status,
        delivery: next.delivery,
        date: next.date,
        search: next.search,
        page: next.page,
        limit: next.limit,
        sortBy: "InquiryID",
        sortOrder: "DESC",
      })
      if (seq !== fetchSeqRef.current) return
      setInquiries(data.items ?? [])
      setTotalCount(data.totalCount ?? 0)
      setCategoryCounts(data.categoryCounts ?? { all: 0, tyre: 0, battery: 0 })
      setError(null)
    } catch (err) {
      if (seq === fetchSeqRef.current && !silent) {
        setError(err instanceof Error ? err.message : "Failed to fetch inquiries")
      }
    } finally {
      if (seq === fetchSeqRef.current && !silent) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    void fetchInquiries()
    return () => {
      if (searchDebounceRef.current !== null) {
        clearTimeout(searchDebounceRef.current)
      }
    }
  }, [fetchInquiries])

  useRealtimeRefresh(
    ["inquiry", "so"],
    useCallback(() => fetchInquiries({ silent: true }), [fetchInquiries]),
  )

  const applyParams = useCallback(
    (partial: Partial<ListParams>) => {
      const merged = { ...paramsRef.current, ...partial }
      const next: ListParams = {
        ...merged,
        page: Math.max(1, merged.page || 1),
        limit: Math.max(1, merged.limit || 25),
      }
      paramsRef.current = next
      setCategoryState(next.category)
      setConversionState(next.conversion)
      setStatusState(next.status)
      setDeliveryState(next.delivery)
      setDateState(next.date)
      setPageState(next.page)
      setLimitState(next.limit)
      void fetchInquiries({ params: next })
    },
    [fetchInquiries],
  )

  const setCategoryFilter = useCallback(
    (next: ListCategory) => applyParams({ category: next, page: 1 }),
    [applyParams],
  )
  const setConversionFilter = useCallback(
    (next: InquiryConversionFilter) => applyParams({ conversion: next, page: 1 }),
    [applyParams],
  )
  const setStatusFilter = useCallback(
    (next: InquiryStatusFilter) => applyParams({ status: next, page: 1 }),
    [applyParams],
  )
  const setDeliveryFilter = useCallback(
    (next: InquiryDeliveryFilter) => applyParams({ delivery: next, page: 1 }),
    [applyParams],
  )
  const setDateFilter = useCallback(
    (next: string) => applyParams({ date: next, page: 1 }),
    [applyParams],
  )

  const setSearchQuery = useCallback(
    (next: string) => {
      setSearchInput(next)
      if (searchDebounceRef.current !== null) {
        clearTimeout(searchDebounceRef.current)
      }
      searchDebounceRef.current = setTimeout(() => {
        searchDebounceRef.current = null
        applyParams({ search: next, page: 1 })
      }, 250)
    },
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

  const handleResetFilters = useCallback(() => {
    if (searchDebounceRef.current !== null) {
      clearTimeout(searchDebounceRef.current)
      searchDebounceRef.current = null
    }
    setSearchInput("")
    applyParams({
      category: "all",
      conversion: "all",
      status: "all",
      delivery: "all",
      date: "",
      search: "",
      page: 1,
    })
  }, [applyParams])

  const isFiltering =
    categoryFilter !== "all" ||
    conversionFilter !== "all" ||
    statusFilter !== "all" ||
    deliveryFilter !== "all" ||
    Boolean(dateFilter) ||
    Boolean(searchQuery.trim())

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
    async (inquiryId: number) => {
      if (!window.confirm("Are you sure you want to delete this inquiry?")) return

      setDeletingId(inquiryId)
      try {
        await inquiryService.deleteInquiry(inquiryId)
        const isLastVisibleRow = inquiries.length === 1 && paramsRef.current.page > 1
        const nextPage = isLastVisibleRow ? paramsRef.current.page - 1 : paramsRef.current.page
        setInquiries((prev) => prev.filter((inq) => inq.InquiryID !== inquiryId))
        if (nextPage !== paramsRef.current.page) {
          applyParams({ page: nextPage })
        } else {
          await fetchInquiries({ silent: true })
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Failed to delete inquiry")
      } finally {
        setDeletingId(null)
      }
    },
    [applyParams, fetchInquiries, inquiries.length],
  )

  return {
    inquiries,
    loading,
    error,
    deletingId,
    categoryFilter,
    setCategoryFilter,
    conversionFilter,
    setConversionFilter,
    statusFilter,
    setStatusFilter,
    deliveryFilter,
    setDeliveryFilter,
    dateFilter,
    setDateFilter,
    searchQuery,
    setSearchQuery,
    isFiltering,
    handleResetFilters,
    pagination,
    setPage,
    setLimit,
    totalCount,
    categoryCounts,
    refresh: fetchInquiries,
    handleDelete,
  }
}
