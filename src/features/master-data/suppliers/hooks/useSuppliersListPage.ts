import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "@/lib/router"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import { useConfirm } from "../../../../shared/ui/confirm/ConfirmProvider"
import { useDebouncedValue } from "../../../../shared/hooks/useDebouncedValue"
import type { ProductTypeRecord } from "../../../products/models/productTypes"
import type { SupplierRecord } from "../models/supplier"
import { useSuppliers } from "./useSuppliers"

export function useSuppliersListPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const confirm = useConfirm()

  const onDeleteSuccess = useCallback(
    (supplier: SupplierRecord) => {
      showToast({
        variant: "success",
        title: "Supplier deleted",
        message: `"${supplier.Name}" was removed successfully.`,
      })
    },
    [showToast],
  )

  const onDeleteError = useCallback(
    (message: string) => {
      showToast({
        variant: "error",
        title: "Delete failed",
        message,
      })
    },
    [showToast],
  )

  const supplierOptions = useMemo(
    () => ({ onDeleteSuccess, onDeleteError }),
    [onDeleteSuccess, onDeleteError],
  )

  const { suppliers, loading, error, deletingSupplierId, refresh, removeSupplier } =
    useSuppliers(supplierOptions)

  const [searchInput, setSearchInput] = useState("")
  const [typeFilter, setTypeFilter] = useState("ALL")
  const debouncedSearch = useDebouncedValue(searchInput.trim().toLowerCase(), 250)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)
  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])

  useEffect(() => {
    let active = true
    window.api.productTypes
      .list({ activeOnly: true, limit: 100 })
      .then((res) => {
        if (active) setProductTypes(res.items)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, typeFilter])

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      if (typeFilter !== "ALL") {
        if (typeFilter.startsWith("pt:")) {
          const ptId = Number(typeFilter.slice(3))
          if (Number(s.ProductTypeId) !== ptId) return false
        } else if (typeFilter.startsWith("st:")) {
          const stCode = typeFilter.slice(3)
          if (s.SupplierTypeCode !== stCode || s.ProductTypeId) return false
        }
      }
      if (!debouncedSearch) return true
      const hay = [
        s.SupplierCode,
        s.Name,
        s.ProductTypeName ?? "",
        s.SupplierTypeName ?? "",
        s.Contact ?? "",
        s.Address ?? "",
        s.TinNo ?? "",
        s.VatNo ?? "",
      ]
        .join(" ")
        .toLowerCase()
      return hay.includes(debouncedSearch)
    })
  }, [suppliers, debouncedSearch, typeFilter])

  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / limit))
  const safePage = Math.min(page, totalPages)
  const pagedSuppliers = useMemo(
    () => filteredSuppliers.slice((safePage - 1) * limit, safePage * limit),
    [filteredSuppliers, safePage, limit],
  )

  const handleOpenStatement = useCallback(
    (supplier: SupplierRecord) => {
      navigate(`/master-data/suppliers/${supplier.SupplierID}/statement`)
    },
    [navigate],
  )

  const handleEditSupplier = useCallback(
    (supplier: SupplierRecord) => {
      navigate(`${supplier.SupplierID}/edit`)
    },
    [navigate],
  )

  const handleDeleteSupplier = useCallback(
    async (supplier: SupplierRecord) => {
      const confirmed = await confirm({
        title: "Delete Supplier",
        message: `Delete supplier "${supplier.Name}"?`,
        confirmLabel: "Delete",
        danger: true,
      })

      if (!confirmed) {
        return
      }

      try {
        await removeSupplier(supplier)
      } catch {}
    },
    [confirm, removeSupplier],
  )

  return {
    loading,
    error,
    deletingSupplierId,
    productTypes,
    searchInput,
    setSearchInput,
    typeFilter,
    setTypeFilter,
    filteredCount: filteredSuppliers.length,
    pagedSuppliers,
    page: safePage,
    setPage,
    limit,
    setLimit,
    totalPages,
    refresh,
    handleOpenStatement,
    handleEditSupplier,
    handleDeleteSupplier,
  }
}
