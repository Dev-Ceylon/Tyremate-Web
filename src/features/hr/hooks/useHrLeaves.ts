import { useCallback, useEffect, useRef, useState } from "react"
import { hrClient } from "../services/hrClient"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { HrLeaveRequestRecord, HrLeaveStatus, HrLeaveTypeRecord } from "../models/hr"

export function useHrLeaves(enabled: boolean, employeeIdFilter?: number | null, onMutated?: () => void) {
  const { showToast } = useToast()
  const [leaveTypes, setLeaveTypes] = useState<HrLeaveTypeRecord[]>([])
  const [statusFilter, setStatusFilter] = useState<"ALL" | HrLeaveStatus>("ALL")
  const [searchInput, setSearchInput] = useState<string>("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [page, setPage] = useState<number>(1)
  const [limit, setLimit] = useState<number>(25)

  const [requests, setRequests] = useState<HrLeaveRequestRecord[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const seqRef = useRef(0)

  const [isRequestModalOpen, setRequestModalOpen] = useState<boolean>(false)
  const [reviewingRequest, setReviewingRequest] = useState<HrLeaveRequestRecord | null>(null)

  useEffect(() => {
    setPage(1)
  }, [statusFilter, debouncedSearch, employeeIdFilter])

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    hrClient
      .getLeaveTypes({ activeOnly: true })
      .then((types) => {
        if (!cancelled) setLeaveTypes(types)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)

    hrClient
      .getLeaveRequestsPaged({
        status: statusFilter,
        employeeId: employeeIdFilter ?? null,
        search: debouncedSearch,
        page,
        limit,
      })
      .then((res) => {
        if (seq !== seqRef.current) return
        setRequests(res.items)
        setTotalCount(res.totalCount)
        setTotalPages(res.totalPages)
      })
      .catch((err: unknown) => {
        if (seq !== seqRef.current) return
        setError(err instanceof Error ? err.message : "Failed to load leave requests")
      })
      .finally(() => {
        if (seq === seqRef.current) setLoading(false)
      })
  }, [enabled, statusFilter, employeeIdFilter, debouncedSearch, page, limit, refreshTick])

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1)
    onMutated?.()
  }, [onMutated])

  const handleCancelRequest = useCallback(
    async (id: number) => {
      try {
        await hrClient.cancelLeaveRequest(id)
        showToast({ variant: "success", title: "Leave cancelled", message: "Pending leave request cancelled." })
        triggerRefresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Cancel failed",
          message: err instanceof Error ? err.message : "Could not cancel request",
        })
      }
    },
    [showToast, triggerRefresh],
  )

  return {
    leaveTypes,
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    requests,
    totalCount,
    totalPages,
    loading,
    error,
    isRequestModalOpen,
    setRequestModalOpen,
    reviewingRequest,
    setReviewingRequest,
    triggerRefresh,
    handleCancelRequest,
  }
}
