"use client"
import { Link, Navigate } from "@/lib/router"
import { useUnifiedStockSnapshotPage } from "../hooks/useUnifiedStockSnapshotPage"

export default function UnifiedStockSnapshotPage() {
  const {
    canView,
    productTypes,
    branches,
    selectedTypeId,
    selectedBranchId,
    lowStockOnly,
    searchInput,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    handleTypeChange,
    handleBranchChange,
    handleLowStockToggle,
    handleSearchChange,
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

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header flex-wrap gap-3">
          <div>
            <p className="section-label">Catalog Stock Summary</p>
            <h2>{total} Products</h2>
          </div>

          <div className="d-flex flex-wrap gap-2 align-items-center">
            <select
              className="form-select tm-filter-select-md"
              value={selectedTypeId}
              onChange={handleTypeChange}
            >
              <option value="">All Product Types</option>
              {productTypes.map((pt) => (
                <option key={pt.Id} value={pt.Id}>
                  {pt.Name} ({pt.Code})
                </option>
              ))}
            </select>

            <select
              className="form-select tm-filter-select-sm"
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

            <label className="form-check-label d-flex align-items-center gap-1 px-2">
              <input type="checkbox" checked={lowStockOnly} onChange={handleLowStockToggle} />
              Low Stock Only
            </label>

            <input
              type="search"
              className="form-control tm-filter-search-input"
              placeholder="Search code, name, brand..."
              value={searchInput}
              onChange={handleSearchChange}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
                <th>Type</th>
                <th className="text-end">On Hand</th>
                <th className="text-end">Reserved</th>
                <th className="text-end">Available</th>
                <th className="text-end">Reorder</th>
                <th>Suppliers</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    Loading stock snapshot...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    No matching products found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.ProductId}>
                    <td>
                      <strong>{row.ProductCode}</strong>
                    </td>
                    <td>{row.ProductName}</td>
                    <td>{row.ProductTypeName}</td>
                    <td className="text-end">{row.OnHandQty}</td>
                    <td className="text-end">{row.ReservedQty}</td>
                    <td className="text-end">{row.AvailableToSellQty}</td>
                    <td className="text-end">{row.ReorderLevel}</td>
                    <td>{row.SupplierNames || "-"}</td>
                  </tr>
                ))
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
    </main>
  )
}
