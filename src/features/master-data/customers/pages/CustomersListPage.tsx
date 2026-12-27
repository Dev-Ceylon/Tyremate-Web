import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "@/lib/router"
import { useCustomers } from "../hooks/useCustomers"
import { CustomersTable } from "../components/CustomersTable"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import { useConfirm } from "../../../../shared/ui/confirm/ConfirmProvider"
import { LoadingState } from "../../../../shared/ui/progress"
import { PaginationBar } from "../../../../shared/ui/pagination/PaginationBar"
import { useDebouncedValue } from "../../../../shared/hooks/useDebouncedValue"
import type { CustomerRecord } from "../models/customer"

export default function CustomersListPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const confirm = useConfirm()
  const { customers, loading, error, deletingCustomerId, refresh, removeCustomer } = useCustomers({
    onDeleteSuccess: (customer) => {
      showToast({
        variant: "success",
        title: "Customer deleted",
        message: `"${customer.Name}" was removed successfully.`,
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

  const filteredCustomers = useMemo(() => {
    if (!debouncedSearch) return customers
    return customers.filter((c) => {
      const hay = [c.CustomerCode, c.Name, c.Contact ?? "", c.Address ?? "", c.TinNo ?? "", c.VatNo ?? ""]
        .join(" ")
        .toLowerCase()
      return hay.includes(debouncedSearch)
    })
  }, [customers, debouncedSearch])

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / limit))
  const safePage = Math.min(page, totalPages)
  const pagedCustomers = useMemo(
    () => filteredCustomers.slice((safePage - 1) * limit, safePage * limit),
    [filteredCustomers, safePage, limit],
  )

  async function handleDeleteCustomer(customer: CustomerRecord) {
    const confirmed = await confirm({
      title: "Delete Customer",
      message: `Delete customer "${customer.Name}"?`,
      confirmLabel: "Delete",
      danger: true,
    })

    if (!confirmed) {
      return
    }

    try {
      await removeCustomer(customer)
    } catch {}
  }

  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Customer Table</p>
          <h2>Current customer records</h2>
        </div>
        <div className="header-actions">
          <input
            type="text"
            className="text-input search-input"
            placeholder="Search customers..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Search customers"
          />
          <span className="table-count">{filteredCustomers.length} items</span>
          <button className="secondary-action" onClick={refresh} type="button">
            Refresh
          </button>
        </div>
      </div>

      {loading ? <LoadingState message="Loading customers…" /> : null}
      {error ? <p className="hero-text">{error}</p> : null}
      {!loading && !error ? (
        <>
          <div className="table-scroll table-scroll-wide">
            <CustomersTable
              customers={pagedCustomers}
              deletingCustomerId={deletingCustomerId}
              onViewStatement={(customer) => navigate(`/master-data/customers/${customer.CustomerID}/statement`)}
              onEdit={(customer) => navigate(`${customer.CustomerID}/edit`)}
              onDelete={(customer) => void handleDeleteCustomer(customer)}
            />
          </div>
          <PaginationBar
            itemCount={pagedCustomers.length}
            totalCount={filteredCustomers.length}
            page={safePage}
            limit={limit}
            totalPages={totalPages}
            itemLabel="customers"
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        </>
      ) : null}
    </section>
  )
}
