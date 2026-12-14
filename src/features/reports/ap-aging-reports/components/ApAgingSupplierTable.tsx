import React, { Fragment, useMemo, useState } from "react"
import { ChevronDown, ChevronRight, CreditCard, Search } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../../shared/components/PermissionGate"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { ApAgingBucketFilter, ApAgingSortBy } from "../hooks/useApAgingReport"
import type { ApAgingBucketKey, ApAgingSupplierRow } from "../models/apAgingReport"

interface ApAgingSupplierTableProps {
  suppliers: ApAgingSupplierRow[]
  search: string
  bucket: ApAgingBucketFilter
  category: "all" | "tyre" | "battery" | "general"
  onlyOverdue: boolean
  sortBy: ApAgingSortBy
  sortOrder: "asc" | "desc"
  loading: boolean
  onSearchChange: (value: string) => void
  onBucketChange: (bucket: ApAgingBucketFilter) => void
  onCategoryChange: (category: "all" | "tyre" | "battery" | "general") => void
  onOnlyOverdueChange: (value: boolean) => void
  onSort: (column: ApAgingSortBy) => void
}

const BUCKET_OPTIONS: Array<{ key: ApAgingBucketFilter; label: string }> = [
  { key: "all", label: "All Buckets" },
  { key: "current", label: "Current" },
  { key: "1_30", label: "1–30d" },
  { key: "31_60", label: "31–60d" },
  { key: "61_90", label: "61–90d" },
  { key: "90_plus", label: "90+d" },
  { key: "overdue", label: "All Overdue" },
]

function bucketToneClass(bucket: ApAgingBucketKey): string {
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

export const ApAgingSupplierTable: React.FC<ApAgingSupplierTableProps> = ({
  suppliers,
  search,
  bucket,
  category,
  onlyOverdue,
  sortBy,
  sortOrder,
  loading,
  onSearchChange,
  onBucketChange,
  onCategoryChange,
  onOnlyOverdueChange,
  onSort,
}) => {
  const navigate = useNavigate()
  const [expandedIds, setExpandedIds] = useState<Set<number>>(() => new Set())

  const toggleExpand = (supplierId: number) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(supplierId)) next.delete(supplierId)
      else next.add(supplierId)
      return next
    })
  }

  const renderSortArrow = (col: ApAgingSortBy) => {
    if (sortBy !== col) return null
    return <span className="ar-sort-indicator">{sortOrder === "asc" ? " ▲" : " ▼"}</span>
  }

  const totals = useMemo(() => {
    let current = 0
    let d1To30 = 0
    let d31To60 = 0
    let d61To90 = 0
    let d90Plus = 0
    let overdue = 0
    let payable = 0
    for (const s of suppliers) {
      current += s.Current
      d1To30 += s.Days1To30
      d31To60 += s.Days31To60
      d61To90 += s.Days61To90
      d90Plus += s.Days90Plus
      overdue += s.TotalOverdue
      payable += s.TotalPayable
    }
    return { current, d1To30, d31To60, d61To90, d90Plus, overdue, payable }
  }, [suppliers])

  return (
    <section className="table-panel panel panel-strong ar-aging-table-panel">
      <div className="table-panel-header ar-aging-table-header">
        <div>
          <p className="section-label">Supplier Aging Schedule</p>
          <h2>
            Open Supplier Accounts ({suppliers.length})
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
              placeholder="Search supplier, code, bill #, GRN..."
              aria-label="Search AP aging suppliers"
            />
          </div>

          <select
            className="text-input stock-ctrl-filter-select"
            value={category}
            onChange={(e) =>
              onCategoryChange(e.target.value as "all" | "tyre" | "battery" | "general")
            }
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            <option value="tyre">Tyres</option>
            <option value="battery">Batteries</option>
            <option value="general">General / Freight</option>
          </select>

          <label className="ar-aging-checkbox-chip">
            <input
              type="checkbox"
              checked={onlyOverdue}
              onChange={(e) => onOnlyOverdueChange(e.target.checked)}
            />
            <span>Overdue Only</span>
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
                  onClick={() => onSort("supplierName")}
                >
                  Supplier{renderSortArrow("supplierName")}
                </button>
              </th>
              <th className="text-right">Current</th>
              <th className="text-right">1–30d</th>
              <th className="text-right">31–60d</th>
              <th className="text-right">61–90d</th>
              <th className="text-right">90+d</th>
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
                  onClick={() => onSort("totalPayable")}
                >
                  Total Payable{renderSortArrow("totalPayable")}
                </button>
              </th>
              <th className="text-right">Credit Line</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.length === 0 ? (
              <tr>
                <td colSpan={11} className="ar-aging-empty-cell">
                  {loading
                    ? "Loading supplier payables..."
                    : "No open supplier payables match the current filters."}
                </td>
              </tr>
            ) : (
              suppliers.map((sup) => {
                const isExpanded = expandedIds.has(sup.SupplierID)
                return (
                  <Fragment key={sup.SupplierID}>
                    <tr
                      className={`ar-aging-row ${isExpanded ? "ar-aging-row-expanded" : ""}`}
                      onClick={() => toggleExpand(sup.SupplierID)}
                    >
                      <td className="ar-aging-expand-col">
                        <button
                          type="button"
                          className="ar-expand-toggle"
                          aria-expanded={isExpanded}
                          aria-label={`${isExpanded ? "Collapse" : "Expand"} bills for ${sup.SupplierName}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleExpand(sup.SupplierID)
                          }}
                        >
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                      </td>
                      <td>
                        <div className="stock-ctrl-route-cell">
                          <span className="stock-ctrl-route-main">{sup.SupplierName}</span>
                          <span className="ar-customer-meta">
                            {sup.SupplierCode} &middot; Net {sup.CreditTermDays}d &middot;{" "}
                            {sup.BillCount} bill{sup.BillCount === 1 ? "" : "s"}
                            {sup.PendingChequeTotal > 0
                              ? ` · PDC ${formatLKR(sup.PendingChequeTotal)}`
                              : ""}
                          </span>
                        </div>
                      </td>
                      <td className="text-right customer-stmt-nowrap">{formatLKR(sup.Current)}</td>
                      <td className="text-right customer-stmt-nowrap">
                        <span className={sup.Days1To30 > 0 ? "text-warning" : ""}>
                          {formatLKR(sup.Days1To30)}
                        </span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <span className={sup.Days31To60 > 0 ? "text-warning" : ""}>
                          {formatLKR(sup.Days31To60)}
                        </span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <span className={sup.Days61To90 > 0 ? "text-danger" : ""}>
                          {formatLKR(sup.Days61To90)}
                        </span>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong className={sup.Days90Plus > 0 ? "text-danger" : ""}>
                          {formatLKR(sup.Days90Plus)}
                        </strong>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong className={sup.TotalOverdue > 0 ? "text-danger" : ""}>
                          {formatLKR(sup.TotalOverdue)}
                        </strong>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong>{formatLKR(sup.TotalPayable)}</strong>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {sup.CreditLimit !== null ? (
                          <div className="stock-ctrl-route-cell">
                            <span>{formatLKR(sup.CreditLimit)}</span>
                            <span
                              className={sup.IsOverLimit ? "text-danger" : "ar-customer-meta"}
                            >
                              {sup.CreditUtilizationPercent}% used
                            </span>
                          </div>
                        ) : (
                          <span className="ar-customer-meta">Unlimited</span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="ap-row-actions">
                          <button
                            type="button"
                            className="secondary-action table-action"
                            onClick={(e) => {
                              e.stopPropagation()
                              navigate(`/master-data/suppliers/${sup.SupplierID}/statement`)
                            }}
                          >
                            Statement
                          </button>
                          <PermissionGate permission="suppliers.manage">
                            <button
                              type="button"
                              className="secondary-action table-action"
                              onClick={(e) => {
                                e.stopPropagation()
                                navigate(
                                  `/supplier-payables/payments/new?supplierId=${sup.SupplierID}`,
                                )
                              }}
                            >
                              <CreditCard size={13} />
                              <span>Pay</span>
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                    </tr>

                    {isExpanded ? (
                      <tr className="ap-drilldown-row">
                        <td colSpan={11}>
                          <div className="ap-drilldown-wrap">
                            <table className="product-table">
                              <thead>
                                <tr>
                                  <th>Bill #</th>
                                  <th>Supplier Inv #</th>
                                  <th>GRN</th>
                                  <th>Bill Date</th>
                                  <th>Due Date</th>
                                  <th>Bucket</th>
                                  <th className="text-right">Days Overdue</th>
                                  <th className="text-right">Balance Due</th>
                                  <th className="text-right">Open</th>
                                </tr>
                              </thead>
                              <tbody>
                                {sup.Bills.map((b) => (
                                  <tr key={b.BillID}>
                                    <td className="customer-stmt-nowrap">
                                      <strong>{b.BillNo}</strong>
                                    </td>
                                    <td>{b.SupplierInvoiceNo || "—"}</td>
                                    <td>{b.GRNNumber || "—"}</td>
                                    <td className="customer-stmt-nowrap">{b.BillDate}</td>
                                    <td className="customer-stmt-nowrap">{b.DueDate}</td>
                                    <td>
                                      <span className={bucketToneClass(b.Bucket)}>
                                        {b.BucketLabel}
                                      </span>
                                    </td>
                                    <td className="text-right">
                                      {b.DaysPastDue > 0 ? `${b.DaysPastDue}d` : "—"}
                                    </td>
                                    <td className="text-right customer-stmt-nowrap">
                                      <strong>{formatLKR(b.BalanceDue)}</strong>
                                    </td>
                                    <td className="text-right">
                                      <button
                                        type="button"
                                        className="secondary-action table-action"
                                        onClick={() =>
                                          navigate(`/supplier-payables/bills/${b.BillID}`)
                                        }
                                      >
                                        View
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
          {suppliers.length > 0 ? (
            <tfoot>
              <tr className="ar-aging-totals-row">
                <th colSpan={2}>Filtered Totals ({suppliers.length} suppliers)</th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.current)}</th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.d1To30)}</th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.d31To60)}</th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.d61To90)}</th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.d90Plus)}</th>
                <th className="text-right customer-stmt-nowrap text-danger">
                  {formatLKR(totals.overdue)}
                </th>
                <th className="text-right customer-stmt-nowrap">{formatLKR(totals.payable)}</th>
                <th colSpan={2} />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
    </section>
  )
}
