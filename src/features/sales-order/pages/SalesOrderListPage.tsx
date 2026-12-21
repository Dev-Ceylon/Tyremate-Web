import { useMemo } from "react"
import { useNavigate } from "@/lib/router"
import { useSalesOrderList } from "../hooks/useSalesOrderList"
import { SalesOrderTable } from "../components/SalesOrderTable"
import { useSalesOrderDeliveryProgresses } from "../hooks/useSalesOrderDeliveryProgresses"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import type { SOCategory } from "../../../shared/constants/soCategoryConstants"

export default function SalesOrderListPage() {
  const navigate = useNavigate()
  const {
    salesOrders,
    loading,
    error,
    deletingId,
    handleDelete,
    category,
    setCategory,
    pagination,
    setPage,
    setLimit,
    totalCount,
    categoryCounts,
  } = useSalesOrderList()
  const { deliveryMap } = useSalesOrderDeliveryProgresses(salesOrders)

  const categoryTabs = useMemo(
    () => [
      { key: "all", label: "All Categories", badge: categoryCounts.all },
      { key: "unified", label: "Unified", badge: categoryCounts.unified ?? 0 },
      { key: "tyre", label: "Tyres", badge: categoryCounts.tyre },
      { key: "battery", label: "Batteries", badge: categoryCounts.battery },
    ],
    [categoryCounts],
  )

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales</p>
          <h1>Sales Order History</h1>
          <p className="hero-text">View and manage all customer sales records and financial summaries.</p>
        </div>
        <div className="header-actions">
          <button className="secondary-action" onClick={() => navigate("/sales-orders/new-unified")}>
            New Unified SO
          </button>
          <button className="primary-action" onClick={() => navigate("/sales-orders/new")}>
            Create New Order
          </button>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <h2>Order List</h2>
        </div>

        <div className="so-filter-tabs-wrapper">
          <FilterTabs
            tabs={categoryTabs}
            activeKey={category}
            onChange={(key) => setCategory(key as "all" | SOCategory)}
          />
        </div>

        {loading ? (
          <LoadingState message="Loading sales orders…" />
        ) : error ? (
          <p className="hero-text error-text">{error}</p>
        ) : (
          <SalesOrderTable
            data={salesOrders}
            deletingId={deletingId}
            onDelete={handleDelete}
            deliveryProgressMap={deliveryMap}
            pagination={pagination}
            totalCount={totalCount}
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        )}
      </section>
    </main>
  )
}
