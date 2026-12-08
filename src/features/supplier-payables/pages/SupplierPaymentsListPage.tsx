import { useState } from "react"
import { CheckCircle2, Download, FileText, Plus, RefreshCw, Search, XCircle } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useSupplierPayments } from "../hooks/useSupplierPayments"
import {
  SUPPLIER_PAYMENT_METHOD_LABELS,
  type SupplierPaymentMethod,
  type SupplierPaymentRecord,
  type SupplierPaymentStatus,
} from "../models/supplierPayables"

const STATUS_TABS: Array<{ key: SupplierPaymentStatus | "all"; label: string }> = [
  { key: "all", label: "All" },
  { key: "PENDING", label: "Pending PDCs" },
  { key: "CLEARED", label: "Cleared" },
  { key: "BOUNCED", label: "Bounced" },
  { key: "CANCELLED", label: "Cancelled" },
]

function statusBadgeClass(status: SupplierPaymentStatus): string {
  switch (status) {
    case "CLEARED":
      return "status-badge status-completed"
    case "PENDING":
      return "status-badge status-pending"
    case "BOUNCED":
    case "CANCELLED":
      return "status-badge status-cancelled"
  }
}

export default function SupplierPaymentsListPage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("suppliers.manage")
  const canApprove = hasPermission("violations.approve")

  const {
    status,
    setStatus,
    paymentMethod,
    setPaymentMethod,
    supplierId,
    setSupplierId,
    search,
    setSearch,
    payments,
    suppliers,
    stats,
    loading,
    submitting,
    error,
    refresh,
    handleClearCheque,
    handleBounceOrCancel,
    isExporting,
    handleExportCsv,
  } = useSupplierPayments()

  const [reversingTarget, setReversingTarget] = useState<{
    payment: SupplierPaymentRecord
    targetStatus: "BOUNCED" | "CANCELLED"
  } | null>(null)
  const [reverseReason, setReverseReason] = useState("")

  const submitReverse = async () => {
    if (!reversingTarget) return
    const ok = await handleBounceOrCancel(
      reversingTarget.payment.ID,
      reversingTarget.targetStatus,
      reverseReason.trim(),
    )
    if (ok) {
      setReversingTarget(null)
      setReverseReason("")
    }
  }

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Supplier Procurement &middot; Settlements &amp; PDC Queue</p>
            <h1>Supplier Payments &amp; Post-Dated Cheques</h1>
            <p className="hero-text">
              Manage cash, bank transfers, and outgoing supplier cheques. Clear matured PDCs or record bounced cheques with automatic bill reopening.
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
              onClick={() => navigate("/supplier-payables/bills")}
            >
              <FileText size={15} />
              <span>Supplier Bills</span>
            </button>
            <PermissionGate permission="suppliers.manage">
              <button
                type="button"
                className="primary-action"
                onClick={() => navigate("/supplier-payables/payments/new")}
              >
                <Plus size={15} />
                <span>Record Payment</span>
              </button>
            </PermissionGate>
          </div>
        </div>
      </section>

      <section className="metrics-grid stock-ctrl-kpi-grid">
        <article className="metric-card panel panel-strong">
          <div className="report-card-top">
            <span className="metric-label">Pending PDC Cheques</span>
            <span className="status-badge status-pending">{stats.pendingPdcCount} PDC</span>
          </div>
          <strong>{formatLKR(stats.pendingPdcTotal)}</strong>
          <p>Issued cheques awaiting bank clearance date.</p>
        </article>

        <article className="metric-card panel">
          <div className="report-card-top">
            <span className="metric-label">Cleared Payouts</span>
          </div>
          <strong className="text-success">{formatLKR(stats.clearedTotal)}</strong>
          <p>{stats.clearedCount} settled payment(s) in current view.</p>
        </article>

        <article className="metric-card panel">
          <div className="report-card-top">
            <span className="metric-label">Bounced / Cancelled</span>
          </div>
          <strong className={stats.reversedCount > 0 ? "text-danger" : ""}>
            {stats.reversedCount}
          </strong>
          <p>Reversed settlements with reopened bill balances.</p>
        </article>

        <article className="metric-card panel">
          <div className="report-card-top">
            <span className="metric-label">Total Payments</span>
          </div>
          <strong>{stats.totalCount}</strong>
          <p>Matching current register filters.</p>
        </article>
      </section>

      {reversingTarget && canApprove ? (
        <section className="panel stock-ctrl-action-panel">
          <h3>
            {reversingTarget.targetStatus === "BOUNCED"
              ? `Mark Cheque ${reversingTarget.payment.PaymentNo} as Bounced`
              : `Cancel Payment ${reversingTarget.payment.PaymentNo}`}
          </h3>
          <p className="secondary-text">
            {reversingTarget.payment.SupplierName} &middot;{" "}
            {formatLKR(reversingTarget.payment.Amount)} — affected supplier bills will automatically reopen.
          </p>
          <label className="field-label">
            Reason *
            <input
              type="text"
              className="text-input"
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="Required (min 3 characters, e.g. Cheque returned by bank)"
              disabled={submitting}
            />
          </label>
          <div className="header-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => {
                setReversingTarget(null)
                setReverseReason("")
              }}
              disabled={submitting}
            >
              Close
            </button>
            <button
              type="button"
              className="danger-action"
              onClick={() => void submitReverse()}
              disabled={submitting || reverseReason.trim().length < 3}
            >
              {submitting ? "Updating..." : "Confirm Reversal"}
            </button>
          </div>
        </section>
      ) : null}

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header ar-aging-table-header">
          <div>
            <p className="section-label">Payment Register</p>
            <h2>
              Supplier Payments ({payments.length})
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
                placeholder="Search Payment #, cheque #, ref, supplier..."
                aria-label="Search supplier payments"
              />
            </div>

            <select
              className="text-input stock-ctrl-filter-select"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as "all" | SupplierPaymentMethod)
              }
              aria-label="Filter by payment method"
            >
              <option value="all">All Methods</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
              <option value="CHEQUE">Cheque / PDC</option>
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

        <div className="filter-tabs ar-aging-bucket-tabs" role="tablist" aria-label="Payment status filter">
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
        {loading && payments.length === 0 ? <LoadingState message="Loading supplier payments…" /> : null}

        {!loading || payments.length > 0 ? (
          <div className="table-scroll table-scroll-wide">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Payment #</th>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Method &amp; Instrument</th>
                  <th>Status</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Allocated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="ar-aging-empty-cell">
                      No supplier payments match the current filters.
                    </td>
                  </tr>
                ) : (
                  payments.map((pay) => (
                    <tr key={pay.ID}>
                      <td className="customer-stmt-nowrap">
                        <strong>{pay.PaymentNo}</strong>
                      </td>
                      <td className="customer-stmt-nowrap">{pay.PaymentDate}</td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span className="stock-ctrl-route-main">{pay.SupplierName}</span>
                          <span className="ar-customer-meta">{pay.SupplierCode}</span>
                        </div>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span>{SUPPLIER_PAYMENT_METHOD_LABELS[pay.PaymentMethod] || pay.PaymentMethod}</span>
                          <span className="ar-customer-meta">
                            {pay.ChequeNumber
                              ? `Chq #${pay.ChequeNumber} · Due ${pay.ChequeDate || "—"}`
                              : pay.ReferenceNo
                                ? `Ref: ${pay.ReferenceNo}`
                                : pay.BankName || pay.AccountBankName || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={statusBadgeClass(pay.Status)}>{pay.Status}</span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong>{formatLKR(pay.Amount)}</strong>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <div>{formatLKR(pay.AllocatedAmount)}</div>
                        <div className="ar-customer-meta">
                          {pay.AllocationCount} bill{pay.AllocationCount === 1 ? "" : "s"}
                        </div>
                      </td>
                      <td className="text-right">
                        <div className="ap-row-actions">
                          {pay.Status === "PENDING" && canManage ? (
                            <button
                              type="button"
                              className="secondary-action table-action"
                              onClick={() => void handleClearCheque(pay.ID)}
                              disabled={submitting}
                            >
                              <CheckCircle2 size={14} />
                              <span>Clear</span>
                            </button>
                          ) : null}
                          {(pay.Status === "PENDING" || pay.Status === "CLEARED") && canApprove ? (
                            <button
                              type="button"
                              className="secondary-action table-action"
                              onClick={() => {
                                setReverseReason("")
                                setReversingTarget({
                                  payment: pay,
                                  targetStatus:
                                    pay.PaymentMethod === "CHEQUE" ? "BOUNCED" : "CANCELLED",
                                })
                              }}
                              disabled={submitting}
                            >
                              <XCircle size={14} />
                              <span>{pay.PaymentMethod === "CHEQUE" ? "Bounce" : "Cancel"}</span>
                            </button>
                          ) : null}
                        </div>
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
