"use client"
import { Link, Navigate } from "@/lib/router"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import { useUnifiedStockSnapshotPage } from "../hooks/useUnifiedStockSnapshotPage"

export default function UnifiedStockSnapshotPage() {
  const {
    canView,
    branches,
    selectedTypeId,
    selectedBranchId,
    lowStockOnly,
    searchInput,
    typeTabs,
    hasActiveFilters,
    stats,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    handleTypeTabChange,
    handleBranchChange,
    handleSelectAllStock,
    handleSelectLowStockOnly,
    handleSearchChange,
    handleClearFilters,
    handlePrevPage,
    handleNextPage,
  } = useUnifiedStockSnapshotPage()

  if (!canView) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Inventory Visibility</p>
          <h1>Unified Stock Snapshot</h1>
          <p className="hero-text">
            Real-time on-hand, reserved, and available-to-sell quantities across all product types.
          </p>
        </div>
        <div className="header-actions">
          <Link className="secondary-action" to="/storage-manager/products">
            Manage Storage
          </Link>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="catalog-kpi-strip" aria-label="Stock snapshot overview">
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Catalog Products</span>
          <strong className="catalog-kpi-value">{total.toLocaleString()}</strong>
          <span className="secondary-text">
            {lowStockOnly ? "Low-stock filter active" : "Tracked across branches"}
          </span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">On Hand (Page)</span>
          <strong className="catalog-kpi-value">{stats.onHand.toLocaleString()}</strong>
          <span className="secondary-text">{stats.reserved.toLocaleString()} reserved for orders</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Available to Sell</span>
          <strong className="catalog-kpi-value">{stats.available.toLocaleString()}</strong>
          <span className="secondary-text">
            {stats.lowStockCount} at or below reorder on page
          </span>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Catalog Stock Summary</p>
            <h2>{total} Product{total === 1 ? "" : "s"}</h2>
          </div>
          <span className="stat-badge">
            Page {page} of {totalPages}
          </span>
        </div>

        <div className="filter-tabs-spacing">
          <FilterTabs
            tabs={typeTabs}
            activeKey={selectedTypeId === "" ? "all" : String(selectedTypeId)}
            onChange={handleTypeTabChange}
          />
        </div>

        <div className="table-filter-controls">
          <label className="table-filter-field catalog-search-field">
            <span className="filter-field-label">Search</span>
            <input
              type="search"
              className="text-input"
              placeholder="Search code, name, or brand..."
              value={searchInput}
              onChange={handleSearchChange}
            />
          </label>

          <label className="table-filter-field">
            <span className="filter-field-label">Branch</span>
            <select
              className="text-input"
              value={selectedBranchId}
              onChange={handleBranchChange}
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BranchName}
                </option>
              ))}
            </select>
          </label>

          <div className="table-filter-field">
            <span className="filter-field-label">Stock Health</span>
            <div className="po-category-segment" role="radiogroup" aria-label="Filter stock health">
              <button
                type="button"
                role="radio"
                aria-checked={!lowStockOnly}
                className={`po-category-pill ${!lowStockOnly ? "po-category-pill-active" : ""}`}
                onClick={handleSelectAllStock}
              >
                <span>All Stock</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={lowStockOnly}
                className={`po-category-pill ${lowStockOnly ? "po-category-pill-active" : ""}`}
                onClick={handleSelectLowStockOnly}
              >
                <span>Low Stock Only</span>
              </button>
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="secondary-action" onClick={handleClearFilters}>
              Clear Filters
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading stock snapshot…" />
        ) : items.length === 0 ? (
          <div className="catalog-empty-state">
            <p className="table-empty">No matching products found.</p>
            {hasActiveFilters && (
              <button type="button" className="secondary-action" onClick={handleClearFilters}>
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product</th>
                  <th>Type</th>
                  <th className="text-right">On Hand</th>
                  <th className="text-right">Reserved</th>
                  <th className="text-right">Available</th>
                  <th className="text-right">Reorder</th>
                  <th>Suppliers</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const isLowStock = Number(row.AvailableToSellQty || 0) <= Number(row.ReorderLevel || 0)
                  return (
                    <tr key={row.ProductId}>
                      <td>
                        <span className="mono-text catalog-code-pill">{row.ProductCode}</span>
                      </td>
                      <td>
                        <div className="catalog-product-name">{row.ProductName}</div>
                      </td>
                      <td>
                        <span className="status-badge status-neutral">{row.ProductTypeName}</span>
                      </td>
                      <td className="text-right mono-text">
                        <strong>{row.OnHandQty}</strong>
                      </td>
                      <td className="text-right mono-text">{row.ReservedQty}</td>
                      <td className="text-right mono-text">
                        <span
                          className={`status-badge ${isLowStock ? "status-rejected" : "status-approved"}`}
                        >
                          {row.AvailableToSellQty}
                        </span>
                      </td>
                      <td className="text-right mono-text">{row.ReorderLevel}</td>
                      <td>
                        {row.SupplierNames ? (
                          <span>{row.SupplierNames}</span>
                        ) : (
                          <span className="secondary-text">None</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="report-pagination-bar">
          <button
            type="button"
            className="secondary-action"
            onClick={handlePrevPage}
            disabled={page <= 1 || loading}
          >
            Previous
          </button>
          <span className="secondary-text">
            Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total)
          </span>
          <button
            type="button"
            className="secondary-action"
            onClick={handleNextPage}
            disabled={page >= totalPages || loading}
          >
            Next
          </button>
        </div>
      </section>
    </main>
  )
}
