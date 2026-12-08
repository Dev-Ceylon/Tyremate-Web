import { CreditCard, Download, FilePlus2, Plus, RefreshCw, Search } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useSupplierBills, type BillStatusFilter } from "../hooks/useSupplierBills"
import type { SupplierBillCategory, SupplierBillStatus } from "../models/supplierPayables"

const STATUS_TABS: Array<{ key: BillStatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "UNPAID", label: "Unpaid" },
  { key: "PARTIALLY_PAID", label: "Partially Paid" },
  { key: "OVERDUE", label: "Overdue" },
  { key: "PAID", label: "Paid" },
  { key: "CANCELLED", label: "Cancelled" },
]

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

function billStatusBadgeClass(status: SupplierBillStatus, isOverdue: boolean): string {
  if (status === "PAID") return "status-badge status-completed"
  if (status === "CANCELLED") return "status-badge status-cancelled"
  if (isOverdue) return "status-badge status-cancelled"
  if (status === "PARTIALLY_PAID") return "status-badge status-pending"
  return "status-badge"
}

function billStatusLabel(status: SupplierBillStatus, isOverdue: boolean): string {
  if (isOverdue && (status === "UNPAID" || status === "PARTIALLY_PAID")) {
    return status === "PARTIALLY_PAID" ? "Overdue (Partial)" : "Overdue"
  }
  switch (status) {
    case "UNPAID":
      return "Unpaid"
    case "PARTIALLY_PAID":
      return "Partially Paid"
    case "PAID":
      return "Paid"
    case "CANCELLED":
      return "Cancelled"
  }
}

export default function SupplierBillsListPage() {
  const navigate = useNavigate()
  const today = getLocalToday()
  const {
    status,
    setStatus,
    category,
    setCategory,
    supplierId,
    setSupplierId,
    search,
    setSearch,
    bills,
    summary,
    unbilledGrns,
    suppliers,
    loading,
    error,
    refresh,
    isExporting,
    handleExportCsv,
  } = useSupplierBills()

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Supplier Procurement &middot; Accounts Payable</p>
            <h1>Supplier Bills (AP)</h1>
            <p className="hero-text">
              Track importer invoices against posted Goods Receipts (GRNs), monitor due dates, and settle open payables across partial payments and post-dated cheques.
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
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/payments")}
            >
              <CreditCard size={15} />
              <span>Payments &amp; PDCs</span>
            </button>
            <PermissionGate permission="suppliers.manage">
              <button
                type="button"
                className="primary-action"
                onClick={() => navigate("/supplier-payables/bills/new")}
              >
                <Plus size={15} />
                <span>New Supplier Bill</span>
              </button>
            </PermissionGate>
          </div>
        </div>
      </section>

      {summary ? (
        <section className="metrics-grid stock-ctrl-kpi-grid">
          <article className="metric-card panel panel-strong">
            <div className="report-card-top">
              <span className="metric-label">Open Payables</span>
              <span className="status-badge">
                {summary.unpaidCount + summary.partiallyPaidCount} open
              </span>
            </div>
            <strong>{formatLKR(summary.totalOpenPayable)}</strong>
            <p>{summary.paidCount} paid &middot; {summary.cancelledCount} cancelled</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Overdue Payables</span>
              {summary.overdueCount > 0 ? (
                <span className="status-badge status-cancelled">{summary.overdueCount} bills</span>
              ) : null}
            </div>
            <strong className={summary.totalOverduePayable > 0 ? "text-danger" : ""}>
              {formatLKR(summary.totalOverduePayable)}
            </strong>
            <p>
              {summary.overdueCount > 0
                ? "Past supplier due date — prioritize settlement."
                : "No overdue supplier bills."}
            </p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Unbilled Posted GRNs</span>
              {summary.unbilledGrnCount > 0 ? (
                <span className="status-badge status-pending">Action needed</span>
              ) : null}
            </div>
            <strong>{summary.unbilledGrnCount}</strong>
            <p>Posted goods receipts ready to convert into supplier bills.</p>
          </article>

          <article className="metric-card panel">
            <div className="report-card-top">
              <span className="metric-label">Pending PDC Cheques</span>
            </div>
            <strong>{formatLKR(summary.totalPendingCheques)}</strong>
            <p>Post-dated cheques issued and awaiting bank clearance.</p>
          </article>
        </section>
      ) : null}

      {unbilledGrns.length > 0 ? (
        <PermissionGate permission="suppliers.manage">
          <section className="panel ap-unbilled-banner">
            <div className="table-panel-header ap-unbilled-header">
              <div>
                <p className="section-label">Unbilled Goods Receipts ({unbilledGrns.length})</p>
                <h3>Posted GRNs Ready for Supplier Billing</h3>
              </div>
              <button
                type="button"
                className="secondary-action"
                onClick={() => navigate("/supplier-payables/bills/new?mode=grn")}
              >
                <FilePlus2 size={15} />
                <span>Bill a GRN</span>
              </button>
            </div>
            <div className="ap-unbilled-chips">
              {unbilledGrns.slice(0, 6).map((grn) => (
                <button
                  key={grn.GoodsReceiptID}
                  type="button"
                  className="secondary-action ap-unbilled-chip"
                  onClick={() =>
                    navigate(`/supplier-payables/bills/new?mode=grn&grnId=${grn.GoodsReceiptID}`)
                  }
                >
                  <strong>{grn.GRNNumber}</strong>
                  <span>{grn.SupplierName}</span>
                  <span className="ar-customer-meta">
                    {grn.TotalAcceptedQty} units &middot; {formatLKR(grn.EstimatedAmount)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </PermissionGate>
      ) : null}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header ar-aging-table-header">
          <div>
            <p className="section-label">Payables Register</p>
            <h2>
              Supplier Bills ({bills.length})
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
                placeholder="Search Bill #, Inv #, GRN #, supplier..."
                aria-label="Search supplier bills"
              />
            </div>

            <select
              className="text-input stock-ctrl-filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as "all" | SupplierBillCategory)}
              aria-label="Filter by category"
            >
              <option value="all">All Categories</option>
              <option value="tyre">Tyres</option>
              <option value="battery">Batteries</option>
              <option value="general">General / Freight</option>
            </select>

            <select
              className="text-input stock-ctrl-filter-select"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : "")}
              aria-label="Filter by supplier"
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.SupplierID} value={s.SupplierID}>
                  {s.SupplierCode} — {s.Name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-tabs ar-aging-bucket-tabs" role="tablist" aria-label="Bill status filter">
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
        {loading && bills.length === 0 ? <LoadingState message="Loading supplier bills…" /> : null}

        {!loading || bills.length > 0 ? (
          <div className="table-scroll table-scroll-wide">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Supplier</th>
                  <th>Inv / GRN</th>
                  <th>Bill Date</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Paid / PDC</th>
                  <th className="text-right">Balance Due</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="ar-aging-empty-cell">
                      No supplier bills match the current filters.
                    </td>
                  </tr>
                ) : (
                  bills.map((bill) => {
                    const isOverdue =
                      (bill.Status === "UNPAID" || bill.Status === "PARTIALLY_PAID") &&
                      bill.DueDate < today &&
                      bill.BalanceDue > 0
                    return (
                      <tr
                        key={bill.ID}
                        className="ar-aging-row"
                        onClick={() => navigate(`/supplier-payables/bills/${bill.ID}`)}
                      >
                        <td className="customer-stmt-nowrap">
                          <strong>{bill.BillNo}</strong>
                        </td>
                        <td>
                          <div className="stock-ctrl-route-cell">
                            <span className="stock-ctrl-route-main">{bill.SupplierName}</span>
                            <span className="ar-customer-meta">{bill.SupplierCode}</span>
                          </div>
                        </td>
                        <td>
                          <div className="stock-ctrl-route-cell">
                            <span>{bill.SupplierInvoiceNo || "—"}</span>
                            <span className="ar-customer-meta">
                              {bill.GRNNumber ? bill.GRNNumber : bill.Category}
                            </span>
                          </div>
                        </td>
                        <td className="customer-stmt-nowrap">{bill.BillDate}</td>
                        <td className="customer-stmt-nowrap">
                          <span className={isOverdue ? "text-danger" : ""}>{bill.DueDate}</span>
                        </td>
                        <td>
                          <span className={billStatusBadgeClass(bill.Status, isOverdue)}>
                            {billStatusLabel(bill.Status, isOverdue)}
                          </span>
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          {formatLKR(bill.TotalAmount)}
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          <div>{formatLKR(bill.ClearedPaidAmount + bill.DebitNoteAmount)}</div>
                          {bill.PendingChequeAmount > 0 ? (
                            <div className="ar-customer-meta">
                              PDC: {formatLKR(bill.PendingChequeAmount)}
                            </div>
                          ) : null}
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          <strong className={isOverdue ? "text-danger" : ""}>
                            {formatLKR(bill.BalanceDue)}
                          </strong>
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="secondary-action table-action"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/supplier-payables/bills/${bill.ID}`)
                            }}
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </main>
  )
}
