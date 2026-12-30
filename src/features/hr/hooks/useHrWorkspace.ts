import { useCallback, useEffect, useRef, useState } from "react"
import { hrClient } from "../services/hrClient"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  HrDepartmentRecord,
  HrDesignationRecord,
  HrEmployeeRecord,
  HrEmployeeStatus,
  HrEmploymentType,
  HrLinkableUser,
  HrSummary,
} from "../models/hr"

export type HrWorkspaceTab = "employees" | "attendance" | "leaves" | "departments" | "designations"

const EMPTY_SUMMARY: HrSummary = {
  activeStaff: 0,
  presentToday: 0,
  onLeaveToday: 0,
  pendingLeaves: 0,
  upcomingProbations: 0,
  expiringDocs: 0,
}

export function useHrWorkspace(canView: boolean, canManage: boolean) {
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<HrWorkspaceTab>("employees")
  const [summary, setSummary] = useState<HrSummary>(EMPTY_SUMMARY)
  const [branches, setBranches] = useState<BranchRecord[]>([])
  const [departments, setDepartments] = useState<HrDepartmentRecord[]>([])
  const [designations, setDesignations] = useState<HrDesignationRecord[]>([])
  const [linkableUsers, setLinkableUsers] = useState<HrLinkableUser[]>([])

  const [branchFilter, setBranchFilter] = useState<string>("")
  const [departmentFilter, setDepartmentFilter] = useState<string>("")
  const [statusFilter, setStatusFilter] = useState<"ALL" | HrEmployeeStatus>("ALL")
  const [typeFilter, setTypeFilter] = useState<"ALL" | HrEmploymentType>("ALL")
  const [searchInput, setSearchInput] = useState<string>("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [page, setPage] = useState<number>(1)
  const [limit, setLimit] = useState<number>(25)

  const [employees, setEmployees] = useState<HrEmployeeRecord[]>([])
  const [totalCount, setTotalCount] = useState<number>(0)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshTick, setRefreshTick] = useState<number>(0)
  const empSeqRef = useRef(0)

  const [isEmployeeModalOpen, setEmployeeModalOpen] = useState<boolean>(false)
  const [editingEmployee, setEditingEmployee] = useState<HrEmployeeRecord | null>(null)
  const [isDeptModalOpen, setDeptModalOpen] = useState<boolean>(false)
  const [editingDept, setEditingDept] = useState<HrDepartmentRecord | null>(null)
  const [isDesignationModalOpen, setDesignationModalOpen] = useState<boolean>(false)
  const [editingDesignation, setEditingDesignation] = useState<HrDesignationRecord | null>(null)

  useEffect(() => {
    setPage(1)
  }, [branchFilter, departmentFilter, statusFilter, typeFilter, debouncedSearch])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    Promise.all([
      window.api.branches.getBranches().catch(() => []),
      hrClient.listDepartments({ activeOnly: false }).catch(() => []),
      hrClient.listDesignations({ activeOnly: false }).catch(() => []),
      canManage ? hrClient.listUsersForLinking().catch(() => []) : Promise.resolve([]),
    ]).then(([brs, depts, desigs, users]) => {
      if (cancelled) return
      setBranches(brs)
      setDepartments(depts)
      setDesignations(desigs)
      setLinkableUsers(users)
    })
    return () => {
      cancelled = true
    }
  }, [canView, canManage, refreshTick])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    hrClient
      .getSummary()
      .then((sum) => {
        if (!cancelled) setSummary(sum)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [canView, refreshTick])

  useEffect(() => {
    if (!canView) {
      setLoading(false)
      return
    }
    const seq = ++empSeqRef.current
    setLoading(true)
    setError(null)

    hrClient
      .getEmployeesPaged({
        branchId: branchFilter ? Number(branchFilter) : null,
        departmentId: departmentFilter ? Number(departmentFilter) : null,
        status: statusFilter,
        employmentType: typeFilter,
        search: debouncedSearch,
        page,
        limit,
      })
      .then((res) => {
        if (seq !== empSeqRef.current) return
        setEmployees(res.items)
        setTotalCount(res.totalCount)
        setTotalPages(res.totalPages)
      })
      .catch((err: unknown) => {
        if (seq !== empSeqRef.current) return
        setError(err instanceof Error ? err.message : "Failed to load employees")
      })
      .finally(() => {
        if (seq === empSeqRef.current) setLoading(false)
      })
  }, [canView, branchFilter, departmentFilter, statusFilter, typeFilter, debouncedSearch, page, limit, refreshTick])

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1)
  }, [])

  const handleOpenCreateEmployee = useCallback(() => {
    setEditingEmployee(null)
    setEmployeeModalOpen(true)
  }, [])

  const handleOpenEditEmployee = useCallback((emp: HrEmployeeRecord) => {
    setEditingEmployee(emp)
    setEmployeeModalOpen(true)
  }, [])

  const handleCloseEmployeeModal = useCallback(() => {
    setEmployeeModalOpen(false)
    setEditingEmployee(null)
  }, [])

  const handleOpenCreateDept = useCallback(() => {
    setEditingDept(null)
    setDeptModalOpen(true)
  }, [])

  const handleOpenEditDept = useCallback((dept: HrDepartmentRecord) => {
    setEditingDept(dept)
    setDeptModalOpen(true)
  }, [])

  const handleCloseDeptModal = useCallback(() => {
    setDeptModalOpen(false)
    setEditingDept(null)
  }, [])

  const handleOpenCreateDesignation = useCallback(() => {
    setEditingDesignation(null)
    setDesignationModalOpen(true)
  }, [])

  const handleOpenEditDesignation = useCallback((desig: HrDesignationRecord) => {
    setEditingDesignation(desig)
    setDesignationModalOpen(true)
  }, [])

  const handleCloseDesignationModal = useCallback(() => {
    setDesignationModalOpen(false)
    setEditingDesignation(null)
  }, [])

  const handleResetFilters = useCallback(() => {
    setBranchFilter("")
    setDepartmentFilter("")
    setStatusFilter("ALL")
    setTypeFilter("ALL")
    setSearchInput("")
    setPage(1)
  }, [])

  const handleExportCsv = useCallback(async () => {
    try {
      const csv = await hrClient.exportEmployeesCsv({
        branchId: branchFilter ? Number(branchFilter) : null,
        departmentId: departmentFilter ? Number(departmentFilter) : null,
        status: statusFilter,
        employmentType: typeFilter,
        search: debouncedSearch,
      })
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `hr-employees-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
      showToast({ variant: "success", title: "Exported", message: "Employee directory CSV downloaded." })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export failed",
        message: err instanceof Error ? err.message : "Could not export CSV",
      })
    }
  }, [branchFilter, departmentFilter, statusFilter, typeFilter, debouncedSearch, showToast])

  return {
    activeTab,
    setActiveTab,
    summary,
    branches,
    departments,
    designations,
    linkableUsers,
    branchFilter,
    setBranchFilter,
    departmentFilter,
    setDepartmentFilter,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    employees,
    totalCount,
    totalPages,
    loading,
    error,
    triggerRefresh,
    isEmployeeModalOpen,
    editingEmployee,
    handleOpenCreateEmployee,
    handleOpenEditEmployee,
    handleCloseEmployeeModal,
    isDeptModalOpen,
    editingDept,
    handleOpenCreateDept,
    handleOpenEditDept,
    handleCloseDeptModal,
    isDesignationModalOpen,
    editingDesignation,
    handleOpenCreateDesignation,
    handleOpenEditDesignation,
    handleCloseDesignationModal,
    handleResetFilters,
    handleExportCsv,
  }
}
