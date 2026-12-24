"use client"
import { useMemo } from "react"
import { Navigate, useNavigate } from "@/lib/router"
import {
  usePreSaleListPaged,
  type PreSaleConversionFilter,
  type PreSaleDeliveryFilter,
  type PreSaleStatusFilter,
} from "../hooks/usePreSaleListPaged"
import { PreSaleTable } from "../components/PreSaleTable"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import type { PreSaleCategory } from "../models/preSale"

export default function PreSaleListPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const {
    preSales,
    loading,
    error,
    deletingId,
    handleDelete,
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
  } = usePreSaleListPaged()

  const categoryTabs = useMemo(
    () => [
      { key: "all", label: "All Categories", badge: categoryCounts.all },
      { key: "unified", label: "Unified", badge: categoryCounts.unified ?? 0 },
      { key: "tyre", label: "Tyres", badge: categoryCounts.tyre },
      { key: "battery", label: "Batteries", badge: categoryCounts.battery },
    ],
    [categoryCounts],
  )

  if (!hasPermission("presale.view")) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales</p>
          <h1>Pre Sale Management</h1>
          <p className="hero-text">
            View and manage pre sales, track delivery readiness, and convert to sales orders.
          </p>
        </div>
        <div className="header-actions">
          <PermissionGate permission="presale.create">
            <button className="primary-action" onClick={() => navigate("/pre-sales/new")}>
              Create New Pre Sale
            </button>
          </PermissionGate>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <h2>Pre Sale List</h2>
        </div>

        <div className="so-filter-tabs-wrapper">
          <FilterTabs
            tabs={categoryTabs}
            activeKey={categoryFilter}
            onChange={(key) => setCategoryFilter(key as "all" | PreSaleCategory)}
          />
        </div>

        <div className="table-filter-controls">
          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="presale-conversion-filter">
              Conversion
            </label>
            <select
              id="presale-conversion-filter"
              className="text-input"
              value={conversionFilter}
              onChange={(e) => setConversionFilter(e.target.value as PreSaleConversionFilter)}
            >
              <option value="all">All Pre Sales</option>
              <option value="converted">Converted (Has SO)</option>
              <option value="unconverted">Not Converted (Open)</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="presale-status-filter">
              Status
            </label>
            <select
              id="presale-status-filter"
              className="text-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as PreSaleStatusFilter)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="presale-delivery-filter">
              Delivery
            </label>
            <select
              id="presale-delivery-filter"
              className="text-input"
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value as PreSaleDeliveryFilter)}
            >
              <option value="all">All</option>
              <option value="ready">Ready to Deliver</option>
              <option value="not_ready">Not Ready to Deliver</option>
              <option value="delivered">All Delivered</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="presale-date-filter">
              Date
            </label>
            <input
              id="presale-date-filter"
              type="date"
              className="text-input"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
            {dateFilter && (
              <button
                type="button"
                className="text-link"
                onClick={() => setDateFilter("")}
              >
                Clear
              </button>
            )}
          </div>

          <div className="search-input-wrapper">
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search by ID, customer, notes, SO..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {isFiltering && (
            <button
              type="button"
              className="secondary-action"
              onClick={handleResetFilters}
            >
              Reset Filters
            </button>
          )}
        </div>

        {isFiltering && (
          <div className="search-results-info">
            <p className="hero-text">
              Showing {totalCount} matching {totalCount === 1 ? "pre sale" : "pre sales"}
            </p>
          </div>
        )}

        {loading ? (
          <LoadingState message="Loading pre sales…" />
        ) : error ? (
          <p className="hero-text error-text">{error}</p>
        ) : (
          <PreSaleTable
            data={preSales}
            deletingId={deletingId}
            onDelete={handleDelete}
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
