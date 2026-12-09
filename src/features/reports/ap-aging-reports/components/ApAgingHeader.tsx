import React from "react"
import { Calendar, Download, FileText, RefreshCw } from "lucide-react"
import { useNavigate } from "@/lib/router"

interface ApAgingHeaderProps {
  asOfDate: string
  onChangeAsOfDate: (date: string) => void
  onRefresh: () => void
  isRefreshing: boolean
  onExport: () => void
  isExporting: boolean
}

export const ApAgingHeader: React.FC<ApAgingHeaderProps> = ({
  asOfDate,
  onChangeAsOfDate,
  onRefresh,
  isRefreshing,
  onExport,
  isExporting,
}) => {
  const navigate = useNavigate()

  return (
    <section className="page-header panel">
      <div className="report-header-top">
        <div>
          <p className="eyebrow">Accounts Payable &amp; Procurement Control</p>
          <h1>AP Aging Report</h1>
          <p className="hero-text">
            Monitor open supplier payables by aging bucket (Current, 1–30, 31–60, 61–90, and 90+ days overdue), upcoming 7/14-day obligations, and importer credit line utilization.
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
              aria-label="As of date for AP aging calculation"
            />
          </label>

          <button
            type="button"
            className="secondary-action"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="Refresh AP Aging Data"
          >
            <RefreshCw size={15} className={isRefreshing ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="secondary-action"
            onClick={() => navigate("/supplier-payables/bills")}
          >
            <FileText size={15} />
            <span>Supplier Bills</span>
          </button>

          <button
            type="button"
            className="primary-action"
            onClick={onExport}
            disabled={isExporting}
          >
            <Download size={15} />
            <span>{isExporting ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>
    </section>
  )
}
