import {
  ArrowLeft,
  CreditCard,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
} from "lucide-react"
import { useNavigate, useParams } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { formatLKR } from "../../../shared/utils/formatters"
import { LoadingState } from "../../../shared/ui/progress"
import { PrinterModal } from "../../printer/components/PrinterModal"
import {
  useSupplierStatement,
  type SupplierStatementPreset,
} from "../hooks/useSupplierStatement"

const PRESET_TABS: Array<{ key: Exclude<SupplierStatementPreset, "custom">; label: string }> = [
  { key: "this_month", label: "This Month" },
  { key: "last_30", label: "Last 30 Days" },
  { key: "last_90", label: "Last 90 Days" },
  { key: "this_year", label: "This Year" },
  { key: "all_time", label: "All Time" },
]

export default function SupplierStatementPage() {
  const navigate = useNavigate()
  const { supplierId: rawSupplierId } = useParams()
  const supplierId = rawSupplierId ? Number(rawSupplierId) : null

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
  } = useSupplierStatement(supplierId)

  const supplier = statement?.supplier
  const summary = statement?.summary
  const aging = statement?.aging

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Accounts Payable &middot; Supplier Statement</p>
            <h1>{supplier ? supplier.Name : "Supplier Payable Statement"}</h1>
            <p className="hero-text">
              {supplier
                ? `${supplier.SupplierCode}${supplier.Phone ? ` · ${supplier.Phone}` : ""}${supplier.Address ? ` · ${supplier.Address}` : ""} · Net ${supplier.CreditTermDays}d`
                : "Chronological AP ledger of supplier bills, cleared payments, debit notes, pending PDCs, and aging."}
            </p>
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/master-data/suppliers")}
            >
              <ArrowLeft size={15} />
              <span>Suppliers</span>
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
            {supplier ? (
              <PermissionGate permission="suppliers.manage">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() =>
                    navigate(`/supplier-payables/payments/new?supplierId=${supplier.SupplierID}`)
                  }
                >
                  <CreditCard size={15} />
                  <span>Record Payment</span>
                </button>
              </PermissionGate>
            ) : null}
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
            <label className="field-label">
              From
              <input
                type="date"
                className="text-input inq-date-input"
                value={fromDate}
                onChange={(e) => updateFromDate(e.target.value)}
              />
            </label>
            <label className="field-label">
              To
              <input
                type="date"
                className="text-input inq-date-input"
                value={toDate}
                onChange={(e) => updateToDate(e.target.value)}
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

      {loading && !statement ? <LoadingState message="Loading supplier statement…" /> : null}

      {statement && summary && aging ? (
        <>
          <section className="metrics-grid stock-ctrl-kpi-grid">
            <article className="metric-card panel">
              <span className="metric-label">Opening Balance ({statement.period.fromDate})</span>
              <strong>{formatLKR(summary.openingBalance)}</strong>
              <p>Payable balance brought forward.</p>
            </article>

            <article className="metric-card panel">
              <span className="metric-label">Billed in Period (+)</span>
              <strong>{formatLKR(summary.totalBilled)}</strong>
              <p>Supplier bills posted during period.</p>
            </article>

            <article className="metric-card panel">
              <span className="metric-label">Payments &amp; Credits (&minus;)</span>
              <strong className="text-success">{formatLKR(summary.totalSettled)}</strong>
              <p>Cleared payouts and applied debit notes.</p>
            </article>

            <article className="metric-card panel panel-strong">
              <span className="metric-label">Closing Payable ({statement.period.toDate})</span>
              <strong className={summary.closingBalance > 0 ? "text-danger" : ""}>
                {formatLKR(summary.closingBalance)}
              </strong>
              <p>
                Credit Line:{" "}
                {supplier?.CreditLimit !== null && supplier?.CreditLimit !== undefined
                  ? formatLKR(supplier.CreditLimit)
                  : "Unlimited"}
              </p>
            </article>
          </section>

          {summary.pendingChequeCount > 0 ? (
            <section className="panel customer-stmt-pending-banner">
              <strong>
                Pending Post-Dated Cheques ({summary.pendingChequeCount}):{" "}
                {formatLKR(summary.pendingChequeTotal)}
              </strong>
              <p className="credit-health-note">
                Net balance once pending PDCs clear: {formatLKR(summary.netBalanceAfterPendingCheques)}
              </p>
            </section>
          ) : null}

          <section className="panel customer-stmt-aging-panel">
            <div className="table-panel-header">
              <div>
                <p className="section-label">AP Aging Summary</p>
                <h2>Open Bills Aging (As of {aging.asOfDate})</h2>
              </div>
            </div>
            <div className="customer-stmt-aging-grid">
              <div className="credit-health-metric">
                <span className="metric-label">Current</span>
                <strong>{formatLKR(aging.current)}</strong>
              </div>
              <div className="credit-health-metric">
                <span className="metric-label">1–30 Days</span>
                <strong className={aging.days1To30 > 0 ? "text-danger" : ""}>
                  {formatLKR(aging.days1To30)}
                </strong>
              </div>
              <div className="credit-health-metric">
                <span className="metric-label">31–60 Days</span>
                <strong className={aging.days31To60 > 0 ? "text-danger" : ""}>
                  {formatLKR(aging.days31To60)}
                </strong>
              </div>
              <div className="credit-health-metric">
                <span className="metric-label">61–90 Days</span>
                <strong className={aging.days61To90 > 0 ? "text-danger" : ""}>
                  {formatLKR(aging.days61To90)}
                </strong>
              </div>
              <div className="credit-health-metric">
                <span className="metric-label">90+ Days</span>
                <strong className={aging.days90Plus > 0 ? "text-danger" : ""}>
                  {formatLKR(aging.days90Plus)}
                </strong>
              </div>
              <div className="credit-health-metric">
                <span className="metric-label">Total Open Bills</span>
                <strong>{formatLKR(aging.totalOpenBills)}</strong>
              </div>
            </div>
          </section>

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Chronological Ledger</p>
                <h2>
                  Payables Ledger ({statement.transactions.length} entries)
                </h2>
              </div>
            </div>
            <div className="table-scroll table-scroll-wide">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Reference</th>
                    <th>Due Date</th>
                    <th>Description</th>
                    <th className="text-right">Billed (+)</th>
                    <th className="text-right">Paid / Credit (&minus;)</th>
                    <th className="text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="ar-aging-totals-row">
                    <td className="customer-stmt-nowrap">{statement.period.fromDate}</td>
                    <td>Opening</td>
                    <td>—</td>
                    <td>—</td>
                    <td>Opening Balance Brought Forward</td>
                    <td className="text-right">—</td>
                    <td className="text-right">—</td>
                    <td className="text-right customer-stmt-nowrap">
                      <strong>{formatLKR(summary.openingBalance)}</strong>
                    </td>
                  </tr>
                  {statement.transactions.map((tx) => (
                    <tr
                      key={`${tx.Type}-${tx.SortId}-${tx.Date}`}
                      className={tx.BillID ? "ar-aging-row" : ""}
                      onClick={() => {
                        if (tx.BillID) navigate(`/supplier-payables/bills/${tx.BillID}`)
                      }}
                    >
                      <td className="customer-stmt-nowrap">{tx.Date}</td>
                      <td>
                        <span
                          className={
                            tx.Type === "BILL"
                              ? "status-badge"
                              : "status-badge status-completed"
                          }
                        >
                          {tx.TypeLabel}
                        </span>
                      </td>
                      <td className="customer-stmt-nowrap">
                        <strong>{tx.Reference}</strong>
                      </td>
                      <td className="customer-stmt-nowrap">{tx.DueDate || "—"}</td>
                      <td>{tx.Description}</td>
                      <td className="text-right customer-stmt-nowrap">
                        {tx.Billed > 0.005 ? formatLKR(tx.Billed) : "—"}
                      </td>
                      <td className="text-right customer-stmt-nowrap text-success">
                        {tx.Settled > 0.005 ? formatLKR(tx.Settled) : "—"}
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong>{formatLKR(tx.RunningBalance)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="ar-aging-totals-row">
                    <th className="customer-stmt-nowrap">{statement.period.toDate}</th>
                    <th colSpan={4}>Closing Balance &amp; Period Totals</th>
                    <th className="text-right customer-stmt-nowrap">
                      {formatLKR(summary.totalBilled)}
                    </th>
                    <th className="text-right customer-stmt-nowrap">
                      {formatLKR(summary.totalSettled)}
                    </th>
                    <th className="text-right customer-stmt-nowrap">
                      {formatLKR(summary.closingBalance)}
                    </th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {statement.pendingCheques.length > 0 ? (
            <section className="table-panel panel panel-strong">
              <div className="table-panel-header">
                <div>
                  <p className="section-label">Uncleared Instruments</p>
                  <h2>Pending Post-Dated Cheques ({statement.pendingCheques.length})</h2>
                </div>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => navigate("/supplier-payables/payments")}
                >
                  Open PDC Queue
                </button>
              </div>
              <div className="table-scroll table-scroll-wide">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>Payment #</th>
                      <th>Issue Date</th>
                      <th>Cheque #</th>
                      <th>Maturity Date</th>
                      <th>Bank</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.pendingCheques.map((chq) => (
                      <tr key={chq.PaymentID}>
                        <td className="customer-stmt-nowrap"><strong>{chq.PaymentNo}</strong></td>
                        <td className="customer-stmt-nowrap">{chq.PaymentDate}</td>
                        <td className="customer-stmt-nowrap">{chq.ChequeNumber}</td>
                        <td className="customer-stmt-nowrap">{chq.ChequeDate}</td>
                        <td>{chq.BankName || "—"}</td>
                        <td className="text-right customer-stmt-nowrap">
                          <strong>{formatLKR(chq.Amount)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      <PrinterModal isOpen={isPrinterModalOpen} onClose={closePrinterModal} />
    </main>
  )
}
