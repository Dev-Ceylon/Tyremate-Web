import { Download, Plus, RefreshCw, Search } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useStockAdjustments } from "../hooks/useStockAdjustments"
import {
  STOCK_ADJUSTMENT_REASON_LABELS,
  type StockAdjustmentReasonCode,
  type StockAdjustmentStatus,
} from "../models/stockAdjustment"

const STATUS_TABS: Array<{ key: StockAdjustmentStatus | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "PENDING", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
]

const REASON_OPTIONS = Object.entries(STOCK_ADJUSTMENT_REASON_LABELS) as Array<
  [StockAdjustmentReasonCode, string]
>

function statusBadgeClass(status: StockAdjustmentStatus): string {
  switch (status) {
    case "APPROVED":
      return "status-badge status-completed"
    case "PENDING":
      return "status-badge status-pending"
    case "REJECTED":
      return "status-badge status-cancelled"
    default:
      return "status-badge"
  }
}

function statusLabel(status: StockAdjustmentStatus): string {
  switch (status) {
    case "PENDING":
      return "Pending"
    case "APPROVED":
      return "Approved"
    case "REJECTED":
      return "Rejected"
  }
}

function formatSignedQty(delta: number): string {
  if (delta > 0) return `+${delta}`
  return String(delta)
}

function formatSignedLKR(value: number): string {
  if (value > 0) return `+${formatLKR(value)}`
  if (value < 0) return `-${formatLKR(Math.abs(value))}`
  return formatLKR(0)
}

export default function StockAdjustmentListPage() {
  const navigate = useNavigate()
  const {
    category,
    setCategory,
    status,
    setStatus,
    reasonCode,
    setReasonCode,
    branchId,
    setBranchId,
    search,
    setSearch,
    adjustments,
    summary,
    branches,
    loading,
    error,
    refresh,
    isExporting,
    handleExportCsv,
  } = useStockAdjustments()

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Inventory Control &middot; Audited Variance &amp; Write-Offs</p>
            <h1>Stock Adjustments</h1>
            <p className="hero-text">
              Record physical stock-take counts, damaged goods, expired batteries, and found inventory with maker-checker approval and full LKR valuation traceability.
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
                onClick={() => navigate("/stock-adjustments/new")}
              >
                <Plus size={15} />
                <span>New Stock Adjustment</span>
              </button>
            </PermissionGate>
          </div>
        </div>
      </section>

      {summary ? (
        <section className="metrics-grid stock-ctrl-kpi-grid">
          <article className="metric-card panel panel-strong">
            <div className="report-card-top">
              <span className="metric-label">Pending Approval</span>
              <span className="status-badge status-pending">Maker-Checker</span>
            </div>
            <strong>{summary.pendingCount}</strong>
            <p>
              {summary.pendingCount > 0
                ? "Awaiting Manager or Admin sign-off before stock changes."
                : "No pending adjustments in queue."}
            </p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Approved Shrinkage</span>
            </div>
            <strong className={summary.approvedShrinkageValue > 0 ? "text-danger" : ""}>
              {summary.approvedShrinkageValue > 0
                ? `-${formatLKR(summary.approvedShrinkageValue)}`
                : formatLKR(0)}
            </strong>
            <p>Total write-offs from damage, expiry, loss, or count shortages.</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Approved Gain / Found</span>
            </div>
            <strong className={summary.approvedGainValue > 0 ? "text-success" : ""}>
              {summary.approvedGainValue > 0
                ? `+${formatLKR(summary.approvedGainValue)}`
                : formatLKR(0)}
            </strong>
            <p>Total positive stock additions from stock-take surplus or found lots.</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Net Valuation Impact</span>
            </div>
            <strong
              className={
                summary.netApprovedImpact < 0
                  ? "text-danger"
                  : summary.netApprovedImpact > 0
                    ? "text-success"
                    : ""
              }
            >
              {formatSignedLKR(summary.netApprovedImpact)}
            </strong>
            <p>
              {summary.approvedCount} approved &middot; {summary.rejectedCount} rejected &middot;{" "}
              {summary.totalCount} total
            </p>
          </article>
        </section>
      ) : null}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header ar-aging-table-header">
          <div>
            <p className="section-label">Adjustment Register</p>
            <h2>
              Stock Adjustment Vouchers ({adjustments.length})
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
                placeholder="Search ADJ #, reference, branch, notes..."
                aria-label="Search stock adjustments"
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
              value={reasonCode}
              onChange={(e) =>
                setReasonCode(e.target.value as "all" | StockAdjustmentReasonCode)
              }
              aria-label="Filter by reason"
            >
              <option value="all">All Reasons</option>
              {REASON_OPTIONS.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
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

        <div className="filter-tabs ar-aging-bucket-tabs" role="tablist" aria-label="Adjustment status filter">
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
        {loading && adjustments.length === 0 ? <LoadingState message="Loading stock adjustments…" /> : null}

        {!loading || adjustments.length > 0 ? (
          <div className="table-scroll table-scroll-wide">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Adjustment #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Branch &amp; Location</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th className="text-right">Net Qty</th>
                  <th className="text-right">Value Impact</th>
                  <th>Requested / Reviewed</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {adjustments.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="ar-aging-empty-cell">
                      No stock adjustments match the current filters.
                    </td>
                  </tr>
                ) : (
                  adjustments.map((adj) => (
                    <tr
                      key={adj.ID}
                      className="ar-aging-row"
                      onClick={() => navigate(`/stock-adjustments/${adj.ID}`)}
                    >
                      <td className="customer-stmt-nowrap">
                        <strong>{adj.AdjustmentNo}</strong>
                      </td>
                      <td className="customer-stmt-nowrap">{adj.AdjustmentDate}</td>
                      <td>
                        <span className="status-badge">
                          {adj.Category === "battery" ? "Batteries" : "Tyres"}
                        </span>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span className="stock-ctrl-route-main">{adj.BranchName}</span>
                          <span className="ar-customer-meta">
                            {adj.LocationCode ? `${adj.LocationCode} · ` : ""}
                            {adj.LocationName || "-"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span>{STOCK_ADJUSTMENT_REASON_LABELS[adj.ReasonCode] || adj.ReasonCode}</span>
                          {adj.ReferenceNo ? (
                            <span className="ar-customer-meta">Ref: {adj.ReferenceNo}</span>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <span className={statusBadgeClass(adj.Status)}>
                          {statusLabel(adj.Status)}
                        </span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong
                          className={
                            adj.NetQtyDelta < 0
                              ? "text-danger"
                              : adj.NetQtyDelta > 0
                                ? "text-success"
                                : ""
                          }
                        >
                          {formatSignedQty(adj.NetQtyDelta)}
                        </strong>
                        <span className="ar-customer-meta"> ({adj.LineCount} ln)</span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong
                          className={
                            adj.TotalValueImpact < 0
                              ? "text-danger"
                              : adj.TotalValueImpact > 0
                                ? "text-success"
                                : ""
                          }
                        >
                          {formatSignedLKR(adj.TotalValueImpact)}
                        </strong>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span>By {adj.RequestedBy || "System"}</span>
                          {adj.ApprovedBy ? (
                            <span className="ar-customer-meta">
                              {adj.Status === "REJECTED" ? "Rejected" : "Approved"} by {adj.ApprovedBy}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/stock-adjustments/${adj.ID}`)
                          }}
                        >
                          {adj.Status === "PENDING" ? "Review" : "Open"}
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
