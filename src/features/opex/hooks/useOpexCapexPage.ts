import { useCallback, useEffect, useState } from "react"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  ExpenseCategoryRecord,
  ExpenseRecord,
  ExpenseStatus,
  ExpenseSummary,
  ExpenseType,
} from "../models/expense"
import { expenseClient } from "../services/expenseClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider"

const EMPTY_SUMMARY: ExpenseSummary = {
  totalOpex: 0,
  totalCapex: 0,
  pendingAmount: 0,
  pendingCount: 0,
  approvedUnpaidAmount: 0,
  approvedUnpaidCount: 0,
  paidTotal: 0,
  opexCount: 0,
  capexCount: 0,
  totalCount: 0,
  activeCapexNetBookValue: 0,
  monthlyDepreciationTotal: 0,
}

export function useOpexCapexPage(canView: boolean) {
  const { showToast } = useToast()
  const confirm = useConfirm()

  const [expenseType, setExpenseType] = useState<"ALL" | ExpenseType>("ALL")
  const [statusFilter, setStatusFilter] = useState<"ALL" | ExpenseStatus>("ALL")
  const [categoryId, setCategoryId] = useState<string>("")
  const [branchId, setBranchId] = useState<string>("")
  const [fromDate, setFromDate] = useState<string>("")
  const [toDate, setToDate] = useState<string>("")
  const [searchInput, setSearchInput] = useState<string>("")
  const [debouncedSearch, setDebouncedSearch] = useState<string>("")
  const [page, setPage] = useState<number>(1)
  const [limit, setLimit] = useState<number>(20)

  const [items, setItems] = useState<ExpenseRecord[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [summary, setSummary] = useState<ExpenseSummary>(EMPTY_SUMMARY)
  const [categories, setCategories] = useState<ExpenseCategoryRecord[]>([])
  const [branches, setBranches] = useState<BranchRecord[]>([])
  const [bankDetails, setBankDetails] = useState<Array<{ ID: string | number; BankName: string; AccountNumber: string }>>([])

  const [loading, setLoading] = useState<boolean>(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState<number>(0)

  const [isFormOpen, setFormOpen] = useState<boolean>(false)
  const [editingEntry, setEditingEntry] = useState<ExpenseRecord | null>(null)
  const [viewingEntry, setViewingEntry] = useState<ExpenseRecord | null>(null)
  const [isCategoriesOpen, setCategoriesOpen] = useState<boolean>(false)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const loadLookups = useCallback(async () => {
    if (!canView) return
    const [cats, brs, banks] = await Promise.all([
      expenseClient.listCategories({ activeOnly: false }).catch(() => []),
      window.api.branches.getBranches().catch(() => []),
      window.api.bankDetails.getBankDetails().catch(() => []),
    ])
    setCategories(cats)
    setBranches(brs)
    setBankDetails(banks)
  }, [canView])

  useEffect(() => {
    void loadLookups()
  }, [loadLookups])

  useEffect(() => {
    if (!canView) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)

    const filters = {
      expenseType,
      status: statusFilter,
      categoryId: categoryId ? Number(categoryId) : null,
      branchId: branchId ? Number(branchId) : null,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      search: debouncedSearch || undefined,
      page,
      limit,
    }

    Promise.all([
      expenseClient.getPaged(filters),
    ])
      .then(([paged]) => {
        if (cancelled) return
        setItems(paged.items)
        setTotalCount(paged.totalCount)
        setTotalPages(paged.totalPages)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Failed to load expenses")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [canView, expenseType, statusFilter, categoryId, branchId, fromDate, toDate, debouncedSearch, page, limit, refreshTick])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    expenseClient
      .getSummary({
        branchId: branchId ? Number(branchId) : null,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      })
      .then((sum) => {
        if (!cancelled) setSummary(sum)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [canView, branchId, fromDate, toDate, refreshTick])

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1)
  }, [])

  const handleTabChange = useCallback((key: string) => {
    setExpenseType(key as "ALL" | ExpenseType)
    setCategoryId("")
    setPage(1)
  }, [])

  const handleResetFilters = useCallback(() => {
    setStatusFilter("ALL")
    setCategoryId("")
    setBranchId("")
    setFromDate("")
    setToDate("")
    setSearchInput("")
    setDebouncedSearch("")
    setPage(1)
  }, [])

  const handleOpenCreate = useCallback(() => {
    setEditingEntry(null)
    setFormOpen(true)
  }, [])

  const handleOpenEdit = useCallback((entry: ExpenseRecord) => {
    setEditingEntry(entry)
    setFormOpen(true)
  }, [])

  const handleCloseForm = useCallback(() => {
    setFormOpen(false)
    setEditingEntry(null)
  }, [])

  const handleSaved = useCallback(() => {
    setFormOpen(false)
    setEditingEntry(null)
    triggerRefresh()
  }, [triggerRefresh])

  const handleOpenView = useCallback((entry: ExpenseRecord) => {
    setViewingEntry(entry)
  }, [])

  const handleCloseView = useCallback(() => {
    setViewingEntry(null)
  }, [])

  const handleOpenCategories = useCallback(() => {
    setCategoriesOpen(true)
  }, [])

  const handleCloseCategories = useCallback(() => {
    setCategoriesOpen(false)
    void loadLookups()
  }, [loadLookups])

  const handleApprove = useCallback(
    async (entry: ExpenseRecord) => {
      setBusyId(entry.Id)
      try {
        const updated = await expenseClient.approve(entry.Id)
        showToast({ title: `${entry.ExpenseNo} approved`, variant: "success" })
        if (viewingEntry?.Id === entry.Id) setViewingEntry(updated)
        triggerRefresh()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to approve expense", variant: "error" })
      } finally {
        setBusyId(null)
      }
    },
    [showToast, triggerRefresh, viewingEntry],
  )

  const handleReject = useCallback(
    async (entry: ExpenseRecord) => {
      const ok = await confirm({
        title: `Reject ${entry.ExpenseNo}?`,
        message: `Mark "${entry.Title}" as rejected?`,
        confirmLabel: "Reject",
      })
      if (!ok) return
      setBusyId(entry.Id)
      try {
        const updated = await expenseClient.reject(entry.Id)
        showToast({ title: `${entry.ExpenseNo} rejected`, variant: "info" })
        if (viewingEntry?.Id === entry.Id) setViewingEntry(updated)
        triggerRefresh()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to reject expense", variant: "error" })
      } finally {
        setBusyId(null)
      }
    },
    [confirm, showToast, triggerRefresh, viewingEntry],
  )

  const handleMarkPaid = useCallback(
    async (entry: ExpenseRecord) => {
      setBusyId(entry.Id)
      try {
        const updated = await expenseClient.markPaid(entry.Id, {
          paidDate: new Date().toISOString().slice(0, 10),
        })
        showToast({ title: `${entry.ExpenseNo} marked as paid`, variant: "success" })
        if (viewingEntry?.Id === entry.Id) setViewingEntry(updated)
        triggerRefresh()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to mark expense paid", variant: "error" })
      } finally {
        setBusyId(null)
      }
    },
    [showToast, triggerRefresh, viewingEntry],
  )

  const handleVoid = useCallback(
    async (entry: ExpenseRecord) => {
      const ok = await confirm({
        title: `Void ${entry.ExpenseNo}?`,
        message: `Voiding "${entry.Title}" excludes it from active totals while keeping the audit record.`,
        confirmLabel: "Void Entry",
      })
      if (!ok) return
      setBusyId(entry.Id)
      try {
        const updated = await expenseClient.voidExpense(entry.Id)
        showToast({ title: `${entry.ExpenseNo} voided`, variant: "info" })
        if (viewingEntry?.Id === entry.Id) setViewingEntry(updated)
        triggerRefresh()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to void expense", variant: "error" })
      } finally {
        setBusyId(null)
      }
    },
    [confirm, showToast, triggerRefresh, viewingEntry],
  )

  const handleDelete = useCallback(
    async (entry: ExpenseRecord) => {
      const ok = await confirm({
        title: `Delete ${entry.ExpenseNo}?`,
        message: `Permanently delete "${entry.Title}"? This cannot be undone.`,
        confirmLabel: "Delete",
      })
      if (!ok) return
      setBusyId(entry.Id)
      try {
        await expenseClient.deleteExpense(entry.Id)
        showToast({ title: `${entry.ExpenseNo} deleted`, variant: "info" })
        if (viewingEntry?.Id === entry.Id) setViewingEntry(null)
        triggerRefresh()
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to delete expense", variant: "error" })
      } finally {
        setBusyId(null)
      }
    },
    [confirm, showToast, triggerRefresh, viewingEntry],
  )

  const handlePrintVoucher = useCallback(
    async (entry: ExpenseRecord) => {
      try {
        await expenseClient.printVoucher(entry.Id)
      } catch (err) {
        showToast({ title: err instanceof Error ? err.message : "Failed to print voucher", variant: "error" })
      }
    },
    [showToast],
  )

  const handleExportCsv = useCallback(async () => {
    try {
      const res = await expenseClient.exportCsv({
        expenseType,
        status: statusFilter,
        categoryId: categoryId ? Number(categoryId) : null,
        branchId: branchId ? Number(branchId) : null,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        search: debouncedSearch || undefined,
      })
      const blob = new Blob([res.csvContent], { type: res.mimeType || "text/csv;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = res.filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      showToast({ title: `Exported ${res.filename}`, variant: "success" })
    } catch (err) {
      showToast({ title: err instanceof Error ? err.message : "Failed to export CSV", variant: "error" })
    }
  }, [expenseType, statusFilter, categoryId, branchId, fromDate, toDate, debouncedSearch, showToast])

  return {
    expenseType,
    statusFilter,
    setStatusFilter,
    categoryId,
    setCategoryId,
    branchId,
    setBranchId,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    items,
    totalCount,
    totalPages,
    summary,
    categories,
    branches,
    bankDetails,
    loading,
    busyId,
    error,
    isFormOpen,
    editingEntry,
    viewingEntry,
    isCategoriesOpen,
    handleTabChange,
    handleResetFilters,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseForm,
    handleSaved,
    handleOpenView,
    handleCloseView,
    handleOpenCategories,
    handleCloseCategories,
    handleApprove,
    handleReject,
    handleMarkPaid,
    handleVoid,
    handleDelete,
    handlePrintVoucher,
    handleExportCsv,
  }
}
