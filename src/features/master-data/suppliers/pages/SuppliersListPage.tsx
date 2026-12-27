import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "@/lib/router"
import { useSuppliers } from "../hooks/useSuppliers"
import { SuppliersTable } from "../components/SuppliersTable"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import { useConfirm } from "../../../../shared/ui/confirm/ConfirmProvider"
import { LoadingState } from "../../../../shared/ui/progress"
import { PaginationBar } from "../../../../shared/ui/pagination/PaginationBar"
import { useDebouncedValue } from "../../../../shared/hooks/useDebouncedValue"
import type { SupplierRecord } from "../models/supplier"

export default function SuppliersListPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const confirm = useConfirm()
  const { suppliers, loading, error, deletingSupplierId, refresh, removeSupplier } = useSuppliers({
    onDeleteSuccess: (supplier) => {
      showToast({
        variant: "success",
        title: "Supplier deleted",
        message: `"${supplier.Name}" was removed successfully.`,
      })
    },
    onDeleteError: (message) => {
      showToast({
        variant: "error",
        title: "Delete failed",
        message,
      })
    },
  })

  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebouncedValue(searchInput.trim().toLowerCase(), 250)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(25)

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch])

  const filteredSuppliers = useMemo(() => {
    if (!debouncedSearch) return suppliers
    return suppliers.filter((s) => {
      const hay = [s.SupplierCode, s.Name, s.Contact ?? "", s.Address ?? "", s.TinNo ?? "", s.VatNo ?? ""]
        .join(" ")
        .toLowerCase()
      return hay.includes(debouncedSearch)
    })
  }, [suppliers, debouncedSearch])

  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / limit))
  const safePage = Math.min(page, totalPages)
  const pagedSuppliers = useMemo(
    () => filteredSuppliers.slice((safePage - 1) * limit, safePage * limit),
    [filteredSuppliers, safePage, limit],
  )

  async function handleDeleteSupplier(supplier: SupplierRecord) {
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
  }

  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Supplier Table</p>
          <h2>Current supplier records</h2>
        </div>
        <div className="header-actions">
          <input
            type="text"
            className="text-input search-input"
            placeholder="Search suppliers..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search suppliers"
          />
          <span className="table-count">{filteredSuppliers.length} items</span>
          <button className="secondary-action" onClick={refresh} type="button">
            Refresh
          </button>
        </div>
      </div>

      {loading ? <LoadingState message="Loading suppliers…" /> : null}
      {error ? <p className="hero-text">{error}</p> : null}
      {!loading && !error ? (
        <>
          <div className="table-scroll table-scroll-wide">
            <SuppliersTable
              suppliers={pagedSuppliers}
              deletingSupplierId={deletingSupplierId}
              onStatement={(supplier) =>
                navigate(`/master-data/suppliers/${supplier.SupplierID}/statement`)
              }
              onEdit={(supplier) => navigate(`${supplier.SupplierID}/edit`)}
              onDelete={(supplier) =>
                void handleDeleteSupplier(supplier)
              }
            />
          </div>
          <PaginationBar
            itemCount={pagedSuppliers.length}
            totalCount={filteredSuppliers.length}
            page={safePage}
            limit={limit}
            totalPages={totalPages}
            itemLabel="suppliers"
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        </>
      ) : null}
    </section>
  )
}
