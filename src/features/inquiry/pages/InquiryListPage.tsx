import { useMemo } from "react"
import { Navigate, useNavigate } from "@/lib/router"
import {
  useInquiryListPaged,
  type InquiryConversionFilter,
  type InquiryDeliveryFilter,
  type InquiryStatusFilter,
} from "../hooks/useInquiryListPaged"
import { InquiryTable } from "../components/InquiryTable"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import type { InquiryCategory } from "../models/inquiry"

export type { InquiryConversionFilter, InquiryStatusFilter, InquiryDeliveryFilter }

export default function InquiryListPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const {
    inquiries,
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
  } = useInquiryListPaged()

  const categoryTabs = useMemo(
    () => [
      { key: "all", label: "All Categories", badge: categoryCounts.all },
      { key: "unified", label: "Unified", badge: categoryCounts.unified ?? 0 },
      { key: "tyre", label: "Tyres", badge: categoryCounts.tyre },
      { key: "battery", label: "Batteries", badge: categoryCounts.battery },
    ],
    [categoryCounts],
  )

  if (!hasPermission("inquiry.view")) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales</p>
          <h1>Inquiry Management</h1>
          <p className="hero-text">View and manage customer inquiries, track delivery readiness, and convert to sales orders.</p>
        </div>
        <div className="header-actions">
          <PermissionGate permission="inquiry.create">
            <button className="secondary-action" onClick={() => navigate("/inquiries/new-unified")}>
              New Unified Inquiry
            </button>
            <button className="primary-action" onClick={() => navigate("/inquiries/new")}>
              Create New Inquiry
            </button>
          </PermissionGate>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <h2>Inquiry List</h2>
        </div>

        <div className="so-filter-tabs-wrapper">
          <FilterTabs
            tabs={categoryTabs}
            activeKey={categoryFilter}
            onChange={(key) => setCategoryFilter(key as "all" | InquiryCategory)}
          />
        </div>

        <div className="table-filter-controls">
          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="inquiry-conversion-filter">
              Conversion
            </label>
            <select
              id="inquiry-conversion-filter"
              className="text-input"
              value={conversionFilter}
              onChange={(e) => setConversionFilter(e.target.value as InquiryConversionFilter)}
            >
              <option value="all">All Inquiries</option>
              <option value="converted">Converted (Has SO)</option>
              <option value="unconverted">Not Converted (Open)</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="inquiry-status-filter">
              Status
            </label>
            <select
              id="inquiry-status-filter"
              className="text-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as InquiryStatusFilter)}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="inquiry-delivery-filter">
              Delivery
            </label>
            <select
              id="inquiry-delivery-filter"
              className="text-input"
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value as InquiryDeliveryFilter)}
            >
              <option value="all">All</option>
              <option value="ready">Ready to Deliver</option>
              <option value="not_ready">Not Ready to Deliver</option>
              <option value="delivered">All Delivered</option>
            </select>
          </div>

          <div className="table-filter-field">
            <label className="filter-field-label" htmlFor="inquiry-date-filter">
              Date
            </label>
            <input
              id="inquiry-date-filter"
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
              Showing {totalCount} matching {totalCount === 1 ? "inquiry" : "inquiries"}
            </p>
          </div>
        )}

        {loading ? (
          <LoadingState message="Loading inquiries…" />
        ) : error ? (
          <p className="hero-text error-text">{error}</p>
        ) : (
          <InquiryTable
            data={inquiries}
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
