"use client"
import { Link, Navigate } from "@/lib/router"
import { UnifiedProductSearchSelect } from "../../../shared/components/UnifiedProductSearchSelect"
import { useUnifiedProductStoragePage } from "../hooks/useUnifiedProductStoragePage"

export default function UnifiedProductStoragePage() {
  const {
    canView,
    canManage,
    productTypes,
    branches,
    locations,
    selectedBranchId,
    selectedLocationId,
    selectedTypeId,
    searchInput,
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
    handleTypeChange,
    handleSearchChange,
    handleOpenStockIn,
    handleCloseStockIn,
    handleSubmitStockIn,
    handleOpenBatches,
    handleCloseBatches,
    handlePrevPage,
    handleNextPage,
  } = useUnifiedProductStoragePage()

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

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header flex-wrap gap-3">
          <div>
            <p className="section-label">Location Stock</p>
            <h2>{total} Stock Records</h2>
          </div>

          <div className="d-flex flex-wrap gap-2 align-items-center">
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

            <select
              className="form-select tm-filter-select-md"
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

            <input
              type="search"
              className="form-control tm-filter-search-input"
              placeholder="Search product..."
              value={searchInput}
              onChange={handleSearchChange}
            />
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Type</th>
                <th>Branch</th>
                <th>Location</th>
                <th className="text-end">On Hand</th>
                <th className="text-end">Reserved</th>
                <th className="text-end">Available</th>
                <th>Batches</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    Loading storage records...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-4">
                    No stock records found.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.Id}>
                    <td>
                      <strong>{row.ProductCode}</strong> — {row.ProductName}
                    </td>
                    <td>{row.ProductTypeName}</td>
                    <td>{row.BranchName}</td>
                    <td>
                      {row.LocationName} ({row.LocationCode})
                    </td>
                    <td className="text-end">{row.Quantity}</td>
                    <td className="text-end">{row.ReservedQuantity}</td>
                    <td className="text-end">{row.AvailableQuantity}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => handleOpenBatches(row)}
                      >
                        View Batches
                      </button>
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

      {isStockInOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card panel tm-modal-card-md">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Receive Stock</p>
                <h2>Unified Stock In</h2>
              </div>
              <button type="button" className="ghost-link" onClick={handleCloseStockIn} disabled={savingStockIn}>
                Close
              </button>
            </div>
            <form onSubmit={handleSubmitStockIn}>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">Product *</label>
                  <UnifiedProductSearchSelect
                    value={stockInProduct}
                    onSelect={setStockInProduct}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Location *</label>
                  <select
                    className="form-select"
                    value={stockInLocationId}
                    onChange={(e) => setStockInLocationId(Number(e.target.value))}
                    required
                  >
                    {locations.map((loc) => (
                      <option key={loc.Id} value={loc.Id}>
                        {loc.LocationName} ({loc.LocationCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    value={stockInQty}
                    onChange={(e) => setStockInQty(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label">Unit Cost</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={stockInUnitCost}
                    onChange={(e) => setStockInUnitCost(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Batch Code</label>
                  <input
                    type="text"
                    className="form-control"
                    value={stockInBatchCode}
                    onChange={(e) => setStockInBatchCode(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">DOT / Serial</label>
                  <input
                    type="text"
                    className="form-control"
                    value={stockInDotOrSerial}
                    onChange={(e) => setStockInDotOrSerial(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Expiry Date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={stockInExpiryDate}
                    onChange={(e) => setStockInExpiryDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="secondary-action" onClick={handleCloseStockIn} disabled={savingStockIn}>
                  Cancel
                </button>
                <button type="submit" className="primary-action" disabled={savingStockIn || !stockInProduct}>
                  {savingStockIn ? "Saving..." : "Save Stock In"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {batchStorage && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card panel tm-modal-card-md">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Batches</p>
                <h2>
                  {batchStorage.ProductCode} — {batchStorage.LocationName}
                </h2>
              </div>
              <button type="button" className="ghost-link" onClick={handleCloseBatches}>
                Close
              </button>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Batch Code</th>
                    <th>DOT / Serial</th>
                    <th>Expiry</th>
                    <th>Last Recharged</th>
                    <th className="text-end">Qty</th>
                    <th className="text-end">Unit Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingBatches ? (
                    <tr>
                      <td colSpan={6} className="text-center py-3">
                        Loading batches...
                      </td>
                    </tr>
                  ) : batches.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-3">
                        No active batches.
                      </td>
                    </tr>
                  ) : (
                    batches.map((b) => (
                      <tr key={b.Id}>
                        <td>{b.BatchCode || `#${b.Id}`}</td>
                        <td>{b.DotOrSerial || "-"}</td>
                        <td>{b.ExpiryDate || "-"}</td>
                        <td>{b.LastRechargedDate || "-"}</td>
                        <td className="text-end">{b.Quantity}</td>
                        <td className="text-end">{Number(b.UnitCost || 0).toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
