"use client"
import { useCallback } from "react"
import { Link, Navigate } from "@/lib/router"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { LoadingState } from "../../../shared/ui/progress"
import { ProductStockInDialog } from "../components/ProductStockInDialog"
import { ProductStorageBatchesDialog } from "../components/ProductStorageBatchesDialog"
import { useUnifiedProductStoragePage } from "../hooks/useUnifiedProductStoragePage"
import type { ProductStorageRecord } from "../../products/models/productTypes"

export default function UnifiedProductStoragePage() {
  const {
    canView,
    canManage,
    branches,
    locations,
    selectedBranchId,
    selectedLocationId,
    selectedTypeId,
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
    isStockInOpen,
    stockInProduct,
    setStockInProduct,
    stockInLocationId,
    setStockInLocationId,
    stockInQty,
    setStockInQty,
    stockInBatchCode,
    setStockInBatchCode,
    stockInDotOrSerial,
    setStockInDotOrSerial,
    stockInExpiryDate,
    setStockInExpiryDate,
    stockInUnitCost,
    setStockInUnitCost,
    savingStockIn,
    batchStorage,
    batches,
    loadingBatches,
    handleBranchChange,
    handleLocationChange,
    handleTypeTabChange,
    handleSearchChange,
    handleClearFilters,
    handleOpenStockIn,
    handleCloseStockIn,
    handleSubmitStockIn,
    handleOpenBatches,
    handleCloseBatches,
    handlePrevPage,
    handleNextPage,
  } = useUnifiedProductStoragePage()

  const handleViewBatchesClick = useCallback(
    (row: ProductStorageRecord) => {
      void handleOpenBatches(row)
    },
    [handleOpenBatches],
  )

  if (!canView) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Unified Inventory</p>
          <h1>Product Storage</h1>
          <p className="hero-text">
            Manage on-hand, reserved, and batch-level stock across all branches, locations, and product types.
          </p>
        </div>
        <div className="header-actions">
          <Link className="secondary-action" to="/stock-snapshot/unified">
            Unified Snapshot
          </Link>
          {canManage && (
            <button type="button" className="primary-action" onClick={handleOpenStockIn}>
              + Stock In
            </button>
          )}
        </div>
      </section>

      {error && <div className="alert-banner alert-danger">{error}</div>}

      <section className="catalog-kpi-strip" aria-label="Storage overview">
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Stock Records</span>
          <strong className="catalog-kpi-value">{total.toLocaleString()}</strong>
          <span className="secondary-text">Matching product-location rows</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">On Hand (Page)</span>
          <strong className="catalog-kpi-value">{stats.onHand.toLocaleString()}</strong>
          <span className="secondary-text">{stats.reserved.toLocaleString()} reserved for orders</span>
        </div>
        <div className="panel catalog-kpi-card">
          <span className="catalog-kpi-label">Available (Page)</span>
          <strong className="catalog-kpi-value">{stats.available.toLocaleString()}</strong>
          <span className="secondary-text">Ready to allocate or sell</span>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Location Stock</p>
            <h2>{total} Stock Record{total === 1 ? "" : "s"}</h2>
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
              placeholder="Search product code, name, or brand..."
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

          <label className="table-filter-field">
            <span className="filter-field-label">Location</span>
            <select
              className="text-input"
              value={selectedLocationId}
              onChange={handleLocationChange}
            >
              <option value="">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.Id} value={loc.Id}>
                  {loc.LocationName} ({loc.LocationCode})
                </option>
              ))}
            </select>
          </label>

          {hasActiveFilters && (
            <button type="button" className="secondary-action" onClick={handleClearFilters}>
              Clear Filters
            </button>
          )}
        </div>

        {loading ? (
          <LoadingState message="Loading storage records…" />
        ) : items.length === 0 ? (
          <div className="catalog-empty-state">
            <p className="table-empty">No stock records matched your current filters.</p>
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
                  <th>Product</th>
                  <th>Type</th>
                  <th>Branch</th>
                  <th>Location</th>
                  <th className="text-right">On Hand</th>
                  <th className="text-right">Reserved</th>
                  <th className="text-right">Available</th>
                  <th className="text-right">Batches</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.Id}>
                    <td>
                      <div className="catalog-type-code-cell">
                        <span className="mono-text catalog-code-pill">{row.ProductCode}</span>
                        <span className="catalog-product-name">{row.ProductName}</span>
                      </div>
                    </td>
                    <td>
                      <span className="status-badge status-neutral">{row.ProductTypeName}</span>
                    </td>
                    <td>{row.BranchName}</td>
                    <td>
                      <div>{row.LocationName}</div>
                      <div className="secondary-text mono-text">{row.LocationCode}</div>
                    </td>
                    <td className="text-right mono-text">
                      <strong>{row.Quantity}</strong>
                    </td>
                    <td className="text-right mono-text">{row.ReservedQuantity}</td>
                    <td className="text-right mono-text">
                      <span
                        className={`status-badge ${Number(row.AvailableQuantity) > 0 ? "status-approved" : "status-rejected"}`}
                      >
                        {row.AvailableQuantity}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions catalog-row-actions">
                        <button
                          type="button"
                          className="secondary-action catalog-btn-sm"
                          onClick={() => handleViewBatchesClick(row)}
                        >
                          View Batches
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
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

      <ProductStockInDialog
        isOpen={isStockInOpen}
        saving={savingStockIn}
        product={stockInProduct}
        locationId={stockInLocationId}
        locations={locations}
        quantity={stockInQty}
        unitCost={stockInUnitCost}
        batchCode={stockInBatchCode}
        dotOrSerial={stockInDotOrSerial}
        expiryDate={stockInExpiryDate}
        onProductChange={setStockInProduct}
        onLocationChange={setStockInLocationId}
        onQuantityChange={setStockInQty}
        onUnitCostChange={setStockInUnitCost}
        onBatchCodeChange={setStockInBatchCode}
        onDotOrSerialChange={setStockInDotOrSerial}
        onExpiryDateChange={setStockInExpiryDate}
        onClose={handleCloseStockIn}
        onSubmit={handleSubmitStockIn}
      />

      <ProductStorageBatchesDialog
        storage={batchStorage}
        batches={batches}
        loading={loadingBatches}
        onClose={handleCloseBatches}
      />
    </main>
  )
}
