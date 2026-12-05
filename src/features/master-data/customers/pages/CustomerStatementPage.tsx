import { ArrowLeft, Download, FileSpreadsheet, Printer, RefreshCw } from "lucide-react"
import { useNavigate, useParams } from "@/lib/router"
import { formatLKR } from "../../../../shared/utils/formatters"
import { LoadingState } from "../../../../shared/ui/progress"
import { PrinterModal } from "../../../printer/components/PrinterModal"
import {
  useCustomerStatement,
  type StatementPreset,
} from "../hooks/useCustomerStatement"

const PRESET_TABS: Array<{ key: Exclude<StatementPreset, "custom">; label: string }> = [
  { key: "this_month", label: "This Month" },
  { key: "last_30", label: "Last 30 Days" },
  { key: "last_90", label: "Last 90 Days" },
  { key: "this_year", label: "This Year" },
  { key: "all_time", label: "All Time" },
]

export default function CustomerStatementPage() {
  const navigate = useNavigate()
  const { customerId: rawCustomerId } = useParams()
  const customerId = rawCustomerId ? Number(rawCustomerId) : null

  const {
    preset,
    fromDate,
    toDate,
    statement,
    loading,
    error,
    applyPreset,
    updateFromDate,
    updateToDate,
    refresh,
    isExportingCsv,
    handleExportCsv,
    isDownloadingPdf,
    handleDownloadPdf,
    isPrinting,
    handlePrint,
    isPrinterModalOpen,
    closePrinterModal,
  } = useCustomerStatement(customerId)

  const customer = statement?.customer
  const summary = statement?.summary
  const aging = statement?.aging

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Accounts Receivable &middot; Customer Statement</p>
            <h1>
              {customer ? `${customer.Name}` : "Customer Statement of Account"}
            </h1>
            <p className="hero-text">
              {customer
                ? `${customer.CustomerCode}${customer.Phone ? ` · ${customer.Phone}` : ""}${customer.Address ? ` · ${customer.Address}` : ""}`
                : "Chronological ledger of invoices, payments, credit notes, running balance, and aging summary."}
            </p>
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/master-data/customers")}
            >
              <ArrowLeft size={15} />
              <span>Customers</span>
            </button>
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
              disabled={!statement || isExportingCsv}
            >
              <FileSpreadsheet size={15} />
              <span>{isExportingCsv ? "Exporting..." : "Export CSV"}</span>
            </button>
            <button
              type="button"
              className="secondary-action"
              onClick={() => void handleDownloadPdf()}
              disabled={!statement || isDownloadingPdf}
            >
              <Download size={15} />
              <span>{isDownloadingPdf ? "Preparing..." : "Download PDF"}</span>
            </button>
            <button
              type="button"
              className="primary-action"
              onClick={() => void handlePrint()}
              disabled={!statement || isPrinting}
            >
              <Printer size={15} />
              <span>{isPrinting ? "Printing..." : "Print"}</span>
            </button>
          </div>
        </div>

        <div className="customer-stmt-filter-bar">
          <div className="filter-tabs" role="tablist" aria-label="Statement period preset">
            {PRESET_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={preset === tab.key}
                className={`filter-tab ${preset === tab.key ? "filter-tab-active" : ""}`}
                onClick={() => applyPreset(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="customer-stmt-dates">
            <label className="customer-stmt-date-field">
              <span className="ar-aging-asof-label">From</span>
              <input
                type="date"
                className="text-input"
                value={fromDate}
                max={toDate}
                onChange={(e) => {
                  if (e.target.value) updateFromDate(e.target.value)
                }}
              />
            </label>
            <label className="customer-stmt-date-field">
              <span className="ar-aging-asof-label">To</span>
              <input
                type="date"
                className="text-input"
                value={toDate}
                min={fromDate}
                onChange={(e) => {
                  if (e.target.value) updateToDate(e.target.value)
                }}
              />
            </label>
          </div>
        </div>
      </section>

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !statement ? <LoadingState message="Loading customer statement…" /> : null}

      {statement && customer && summary && aging ? (
        <>
          <section className="metrics-grid customer-stmt-kpi-grid">
            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Opening Balance</span>
                <span className="ar-aging-pct-tag">{statement.period.fromDate}</span>
              </div>
              <strong>{formatLKR(summary.openingBalance)}</strong>
              <p>Brought forward prior to statement start.</p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Invoiced (Debits)</span>
                <span className="ar-aging-pct-tag">{summary.transactionCount} entries</span>
              </div>
              <strong>{formatLKR(summary.totalDebits)}</strong>
              <p>Total billed within the statement period.</p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Payments &amp; Credits</span>
              </div>
              <strong className="text-success">{formatLKR(summary.totalCredits)}</strong>
              <p>Settled payments and credit notes in period.</p>
            </article>

            <article className="metric-card panel panel-strong customer-stmt-closing-card">
              <div className="report-card-top">
                <span className="metric-label">Closing Balance</span>
                {customer.CreditHold === 1 ? (
                  <span
                    className="status-badge status-cancelled"
                    title={customer.CreditHoldReason || "Credit Hold active"}
                  >
                    Credit Hold
                  </span>
                ) : (
                  <span className="ar-aging-pct-tag">{statement.period.toDate}</span>
                )}
              </div>
              <strong className={summary.closingBalance > 0.01 ? "text-danger" : "text-success"}>
                {formatLKR(summary.closingBalance)}
              </strong>
              <p>
                Limit:{" "}
                {customer.CreditLimit !== null ? formatLKR(customer.CreditLimit) : "Unlimited"} ·{" "}
                {customer.CreditPeriodDays > 0 ? `Net ${customer.CreditPeriodDays}d` : "Cash"}
                {summary.availableStoreCredit > 0.01
                  ? ` · Store Credit ${formatLKR(summary.availableStoreCredit)}`
                  : ""}
              </p>
            </article>
          </section>

          {statement.pendingCheques.length > 0 ? (
            <section className="panel customer-stmt-pending-banner">
              <div className="credit-health-banner-top">
                <span className="credit-health-title">
                  Pending Cheques In-Clearing ({summary.pendingChequeCount})
                </span>
                <span className="status-badge status-pending">
                  {formatLKR(summary.pendingChequeTotal)}
                </span>
              </div>
              <p className="credit-health-note">
                Uncleared cheques are listed below for reference and are not deducted from the statement balance until bank clearance.
              </p>
              <ul className="credit-health-issues">
                {statement.pendingCheques.map((chq) => (
                  <li key={chq.PaymentID}>
                    Cheque #{chq.ChequeNumber || chq.PaymentID}
                    {chq.BankName ? ` (${chq.BankName})` : ""} · Dated {chq.ChequeDate || chq.PaymentDate} ·{" "}
                    {chq.InvoiceNumber} · <strong>{formatLKR(chq.Amount)}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Account Ledger</p>
                <h2>
                  Statement Period: {statement.period.fromDate} to {statement.period.toDate}
                </h2>
              </div>
              <span className="table-count">
                {statement.transactions.length} transaction
                {statement.transactions.length === 1 ? "" : "s"}
              </span>
            </div>

            <div className="table-scroll table-scroll-wide">
              <table className="product-table customer-stmt-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Reference</th>
                    <th>Due Date</th>
                    <th>Description</th>
                    <th className="text-right">Debit</th>
                    <th className="text-right">Credit</th>
                    <th className="text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="customer-stmt-opening-row">
                    <td>{statement.period.fromDate}</td>
                    <td>
                      <span className="status-badge">Opening</span>
                    </td>
                    <td>—</td>
                    <td>—</td>
                    <td>Opening Balance Brought Forward</td>
                    <td className="text-right">—</td>
                    <td className="text-right">—</td>
                    <td className="text-right">
                      <strong>{formatLKR(summary.openingBalance)}</strong>
                    </td>
                  </tr>

                  {statement.transactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="ar-aging-empty-cell">
                        No invoices, payments, or credit notes recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    statement.transactions.map((tx) => (
                      <tr key={`${tx.Type}-${tx.LineNo}`}>
                        <td className="customer-stmt-nowrap">{tx.Date}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              tx.Type === "PAYMENT" || tx.Type === "CREDIT_NOTE"
                                ? "status-completed"
                                : "status-pending"
                            }`}
                          >
                            {tx.TypeLabel}
                          </span>
                        </td>
                        <td className="customer-stmt-nowrap">
                          {tx.InvoiceID ? (
                            <button
                              type="button"
                              className="customer-stmt-link-btn"
                              onClick={() => navigate(`/invoices/${tx.InvoiceID}`)}
                            >
                              {tx.Reference}
                            </button>
                          ) : (
                            tx.Reference
                          )}
                        </td>
                        <td className="customer-stmt-nowrap">{tx.DueDate || "—"}</td>
                        <td>{tx.Description}</td>
                        <td className="text-right customer-stmt-nowrap">
                          {tx.Debit > 0.005 ? formatLKR(tx.Debit) : "—"}
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          {tx.Credit > 0.005 ? (
                            <span className="text-success">{formatLKR(tx.Credit)}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          <strong>{formatLKR(tx.RunningBalance)}</strong>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="ar-aging-totals-row">
                    <th>{statement.period.toDate}</th>
                    <th colSpan={4}>Closing Balance &amp; Period Totals</th>
                    <th className="text-right">{formatLKR(summary.totalDebits)}</th>
                    <th className="text-right text-success">{formatLKR(summary.totalCredits)}</th>
                    <th className="text-right">{formatLKR(summary.closingBalance)}</th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <section className="panel customer-stmt-aging-panel">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Aging Breakdown</p>
                <h3>Open Invoice Aging Summary (As of {aging.asOfDate})</h3>
              </div>
              <button
                type="button"
                className="secondary-action table-action"
                onClick={() => navigate("/reports/ar-aging")}
              >
                Open Full AR Aging Report
              </button>
            </div>

            <div className="customer-stmt-aging-grid">
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">Current</span>
                <span className="credit-health-metric-value text-success">
                  {formatLKR(aging.current)}
                </span>
              </div>
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">1–30 Days</span>
                <span className="credit-health-metric-value text-warning">
                  {formatLKR(aging.days1To30)}
                </span>
              </div>
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">31–60 Days</span>
                <span className="credit-health-metric-value text-warning">
                  {formatLKR(aging.days31To60)}
                </span>
              </div>
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">61–90 Days</span>
                <span className="credit-health-metric-value text-danger">
                  {formatLKR(aging.days61To90)}
                </span>
              </div>
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">90+ Days</span>
                <span className="credit-health-metric-value text-danger">
                  {formatLKR(aging.days90Plus)}
                </span>
              </div>
              <div className="credit-health-metric">
                <span className="credit-health-metric-label">Total Open</span>
                <span className="credit-health-metric-value">
                  {formatLKR(aging.totalOpenInvoices)}
                </span>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <PrinterModal isOpen={isPrinterModalOpen} onClose={closePrinterModal} />
    </main>
  )
}
