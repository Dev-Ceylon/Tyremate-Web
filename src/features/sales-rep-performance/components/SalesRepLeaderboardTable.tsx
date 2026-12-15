"use client"
import React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react"
import type { SalesRepLeaderboardRow } from "../models/salesRepPerformance"
import type { LeaderboardSortKey } from "../hooks/useSalesRepLeaderboard"
import {
  formatLkr,
  getScoreTierClass,
  getVerdictBadgeClass,
} from "../utils/performanceFormatters"

interface SalesRepLeaderboardTableProps {
  reps: SalesRepLeaderboardRow[]
  totalRepsCount: number
  sortKey: LeaderboardSortKey
  sortDir: "asc" | "desc"
  onToggleSort: (key: LeaderboardSortKey) => void
  onSelectRep: (repId: number) => void
}

function SortIcon({
  column,
  activeKey,
  dir,
}: {
  column: LeaderboardSortKey
  activeKey: LeaderboardSortKey
  dir: "asc" | "desc"
}) {
  if (column !== activeKey) return <ArrowUpDown size={13} aria-hidden="true" />
  return dir === "desc" ? (
    <ArrowDown size={13} aria-hidden="true" />
  ) : (
    <ArrowUp size={13} aria-hidden="true" />
  )
}

export function SalesRepLeaderboardTable({
  reps,
  totalRepsCount,
  sortKey,
  sortDir,
  onToggleSort,
  onSelectRep,
}: SalesRepLeaderboardTableProps) {
  return (
    <section className="panel srp-table-panel">
      <div className="srp-table-header">
        <div>
          <h2 className="srp-table-title">Sales Representative Leaderboard</h2>
          <p className="srp-table-subtitle">
            Showing {reps.length} of {totalRepsCount} sales representatives. Click any row to open their full scorecard and calendar.
          </p>
        </div>
      </div>

      {reps.length === 0 ? (
        <div className="srp-empty-state">
          <p className="srp-empty-title">No matching representatives</p>
          <p>Try broadening your date range, tier filter, or search term.</p>
        </div>
      ) : (
        <div className="table-scroll srp-table-scroll">
          <table className="table srp-leaderboard-table">
            <thead>
              <tr>
                <th className="srp-th-rank">#</th>
                <th>Representative</th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("score")}
                  >
                    Score
                    <SortIcon column="score" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("approvedRevenue")}
                  >
                    Revenue vs Quota
                    <SortIcon column="approvedRevenue" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("pendingInquiryAmount")}
                  >
                    Pipeline
                    <SortIcon column="pendingInquiryAmount" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("conversionRate")}
                  >
                    Conversion
                    <SortIcon column="conversionRate" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("collectionRate")}
                  >
                    Collections
                    <SortIcon column="collectionRate" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th>
                  <button
                    type="button"
                    className="srp-sort-btn"
                    onClick={() => onToggleSort("discountViolations")}
                  >
                    Discounts
                    <SortIcon column="discountViolations" activeKey={sortKey} dir={sortDir} />
                  </button>
                </th>
                <th className="srp-cell-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {reps.map((rep, index) => {
                const rank = index + 1
                const rankClass =
                  rank === 1
                    ? "srp-rank-badge is-top-1"
                    : rank === 2
                      ? "srp-rank-badge is-top-2"
                      : rank === 3
                        ? "srp-rank-badge is-top-3"
                        : "srp-rank-badge"
                const cappedAttainment = Math.min(rep.attainmentPct, 100)
                const isAchieved = rep.attainmentPct >= 100

                return (
                  <tr
                    key={rep.repId}
                    className="srp-row-clickable"
                    onClick={() => onSelectRep(rep.repId)}
                  >
                    <td>
                      <span className={rankClass}>{rank}</span>
                    </td>

                    <td>
                      <div className="srp-rep-cell">
                        <div className="srp-rep-avatar" aria-hidden="true">
                          {(rep.displayName || rep.username || "R").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="srp-rep-name">{rep.displayName}</div>
                          <div className="srp-rep-username">@{rep.username}</div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <div className="srp-score-cell">
                        <span
                          className={`srp-score-pill ${getScoreTierClass(rep.score, rep.verdict)}`}
                        >
                          {rep.score}
                        </span>
                        <span className={getVerdictBadgeClass(rep.verdict)}>
                          {rep.verdictLabel}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="srp-rev-cell">
                        <div className="srp-rev-top">
                          <span className="srp-rev-amount">{formatLkr(rep.approvedRevenue)}</span>
                          {rep.targetAmount > 0 && (
                            <span className="srp-rev-pct">{rep.attainmentPct}%</span>
                          )}
                        </div>
                        {rep.targetAmount > 0 ? (
                          <>
                            <progress
                              className={`srp-progress${isAchieved ? " is-achieved" : ""}`}
                              value={cappedAttainment}
                              max={100}
                              aria-label={`${rep.displayName} quota attainment`}
                            />
                            <span className="srp-rev-meta">
                              Target {formatLkr(rep.targetAmount)} · {rep.approvedOrders}{" "}
                              {rep.approvedOrders === 1 ? "order" : "orders"} · {rep.unitsSold}{" "}
                              {rep.unitsSold === 1 ? "unit" : "units"}
                            </span>
                          </>
                        ) : (
                          <span className="srp-rev-meta">
                            No target · {rep.approvedOrders}{" "}
                            {rep.approvedOrders === 1 ? "order" : "orders"} · {rep.unitsSold}{" "}
                            {rep.unitsSold === 1 ? "unit" : "units"}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="srp-metric-stack">
                        <span className="srp-metric-primary">
                          {formatLkr(rep.pendingInquiryAmount)}
                        </span>
                        <span className="srp-metric-secondary">
                          {rep.pendingInquiryCount} open{" "}
                          {rep.pendingInquiryCount === 1 ? "inquiry" : "inquiries"}
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="srp-metric-stack">
                        <span className="srp-metric-primary">{rep.conversionRate}%</span>
                        <span className="srp-metric-secondary">
                          {rep.convertedInquiries}/{rep.totalInquiries} converted
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="srp-metric-stack">
                        <span className="srp-metric-primary">{rep.collectionRate}%</span>
                        <span className="srp-metric-secondary">
                          {formatLkr(rep.settledCollections)} settled
                        </span>
                      </div>
                    </td>

                    <td>
                      <div className="srp-metric-stack">
                        <span className="srp-metric-primary">{rep.avgDiscountPct}% avg</span>
                        <span
                          className={`srp-metric-secondary${rep.discountViolations > 0 ? " srp-violation-warn" : ""}`}
                        >
                          {rep.discountViolations} over-max{" "}
                          {rep.discountViolations === 1 ? "deviation" : "deviations"}
                        </span>
                      </div>
                    </td>

                    <td className="srp-cell-right">
                      <button
                        type="button"
                        className="srp-view-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelectRep(rep.repId)
                        }}
                      >
                        View <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
