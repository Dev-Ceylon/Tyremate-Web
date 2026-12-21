"use client"
import { Link, Navigate } from "@/lib/router"
import { ProductFormDialog } from "../components/ProductFormDialog"
import { ProductSuppliersDialog } from "../components/ProductSuppliersDialog"
import { useProductsCatalogPage } from "../hooks/useProductsCatalogPage"

export function ProductsCatalogPage() {
  const {
    canView,
    canManageProducts,
    canManageTypes,
    productTypes,
    selectedTypeId,
    activeFilter,
    searchInput,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    isFormOpen,
    editingProduct,
    suppliersProduct,
    handleTypeFilterChange,
    handleActiveFilterChange,
    handleSearchInputChange,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseForm,
    handleSavedProduct,
    handleToggleActive,
    handleOpenSuppliers,
    handleCloseSuppliers,
    handlePrevPage,
    handleNextPage,
  } = useProductsCatalogPage()

  if (!canView) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Unified Catalog</p>
          <h1>Products</h1>
          <p className="hero-text">
            Browse, search, and manage products across all configured product types.
          </p>
        </div>
        <div className="header-actions">
          {canManageTypes && (
            <Link className="secondary-action" to="/admin/product-types">
              Manage Product Types
            </Link>
          )}
          {canManageProducts && (
            <button type="button" className="primary-action" onClick={handleOpenCreate}>
              + New Product
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header flex-wrap gap-3">
          <div>
            <p className="section-label">Product Catalog</p>
            <h2>{total} Products</h2>
          </div>

          <div className="d-flex flex-wrap gap-2 align-items-center">
            <select
              className="form-select tm-filter-select-md"
              value={selectedTypeId}
              onChange={handleTypeFilterChange}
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
              value={activeFilter}
              onChange={handleActiveFilterChange}
            >
              <option value="active">Active Only</option>
              <option value="all">All Statuses</option>
            </select>

            <input
              type="search"
              className="form-control tm-filter-search-input-lg"
              placeholder="Search code, name, brand, attributes..."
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
                <th>Type</th>
                <th>Brand / Model</th>
                <th>Unit</th>
                <th className="text-end">Selling Price</th>
                <th className="text-end">Cost Price</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-4">
                    Loading products...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-4">
                    No products matched your filters.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.Id}>
                    <td>
                      <strong>{item.Code}</strong>
                    </td>
                    <td>{item.Name}</td>
                    <td>{item.ProductTypeName || item.ProductTypeCode || "-"}</td>
                    <td>{[item.Brand, item.Model].filter(Boolean).join(" / ") || "-"}</td>
                    <td>{item.Unit}</td>
                    <td className="text-end">{Number(item.UnitPrice || 0).toFixed(2)}</td>
                    <td className="text-end">{Number(item.CostPrice || 0).toFixed(2)}</td>
                    <td>
                      <span className={`badge ${item.IsActive ? "bg-success" : "bg-secondary"}`}>
                        {item.IsActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => handleOpenSuppliers(item)}
                        >
                          Suppliers
                        </button>
                        {canManageProducts && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleOpenEdit(item)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleToggleActive(item)}
                            >
                              {item.IsActive ? "Deactivate" : "Activate"}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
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

      <ProductFormDialog
        isOpen={isFormOpen}
        productTypes={productTypes}
        initialItem={editingProduct}
        defaultProductTypeId={selectedTypeId === "" ? null : selectedTypeId}
        onClose={handleCloseForm}
        onSaved={handleSavedProduct}
      />

      <ProductSuppliersDialog
        isOpen={Boolean(suppliersProduct)}
        product={suppliersProduct}
        canManage={canManageProducts}
        onClose={handleCloseSuppliers}
      />
    </main>
  )
}
