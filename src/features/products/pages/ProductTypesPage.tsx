"use client"
import { useCallback } from "react"
import { Link, Navigate } from "@/lib/router"
import { LoadingState } from "../../../shared/ui/progress"
import { ProductTypeFormDialog } from "../components/ProductTypeFormDialog"
import { useProductTypesPage } from "../hooks/useProductTypesPage"
import type { ProductTypeRecord } from "../models/productTypes"

export default function ProductTypesPage() {
  const {
    canManage,
    items,
    total,
    page,
    totalPages,
    searchInput,
    stats,
    loading,
    error,
    isDialogOpen,
    editingItem,
    handleSearchInputChange,
    handleClearSearch,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseDialog,
    handleSaved,
    handleToggleActive,
    handlePrevPage,
    handleNextPage,
  } = useProductTypesPage()

  const handleEditClick = useCallback(
    (pt: ProductTypeRecord) => {
      handleOpenEdit(pt)
    },
    [handleOpenEdit],
  )

  const handleToggleActiveClick = useCallback(
    (pt: ProductTypeRecord) => {
      void handleToggleActive(pt)
    },
    [handleToggleActive],
  )

  if (!canManage) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Catalog Administration</p>
          <h1>Product Types</h1>
          <p className="hero-text">
            Define product categories, capability flags, and custom attribute schemas for the unified catalog.
          </p>
        </div>
        <div className="header-actions">
          <Link className="secondary-action" to="/products">
            Unified Products
          </Link>
          <button type="button" className="primary-action" onClick={handleOpenCreate}>
            + New Product Type
          </button>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="catalog-kpi-strip" aria-label="Product types overview">
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Configured Types</span>
          <strong className="catalog-kpi-value">{total.toLocaleString()}</strong>
          <span className="secondary-text">System & custom product schemas</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Active on Page</span>
          <strong className="catalog-kpi-value">{stats.activeCount}</strong>
          <span className="secondary-text">Enabled for catalog & orders</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Linked Products</span>
          <strong className="catalog-kpi-value">{stats.linkedProducts.toLocaleString()}</strong>
          <span className="secondary-text">Across displayed product types</span>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Configured Types</p>
            <h2>{total} Product Type{total === 1 ? "" : "s"}</h2>
          </div>
          <span className="stat-badge">
            Page {page} of {totalPages}
          </span>
        </div>

        <div className="table-filter-controls">
          <label className="table-filter-field catalog-search-field">
            <span className="filter-field-label">Search</span>
            <input
              type="search"
              className="text-input"
              placeholder="Search by type code or name..."
              value={searchInput}
              onChange={handleSearchInputChange}
            />
          </label>
          {searchInput.trim() !== "" && (
            <button type="button" className="secondary-action" onClick={handleClearSearch}>
              Clear Search
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading product types…" />
        ) : items.length === 0 ? (
          <div className="catalog-empty-state">
            <p className="table-empty">No product types matched your search.</p>
            {searchInput.trim() !== "" && (
              <button type="button" className="secondary-action" onClick={handleClearSearch}>
                Reset Search
              </button>
            )}
          </div>
        ) : (
          <div className="table-scroll">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Product Type</th>
                  <th>Default Unit</th>
                  <th>Capabilities</th>
                  <th className="text-right">Attributes</th>
                  <th className="text-right">Products</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((pt) => {
                  const caps = [
                    pt.TrackStock && "Stock",
                    pt.TrackBatch && "Batch",
                    pt.TrackExpiry && "Expiry",
                    pt.TrackWarranty && "Warranty",
                    pt.TrackRecharge && "Recharge",
                    pt.SupportsDag && "DAG",
                  ].filter(Boolean) as string[]

                  return (
                    <tr key={pt.Id}>
                      <td>
                        <div className="catalog-type-code-cell">
                          <span className="mono-text catalog-code-pill">{pt.Code}</span>
                          {pt.IsSystem && (
                            <span className="status-badge status-neutral">System</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="catalog-product-name">{pt.Name}</div>
                        {pt.Description && (
                          <div className="secondary-text">{pt.Description}</div>
                        )}
                      </td>
                      <td>{pt.DefaultUnit}</td>
                      <td>
                        {caps.length > 0 ? (
                          <div className="catalog-cap-list">
                            {caps.map((cap) => (
                              <span key={cap} className="catalog-cap-pill">
                                {cap}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="secondary-text">None</span>
                        )}
                      </td>
                      <td className="text-right mono-text">
                        <strong>{pt.AttributeSchema.length}</strong>
                      </td>
                      <td className="text-right mono-text">
                        <strong>{pt.ProductCount ?? 0}</strong>
                      </td>
                      <td>
                        <span
                          className={`status-badge ${pt.IsActive ? "status-approved" : "status-rejected"}`}
                        >
                          {pt.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions catalog-row-actions">
                          <button
                            type="button"
                            className="secondary-action catalog-btn-sm"
                            onClick={() => handleEditClick(pt)}
                          >
                            Edit
                          </button>
                          {!pt.IsSystem && (
                            <button
                              type="button"
                              className="text-link"
                              onClick={() => handleToggleActiveClick(pt)}
                            >
                              {pt.IsActive ? "Deactivate" : "Activate"}
                            </button>
                          )}
                        </div>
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

      <ProductTypeFormDialog
        isOpen={isDialogOpen}
        initialItem={editingItem}
        onClose={handleCloseDialog}
        onSaved={handleSaved}
      />
    </main>
  )
}
