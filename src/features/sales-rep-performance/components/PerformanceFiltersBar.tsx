"use client"
import React from "react"
import { Download, RotateCw } from "lucide-react"
import type {
  PerformanceCategory,
  PerformanceVerdict,
} from "../models/salesRepPerformance"
import type { DateRangePreset } from "../utils/performanceFormatters"

interface PerformanceFiltersBarProps {
  preset: DateRangePreset
  fromDate: string
  toDate: string
  category: PerformanceCategory
  verdictFilter: PerformanceVerdict | "all"
  searchQuery: string
  loading: boolean
  exporting?: boolean
  onSelectPreset: (preset: DateRangePreset) => void
  onFromDateChange: (value: string) => void
  onToDateChange: (value: string) => void
  onCategoryChange: (value: PerformanceCategory) => void
  onVerdictFilterChange: (value: PerformanceVerdict | "all") => void
  onSearchQueryChange: (value: string) => void
  onRefresh: () => void
  onExportCsv?: () => void
}

const PRESETS: Array<{ value: DateRangePreset; label: string }> = [
  { value: "this_month", label: "This Month" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "last_month", label: "Last Month" },
  { value: "this_quarter", label: "This Quarter" },
  { value: "this_year", label: "This Year" },
  { value: "custom", label: "Custom" },
]

export function PerformanceFiltersBar({
  preset,
  fromDate,
  toDate,
  category,
  verdictFilter,
  searchQuery,
  loading,
  exporting = false,
  onSelectPreset,
  onFromDateChange,
  onToDateChange,
  onCategoryChange,
  onVerdictFilterChange,
  onSearchQueryChange,
  onRefresh,
  onExportCsv,
}: PerformanceFiltersBarProps) {
  return (
    <section className="panel srp-filters-panel" aria-label="Performance filters">
      <div className="srp-preset-row">
        <div className="srp-preset-pills" role="group" aria-label="Date range presets">
          {PRESETS.map((item) => (
            <button
              key={item.value}
              type="button"
              className={`srp-preset-pill${preset === item.value ? " is-active" : ""}`}
              onClick={() => onSelectPreset(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="srp-action-group">
          {onExportCsv && (
            <button
              type="button"
              className="secondary-button"
              onClick={onExportCsv}
              disabled={loading || exporting}
            >
              <Download size={15} /> {exporting ? "Exporting…" : "Export CSV"}
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            onClick={onRefresh}
            disabled={loading}
          >
            <RotateCw size={15} /> {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </div>

      <div className="srp-controls-row">
        <div className="srp-control-group">
          <label htmlFor="srp-from-date" className="srp-control-label">
            From Date
          </label>
          <input
            id="srp-from-date"
            type="date"
            className="srp-input"
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
          />
        </div>

        <div className="srp-control-group">
          <label htmlFor="srp-to-date" className="srp-control-label">
            To Date
          </label>
          <input
            id="srp-to-date"
            type="date"
            className="srp-input"
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
          />
        </div>

        <div className="srp-control-group">
          <label htmlFor="srp-category" className="srp-control-label">
            Product Scope
          </label>
          <select
            id="srp-category"
            className="srp-select"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value as PerformanceCategory)}
          >
            <option value="all">All Products</option>
            <option value="tyre">Tyres Only</option>
            <option value="battery">Batteries Only</option>
          </select>
        </div>

        <div className="srp-control-group">
          <label htmlFor="srp-verdict" className="srp-control-label">
            Performance Tier
          </label>
          <select
            id="srp-verdict"
            className="srp-select"
            value={verdictFilter}
            onChange={(e) =>
              onVerdictFilterChange(e.target.value as PerformanceVerdict | "all")
            }
          >
            <option value="all">All Tiers</option>
            <option value="exceeding">Exceeding</option>
            <option value="on_track">On Track</option>
            <option value="needs_attention">Needs Attention</option>
            <option value="behind">Behind</option>
            <option value="no_activity">No Activity</option>
          </select>
        </div>

        <div className="srp-control-group srp-control-group-search">
          <label htmlFor="srp-search" className="srp-control-label">
            Search Representative
          </label>
          <input
            id="srp-search"
            type="search"
            className="srp-input"
            placeholder="Name or username…"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
          />
        </div>
      </div>
    </section>
  )
}
