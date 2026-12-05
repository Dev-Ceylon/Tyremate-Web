import React, { useState } from "react"
import { Calendar, ChevronDown, Download, RefreshCw } from "lucide-react"

interface ArAgingHeaderProps {
  asOfDate: string
  onChangeAsOfDate: (date: string) => void
  onRefresh: () => void
  isRefreshing: boolean
  onExport: (type: "summary" | "detailed") => void
  isExporting: boolean
}

export const ArAgingHeader: React.FC<ArAgingHeaderProps> = ({
  asOfDate,
  onChangeAsOfDate,
  onRefresh,
  isRefreshing,
  onExport,
  isExporting,
}) => {
  const [showExportMenu, setShowExportMenu] = useState(false)

  return (
    <section className="page-header panel">
      <div className="report-header-top">
        <div>
          <p className="eyebrow">Accounts Receivable &amp; Credit Control</p>
          <h1>AR Aging Report</h1>
          <p className="hero-text">
            Monitor open dealer receivables by aging bucket (Current, 1–30, 31–60, 61–90, and 90+ days overdue), credit utilization, and accounts on Credit Hold.
          </p>
        </div>

        <div className="header-actions ar-aging-header-actions">
          <label className="ar-aging-asof-field">
            <span className="ar-aging-asof-label">
              <Calendar size={14} />
              <span>As Of Date</span>
            </span>
            <input
              type="date"
              className="text-input ar-aging-asof-input"
              value={asOfDate}
              onChange={(e) => {
                if (e.target.value) onChangeAsOfDate(e.target.value)
              }}
              aria-label="As of date for AR aging calculation"
            />
          </label>

          <button
            type="button"
            className="secondary-action"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh AR Aging Data"
          >
            <RefreshCw size={15} className={isRefreshing ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>

          <div className="report-export-dropdown">
            <button
              type="button"
              className="primary-action"
              onClick={() => setShowExportMenu((prev) => !prev)}
              disabled={isExporting}
            >
              <Download size={15} />
              <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
              <ChevronDown size={14} />
            </button>

            {showExportMenu ? (
              <div
                className="report-dropdown-menu panel"
                onMouseLeave={() => setShowExportMenu(false)}
              >
                <button
                  type="button"
                  className="report-dropdown-item"
                  onClick={() => {
                    setShowExportMenu(false)
                    onExport("summary")
                  }}
                >
                  <strong>Customer Aging Summary</strong>
                  <small>One row per customer with all 5 aging buckets &amp; credit limits</small>
                </button>
                <button
                  type="button"
                  className="report-dropdown-item"
                  onClick={() => {
                    setShowExportMenu(false)
                    onExport("detailed")
                  }}
                >
                  <strong>Invoice-Level Aging Detail</strong>
                  <small>Every open invoice with due date, days past due &amp; balance</small>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
