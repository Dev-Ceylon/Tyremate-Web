"use client"
import { Link, Navigate } from "@/lib/router"
import { ProductTypeFormDialog } from "../components/ProductTypeFormDialog"
import { useProductTypesPage } from "../hooks/useProductTypesPage"

export default function ProductTypesPage() {
  const {
    canManage,
    items,
    total,
    page,
    totalPages,
    searchInput,
    loading,
    error,
    isDialogOpen,
    editingItem,
    handleSearchInputChange,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseDialog,
    handleSaved,
    handleToggleActive,
    handlePrevPage,
    handleNextPage,
  } = useProductTypesPage()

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
            Define product categories, capability flags, and custom attribute fields for the unified catalog.
          </p>
        </div>
        <div className="header-actions">
          <Link className="ghost-link" to="/products">
            Unified Products
          </Link>
          <button type="button" className="primary-action" onClick={handleOpenCreate}>
            + New Product Type
          </button>
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Configured Types</p>
            <h2>{total} Product Types</h2>
          </div>
          <div className="d-flex gap-2 align-items-center">
            <input
              type="search"
              className="form-control tm-filter-search-input"
              placeholder="Search code or name..."
              value={searchInput}
              onChange={handleSearchInputChange}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Unit</th>
                <th>Capabilities</th>
                <th>Attributes</th>
                <th>Products</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    Loading product types...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    No product types found.
                  </td>
                </tr>
              ) : (
                items.map((pt) => {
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
                        <strong>{pt.Code}</strong>
                        {pt.IsSystem && <span className="badge bg-secondary ms-2">System</span>}
                      </td>
                      <td>{pt.Name}</td>
                      <td>{pt.DefaultUnit}</td>
                      <td>{caps.length > 0 ? caps.join(", ") : "None"}</td>
                      <td>{pt.AttributeSchema.length}</td>
                      <td>{pt.ProductCount ?? 0}</td>
                      <td>
                        <span className={`badge ${pt.IsActive ? "bg-success" : "bg-secondary"}`}>
                          {pt.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleOpenEdit(pt)}
                          >
                            Edit
                          </button>
                          {!pt.IsSystem && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleToggleActive(pt)}
                            >
                              {pt.IsActive ? "Deactivate" : "Activate"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="report-pagination-bar">
          <button
            type="button"
            className="secondary-action"
            onClick={handlePrevPage}
            disabled={page <= 1 || loading}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages} ({total} total)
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
