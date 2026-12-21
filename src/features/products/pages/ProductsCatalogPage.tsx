"use client"
import { useCallback } from "react"
import { Link, Navigate } from "@/lib/router"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import { ProductFormDialog } from "../components/ProductFormDialog"
import { ProductSuppliersDialog } from "../components/ProductSuppliersDialog"
import { useProductsCatalogPage } from "../hooks/useProductsCatalogPage"
import type { ProductRecord } from "../models/productTypes"

const formatCurrency = (amount: number | null | undefined) =>
  `Rs ${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

export function ProductsCatalogPage() {
  const {
    canView,
    canManageProducts,
    canManageTypes,
    productTypes,
    selectedTypeId,
    activeFilter,
    searchInput,
    typeTabs,
    hasActiveFilters,
    page,
    total,
    totalPages,
    items,
    loading,
    error,
    isFormOpen,
    editingProduct,
    suppliersProduct,
    handleTypeTabChange,
    handleStatusSegmentChange,
    handleClearFilters,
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

  const handleSelectActiveOnly = useCallback(() => {
    handleStatusSegmentChange("active")
  }, [handleStatusSegmentChange])

  const handleSelectAllStatuses = useCallback(() => {
    handleStatusSegmentChange("all")
  }, [handleStatusSegmentChange])

  const handleSuppliersClick = useCallback(
    (item: ProductRecord) => {
      handleOpenSuppliers(item)
    },
    [handleOpenSuppliers],
  )

  const handleEditClick = useCallback(
    (item: ProductRecord) => {
      handleOpenEdit(item)
    },
    [handleOpenEdit],
  )

  const handleToggleActiveClick = useCallback(
    (item: ProductRecord) => {
      void handleToggleActive(item)
    },
    [handleToggleActive],
  )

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
            Browse, search, and manage products, pricing, and suppliers across all configured product types.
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

      <section className="catalog-kpi-strip" aria-label="Catalog overview">
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Matching Products</span>
          <strong className="catalog-kpi-value">{total.toLocaleString()}</strong>
          <span className="secondary-text">
            {activeFilter === "active" ? "Active catalog items" : "All statuses included"}
          </span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Configured Types</span>
          <strong className="catalog-kpi-value">{productTypes.length}</strong>
          <span className="secondary-text">Custom & system product categories</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Current Page</span>
          <strong className="catalog-kpi-value">
            {page} / {totalPages}
          </strong>
          <span className="secondary-text">Showing {items.length} item{items.length === 1 ? "" : "s"}</span>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Product Catalog</p>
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
              placeholder="Search by code, name, brand, model, or attribute..."
              value={searchInput}
              onChange={handleSearchInputChange}
            />
          </label>

          <div className="table-filter-field">
            <span className="filter-field-label">Status</span>
            <div className="po-category-segment" role="radiogroup" aria-label="Filter product status">
              <button
                type="button"
                role="radio"
                aria-checked={activeFilter === "active"}
                className={`po-category-pill ${activeFilter === "active" ? "po-category-pill-active" : ""}`}
                onClick={handleSelectActiveOnly}
              >
                <span>Active Only</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={activeFilter === "all"}
                className={`po-category-pill ${activeFilter === "all" ? "po-category-pill-active" : ""}`}
                onClick={handleSelectAllStatuses}
              >
                <span>All Statuses</span>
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
          <LoadingState message="Loading products…" />
        ) : items.length === 0 ? (
          <div className="catalog-empty-state">
            <p className="table-empty">No products matched your current filters.</p>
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
                  <th>Unit</th>
                  <th className="text-right">Selling Price</th>
                  <th className="text-right">Cost Price</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const brandModel = [item.Brand, item.Model].filter(Boolean).join(" · ")
                  const unitPrice = Number(item.UnitPrice || 0)
                  const costPrice = Number(item.CostPrice || 0)
                  const marginPct = unitPrice > 0 && costPrice > 0 ? Math.round(((unitPrice - costPrice) / unitPrice) * 100) : null

                  return (
                    <tr key={item.Id}>
                      <td>
                        <span className="mono-text catalog-code-pill">{item.Code}</span>
                      </td>
                      <td>
                        <div className="catalog-product-name">{item.Name}</div>
                        {brandModel && <div className="secondary-text">{brandModel}</div>}
                      </td>
                      <td>
                        <span className="status-badge status-neutral">
                          {item.ProductTypeName || item.ProductTypeCode || "-"}
                        </span>
                      </td>
                      <td>{item.Unit}</td>
                      <td className="text-right mono-text">
                        <strong>{formatCurrency(unitPrice)}</strong>
                      </td>
                      <td className="text-right mono-text">
                        <div>{formatCurrency(costPrice)}</div>
                        {marginPct !== null && (
                          <div className="secondary-text">{marginPct}% margin</div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`status-badge ${item.IsActive ? "status-approved" : "status-rejected"}`}
                        >
                          {item.IsActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions catalog-row-actions">
                          <button
                            type="button"
                            className="secondary-action catalog-btn-sm"
                            onClick={() => handleSuppliersClick(item)}
                          >
                            Suppliers
                          </button>
                          {canManageProducts && (
                            <>
                              <button
                                type="button"
                                className="secondary-action catalog-btn-sm"
                                onClick={() => handleEditClick(item)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="text-link"
                                onClick={() => handleToggleActiveClick(item)}
                              >
                                {item.IsActive ? "Deactivate" : "Activate"}
                              </button>
                            </>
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
