import { ArrowRight, Download, Plus, RefreshCw, Search } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useStockTransfers } from "../hooks/useStockTransfers"
import type { StockTransferStatus } from "../models/stockTransfer"

const STATUS_TABS: Array<{ key: StockTransferStatus | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "IN_TRANSIT", label: "In Transit" },
  { key: "RECEIVED", label: "Received" },
  { key: "PARTIAL_RECEIVED", label: "Partial" },
  { key: "CANCELLED", label: "Cancelled" },
]

function statusBadgeClass(status: StockTransferStatus): string {
  switch (status) {
    case "RECEIVED":
      return "status-badge status-completed"
    case "IN_TRANSIT":
    case "PARTIAL_RECEIVED":
      return "status-badge status-pending"
    case "CANCELLED":
      return "status-badge status-cancelled"
    case "DRAFT":
    default:
      return "status-badge"
  }
}

function statusLabel(status: StockTransferStatus): string {
  switch (status) {
    case "DRAFT":
      return "Draft"
    case "IN_TRANSIT":
      return "In Transit"
    case "RECEIVED":
      return "Received"
    case "PARTIAL_RECEIVED":
      return "Partial Received"
    case "CANCELLED":
      return "Cancelled"
  }
}

export default function StockTransferListPage() {
  const navigate = useNavigate()
  const {
    category,
    setCategory,
    status,
    setStatus,
    branchId,
    setBranchId,
    search,
    setSearch,
    transfers,
    summary,
    branches,
    loading,
    error,
    refresh,
    isExporting,
    handleExportCsv,
  } = useStockTransfers()

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Inventory Control &middot; Inter-Branch Movements</p>
            <h1>Stock Transfers (STN)</h1>
            <p className="hero-text">
              Move tyres and batteries between branches with lot-level DOT/Batch traceability, in-transit tracking, and formal receive confirmation.
            </p>
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => void refresh()}
              disabled={loading}
            >
              <RefreshCw size={15} className={loading ? "spin-icon" : ""} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="secondary-action"
              onClick={() => void handleExportCsv()}
              disabled={isExporting}
            >
              <Download size={15} />
              <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
            </button>
            <PermissionGate permission="inventory.manage">
              <button
                type="button"
                className="primary-action"
                onClick={() => navigate("/stock-transfers/new")}
              >
                <Plus size={15} />
                <span>New Stock Transfer</span>
              </button>
            </PermissionGate>
          </div>
        </div>
      </section>

      {summary ? (
        <section className="metrics-grid stock-ctrl-kpi-grid">
          <article className="metric-card panel panel-strong">
            <div className="report-card-top">
              <span className="metric-label">In Transit</span>
              <span className="status-badge status-pending">{summary.inTransitCount} STN</span>
            </div>
            <strong>{summary.inTransitUnits} units</strong>
            <p>Est. value {formatLKR(summary.inTransitValue)} currently en route.</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Draft Transfers</span>
            </div>
            <strong>{summary.draftCount}</strong>
            <p>Prepared transfers awaiting warehouse dispatch.</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Completed / Received</span>
            </div>
            <strong className="text-success">{summary.receivedCount}</strong>
            <p>
              {summary.partialReceivedCount > 0
                ? `${summary.partialReceivedCount} with transit shortage variance.`
                : "All received transfers reconciled cleanly."}
            </p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Total Transfers</span>
            </div>
            <strong>{summary.totalCount}</strong>
            <p>{summary.cancelledCount} cancelled.</p>
          </article>
        </section>
      ) : null}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header ar-aging-table-header">
          <div>
            <p className="section-label">Transfer Register</p>
            <h2>
              Stock Transfer Notes ({transfers.length})
              {loading ? " · Updating…" : ""}
            </h2>
          </div>

          <div className="ar-aging-toolbar">
            <div className="ar-aging-search-wrap">
              <Search size={15} className="ar-aging-search-icon" aria-hidden="true" />
              <input
                type="search"
                className="text-input ar-aging-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search STN #, branch, vehicle, driver..."
                aria-label="Search stock transfers"
              />
            </div>

            <select
              className="text-input stock-ctrl-filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as "all" | "tyre" | "battery")}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              <option value="tyre">Tyres</option>
              <option value="battery">Batteries</option>
            </select>

            <select
              className="text-input stock-ctrl-filter-select"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value ? Number(e.target.value) : "")}
              aria-label="Filter by branch"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BranchName}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-tabs ar-aging-bucket-tabs" role="tablist" aria-label="Transfer status filter">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={status === tab.key}
              className={`filter-tab ${status === tab.key ? "filter-tab-active" : ""}`}
              onClick={() => setStatus(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error ? <p className="hero-text text-danger">{error}</p> : null}
        {loading && transfers.length === 0 ? <LoadingState message="Loading stock transfers…" /> : null}

        {!loading || transfers.length > 0 ? (
          <div className="table-scroll table-scroll-wide">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Transfer #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Route (From &rarr; To)</th>
                  <th>Status</th>
                  <th className="text-right">Dispatched</th>
                  <th className="text-right">Received</th>
                  <th className="text-right">Est. Value</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {transfers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="ar-aging-empty-cell">
                      No stock transfers match the current filters.
                    </td>
                  </tr>
                ) : (
                  transfers.map((tr) => (
                    <tr
                      key={tr.ID}
                      className="ar-aging-row"
                      onClick={() => navigate(`/stock-transfers/${tr.ID}`)}
                    >
                      <td className="customer-stmt-nowrap">
                        <strong>{tr.TransferNo}</strong>
                      </td>
                      <td className="customer-stmt-nowrap">{tr.TransferDate}</td>
                      <td>
                        <span className="status-badge">
                          {tr.Category === "battery" ? "Batteries" : "Tyres"}
                        </span>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span className="stock-ctrl-route-main">
                            {tr.FromBranchName} <ArrowRight size={12} aria-hidden="true" /> {tr.ToBranchName}
                          </span>
                          <span className="ar-customer-meta">
                            {tr.FromLocationName || "-"} &rarr; {tr.ToLocationName || "-"}
                            {tr.VehicleNo ? ` · ${tr.VehicleNo}` : ""}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={statusBadgeClass(tr.Status)}>
                          {statusLabel(tr.Status)}
                        </span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {tr.TotalDispatchedQty || tr.TotalRequestedQty}
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {tr.TotalReceivedQty}
                        {tr.TotalVarianceQty > 0 ? (
                          <span className="text-danger"> (-{tr.TotalVarianceQty})</span>
                        ) : null}
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {formatLKR(tr.TotalValue)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/stock-transfers/${tr.ID}`)
                          }}
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </main>
  )
}
