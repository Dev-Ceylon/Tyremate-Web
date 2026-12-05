import React, { Fragment, useState } from "react"
import { ChevronDown, ChevronRight, ExternalLink, Search } from "lucide-react"
import { useNavigate } from "@/lib/router"
import { formatLKR } from "../../../../shared/utils/formatters"
import type {
  ArAgingBucketFilter,
  ArAgingBucketKey,
  ArAgingCustomerRow,
  ArAgingSortColumn,
  ArAgingSummary,
} from "../models/arAgingReport"

interface ArAgingCustomerTableProps {
  customers: ArAgingCustomerRow[]
  filteredSummary: ArAgingSummary
  search: string
  bucket: ArAgingBucketFilter
  onlyOverdue: boolean
  onlyCreditHold: boolean
  sortBy: ArAgingSortColumn
  sortOrder: "asc" | "desc"
  loading: boolean
  onSearchChange: (value: string) => void
  onBucketChange: (bucket: ArAgingBucketFilter) => void
  onOnlyOverdueChange: (value: boolean) => void
  onOnlyCreditHoldChange: (value: boolean) => void
  onSort: (column: ArAgingSortColumn) => void
}

const BUCKET_OPTIONS: Array<{ key: ArAgingBucketFilter; label: string }> = [
  { key: "all", label: "All Buckets" },
  { key: "current", label: "Current" },
  { key: "1_30", label: "1–30d" },
  { key: "31_60", label: "31–60d" },
  { key: "61_90", label: "61–90d" },
  { key: "90_plus", label: "90+d" },
]

function bucketToneClass(bucket: ArAgingBucketKey): string {
  switch (bucket) {
    case "current":
      return "status-badge status-completed"
    case "1_30":
    case "31_60":
      return "status-badge status-pending"
    case "61_90":
    case "90_plus":
    default:
      return "status-badge status-cancelled"
  }
}

export const ArAgingCustomerTable: React.FC<ArAgingCustomerTableProps> = ({
  customers,
  filteredSummary,
  search,
  bucket,
  onlyOverdue,
  onlyCreditHold,
  sortBy,
  sortOrder,
  loading,
  onSearchChange,
  onBucketChange,
  onOnlyOverdueChange,
  onOnlyCreditHoldChange,
  onSort,
}) => {
  const navigate = useNavigate()
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set())

  const toggleExpand = (groupKey: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev)
      if (next.has(groupKey)) next.delete(groupKey)
      else next.add(groupKey)
      return next
    })
  }

  const renderSortArrow = (col: ArAgingSortColumn) => {
    if (sortBy !== col) return null
    return <span className="ar-sort-indicator">{sortOrder === "asc" ? " ▲" : " ▼"}</span>
  }

  return (
    <section className="table-panel panel panel-strong ar-aging-table-panel">
      <div className="table-panel-header ar-aging-table-header">
        <div>
          <p className="section-label">Customer Aging Schedule</p>
          <h2>
            Open Accounts ({customers.length})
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
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search customer, code, phone, or invoice #..."
              aria-label="Search AR aging accounts"
            />
          </div>

          <label className="ar-aging-checkbox-chip">
            <input
              type="checkbox"
              checked={onlyOverdue}
              onChange={(e) => onOnlyOverdueChange(e.target.checked)}
            />
            <span>Overdue Only</span>
          </label>

          <label className="ar-aging-checkbox-chip">
            <input
              type="checkbox"
              checked={onlyCreditHold}
              onChange={(e) => onOnlyCreditHoldChange(e.target.checked)}
            />
            <span>Credit Hold Only</span>
          </label>
        </div>
      </div>

      <div className="filter-tabs ar-aging-bucket-tabs" role="tablist" aria-label="Aging bucket filter">
        {BUCKET_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            role="tab"
            aria-selected={bucket === opt.key}
            className={`filter-tab ${bucket === opt.key ? "filter-tab-active" : ""}`}
            onClick={() => onBucketChange(opt.key)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="table-scroll table-scroll-wide">
        <table className="product-table ar-aging-table">
          <thead>
            <tr>
              <th className="ar-aging-expand-col" aria-label="Expand" />
              <th>
                <button
                  type="button"
                  className="ar-sort-btn"
                  onClick={() => onSort("customerName")}
                >
                  Customer{renderSortArrow("customerName")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("current")}
                >
                  Current{renderSortArrow("current")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("days1To30")}
                >
                  1–30d{renderSortArrow("days1To30")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("days31To60")}
                >
                  31–60d{renderSortArrow("days31To60")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("days61To90")}
                >
                  61–90d{renderSortArrow("days61To90")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("days90Plus")}
                >
                  90+d{renderSortArrow("days90Plus")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("totalOverdue")}
                >
                  Overdue{renderSortArrow("totalOverdue")}
                </button>
              </th>
              <th className="text-right">
                <button
                  type="button"
                  className="ar-sort-btn ar-sort-btn-right"
                  onClick={() => onSort("totalReceivable")}
                >
                  Total Due{renderSortArrow("totalReceivable")}
                </button>
              </th>
              <th className="text-right">Credit Limit</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={10} className="ar-aging-empty-cell">
                  {loading
                    ? "Loading receivables..."
                    : "No open receivable accounts match the current filters."}
                </td>
              </tr>
            ) : (
              customers.map((row) => {
                const isExpanded = expandedKeys.has(row.GroupKey)
                return (
                  <Fragment key={row.GroupKey}>
                    <tr
                      className={`ar-aging-row ${isExpanded ? "ar-aging-row-expanded" : ""}`}
                      onClick={() => toggleExpand(row.GroupKey)}
                    >
                      <td className="ar-aging-expand-col">
                        <button
                          type="button"
                          className="ar-expand-toggle"
                          aria-expanded={isExpanded}
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} invoices for ${row.CustomerName}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleExpand(row.GroupKey)
                          }}
                        >
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                      </td>
                      <td>
                        <div className="ar-customer-cell">
                          <div className="ar-customer-name-row">
                            <span className="ar-customer-name">{row.CustomerName}</span>
                            {row.CreditHold === 1 ? (
                              <span
                                className="status-badge status-cancelled customer-credit-badge"
                                title={row.CreditHoldReason || "Credit Hold active"}
                              >
                                Credit Hold
                              </span>
                            ) : null}
                            {row.IsOverLimit ? (
                              <span className="status-badge status-cancelled customer-credit-badge">
                                Over Limit
                              </span>
                            ) : null}
                          </div>
                          <span className="ar-customer-meta">
                            {row.CustomerCode}
                            {row.CustomerPhone ? ` · ${row.CustomerPhone}` : ""}
                            {` · ${row.InvoiceCount} inv`}
                            {row.MaxDaysPastDue > 0 ? ` · Oldest ${row.MaxDaysPastDue}d overdue` : ""}
                            {row.AvailableStoreCredit > 0.01
                              ? ` · Store Credit ${formatLKR(row.AvailableStoreCredit)}`
                              : ""}
                          </span>
                        </div>
                      </td>
                      <td className="text-right">
                        {row.Current > 0.005 ? formatLKR(row.Current) : "—"}
                      </td>
                      <td className="text-right">
                        {row.Days1To30 > 0.005 ? (
                          <span className="text-warning">{formatLKR(row.Days1To30)}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right">
                        {row.Days31To60 > 0.005 ? (
                          <span className="text-warning">{formatLKR(row.Days31To60)}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right">
                        {row.Days61To90 > 0.005 ? (
                          <span className="text-danger">{formatLKR(row.Days61To90)}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right">
                        {row.Days90Plus > 0.005 ? (
                          <strong className="text-danger">{formatLKR(row.Days90Plus)}</strong>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right">
                        {row.TotalOverdue > 0.005 ? (
                          <strong className="text-danger">{formatLKR(row.TotalOverdue)}</strong>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="text-right">
                        <strong>{formatLKR(row.TotalReceivable)}</strong>
                      </td>
                      <td className="text-right">
                        <div className="ar-limit-cell">
                          <span>
                            {row.CreditLimit !== null ? formatLKR(row.CreditLimit) : "Unlimited"}
                          </span>
                          <span className="ar-customer-meta">
                            {row.CreditPeriodDays > 0 ? `Net ${row.CreditPeriodDays}d` : "Cash"}
                            {row.CreditUtilizationPercent !== null
                              ? ` · ${row.CreditUtilizationPercent.toFixed(0)}%`
                              : ""}
                          </span>
                        </div>
                      </td>
                    </tr>

                    {isExpanded ? (
                      <tr className="ar-aging-detail-row">
                        <td colSpan={10} className="ar-aging-detail-cell">
                          <div className="ar-aging-detail-bar">
                            <span className="ar-customer-meta">
                              Open invoices for <strong>{row.CustomerName}</strong> ({row.InvoiceCount})
                            </span>
                            {row.CustomerID !== null ? (
                              <button
                                type="button"
                                className="secondary-action table-action ar-view-invoice-btn"
                                onClick={() => navigate(`/master-data/customers/${row.CustomerID}/statement`)}
                              >
                                <span>Customer Statement</span>
                                <ExternalLink size={12} />
                              </button>
                            ) : null}
                          </div>
                          <div className="ar-aging-subtable-wrap">
                            <table className="product-table ar-aging-subtable">
                              <thead>
                                <tr>
                                  <th>Invoice #</th>
                                  <th>Invoice Date</th>
                                  <th>Due Date</th>
                                  <th>Bucket</th>
                                  <th className="text-right">Days Past Due</th>
                                  <th className="text-right">Invoice Total</th>
                                  <th className="text-right">Paid</th>
                                  <th className="text-right">Balance Due</th>
                                  <th className="text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody>
                                {row.Invoices.map((inv) => (
                                  <tr key={inv.InvoiceID}>
                                    <td>
                                      <strong>{inv.InvoiceNumber}</strong>
                                    </td>
                                    <td>{inv.InvoiceDate}</td>
                                    <td>
                                      {inv.EffectiveDueDate}
                                      {!inv.DueDate ? " (inv date)" : ""}
                                    </td>
                                    <td>
                                      <span className={bucketToneClass(inv.Bucket)}>
                                        {inv.BucketLabel}
                                      </span>
                                    </td>
                                    <td className="text-right">
                                      {inv.DaysPastDue > 0 ? `${inv.DaysPastDue}d` : "Not due"}
                                    </td>
                                    <td className="text-right">{formatLKR(inv.Total)}</td>
                                    <td className="text-right">{formatLKR(inv.AmountPaid)}</td>
                                    <td className="text-right">
                                      <strong>{formatLKR(inv.BalanceDue)}</strong>
                                    </td>
                                    <td className="text-right">
                                      <button
                                        type="button"
                                        className="secondary-action table-action ar-view-invoice-btn"
                                        onClick={() => navigate(`/invoices/${inv.InvoiceID}`)}
                                      >
                                        <span>View</span>
                                        <ExternalLink size={12} />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })
            )}
          </tbody>
          {customers.length > 0 ? (
            <tfoot>
              <tr className="ar-aging-totals-row">
                <th colSpan={2}>Filtered Totals ({filteredSummary.customerCount} accounts · {filteredSummary.invoiceCount} inv)</th>
                <th className="text-right">{formatLKR(filteredSummary.buckets.current.amount)}</th>
                <th className="text-right">{formatLKR(filteredSummary.buckets.days1To30.amount)}</th>
                <th className="text-right">{formatLKR(filteredSummary.buckets.days31To60.amount)}</th>
                <th className="text-right">{formatLKR(filteredSummary.buckets.days61To90.amount)}</th>
                <th className="text-right">{formatLKR(filteredSummary.buckets.days90Plus.amount)}</th>
                <th className="text-right text-danger">{formatLKR(filteredSummary.totalOverdue)}</th>
                <th className="text-right">{formatLKR(filteredSummary.totalReceivable)}</th>
                <th className="text-right">
                  {filteredSummary.totalStoreCredit > 0.01
                    ? `Credit: ${formatLKR(filteredSummary.totalStoreCredit)}`
                    : "—"}
                </th>
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </section>
  )
}
