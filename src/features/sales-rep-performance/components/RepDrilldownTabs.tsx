"use client"
import React, { useState } from "react"
import { Link } from "@/lib/router"
import { useAuthorization } from "@/shared/hooks/auth/useAuthorization"
import type { SalesRepDrilldownResult } from "../models/salesRepPerformance"
import { formatLkr } from "../utils/performanceFormatters"

interface RepDrilldownTabsProps {
  drilldown: SalesRepDrilldownResult | null
  loading: boolean
  error: string | null
}

type DrilldownTab = "customers" | "orders" | "inquiries" | "deviations"

export function RepDrilldownTabs({
  drilldown,
  loading,
  error,
}: RepDrilldownTabsProps) {
  const [activeTab, setActiveTab] = useState<DrilldownTab>("customers")
  const { hasPermission } = useAuthorization()
  const canViewCustomers = hasPermission("customers.view")
  const canViewSo = hasPermission("so.view")
  const canViewInquiries = hasPermission("inquiry.view")
  const canViewViolations = hasPermission("violations.view")

  const customers = drilldown?.topCustomers ?? []
  const orders = drilldown?.recentOrders ?? []
  const inquiries = drilldown?.recentInquiries ?? []
  const deviations = drilldown?.policyDeviations ?? []

  const tabs: Array<{ key: DrilldownTab; label: string; count: number }> = [
    { key: "customers", label: "Top Customers", count: customers.length },
    { key: "orders", label: "Recent Orders", count: orders.length },
    { key: "inquiries", label: "Recent Inquiries", count: inquiries.length },
    { key: "deviations", label: "Policy Deviations", count: deviations.length },
  ]

  return (
    <section className="panel srp-table-panel" aria-label="Sales rep drill-down records">
      <div className="srp-table-header">
        <div>
          <h2 className="srp-table-title">Operational Drill-Down</h2>
          <p className="srp-table-subtitle">
            Inspect top accounts, sales orders, inquiries, and policy deviations for the selected window.
          </p>
        </div>

        <div className="srp-tab-list" role="tablist" aria-label="Drill-down views">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`srp-tab-btn${activeTab === tab.key ? " is-active" : ""}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="srp-tab-count">{tab.count}</span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="srp-empty-state">
          <p className="srp-violation-warn">{error}</p>
        </div>
      )}

      {loading && !drilldown ? (
        <div className="srp-empty-state">Loading operational records…</div>
      ) : activeTab === "customers" ? (
        customers.length === 0 ? (
          <div className="srp-empty-state">No approved customer sales in this date window.</div>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Orders</th>
                  <th>Units</th>
                  <th>Approved Revenue</th>
                  <th>Settled</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c, idx) => (
                  <tr key={c.CustomerID ?? `walkin-${idx}`}>
                    <td>
                      {c.CustomerID && canViewCustomers ? (
                        <Link
                          to={`/master-data/customers/${c.CustomerID}/statement`}
                          className="srp-link"
                        >
                          {c.CustomerName}
                        </Link>
                      ) : (
                        <strong>{c.CustomerName}</strong>
                      )}
                      <div className="srp-metric-secondary">
                        {c.IsWalkin ? "Walk-in" : c.CustomerCode || `ID #${c.CustomerID}`}
                      </div>
                    </td>
                    <td>{c.orderCount}</td>
                    <td>{c.unitsSold}</td>
                    <td>
                      <strong>{formatLkr(c.revenue)}</strong>
                    </td>
                    <td>{formatLkr(c.settledAmount)}</td>
                    <td className={c.outstandingAmount > 0 ? "srp-violation-warn" : ""}>
                      {formatLkr(c.outstandingAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : activeTab === "orders" ? (
        orders.length === 0 ? (
          <div className="srp-empty-state">No sales orders in this date window.</div>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>SO #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Customer</th>
                  <th>Units</th>
                  <th>Net Total</th>
                  <th>Settled</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.SoID}>
                    <td>
                      {canViewSo ? (
                        <Link to={`/sales-orders/${o.SoID}`} className="srp-link">
                          SO #{o.SoID}
                        </Link>
                      ) : (
                        <strong>SO #{o.SoID}</strong>
                      )}
                    </td>
                    <td>{o.Date}</td>
                    <td className="srp-cap">{o.Category}</td>
                    <td>{o.CustomerName}</td>
                    <td>{o.Units}</td>
                    <td>
                      <strong>{formatLkr(o.NetTotal)}</strong>
                    </td>
                    <td>{formatLkr(o.SettledAmount)}</td>
                    <td>
                      <span
                        className={`status-badge ${
                          o.IsCompleted
                            ? "status-completed"
                            : o.IsAdminApproved
                              ? "status-approved"
                              : "status-pending"
                        }`}
                      >
                        {o.IsCompleted
                          ? "Completed"
                          : o.IsAdminApproved
                            ? "Approved"
                            : "Draft"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : activeTab === "inquiries" ? (
        inquiries.length === 0 ? (
          <div className="srp-empty-state">No inquiries logged in this date window.</div>
        ) : (
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  <th>Inquiry #</th>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Customer</th>
                  <th>Units</th>
                  <th>Estimated Total</th>
                  <th>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((inq) => (
                  <tr key={inq.InquiryID}>
                    <td>
                      {canViewInquiries ? (
                        <Link to={`/inquiries/${inq.InquiryID}`} className="srp-link">
                          Inquiry #{inq.InquiryID}
                        </Link>
                      ) : (
                        <strong>Inquiry #{inq.InquiryID}</strong>
                      )}
                    </td>
                    <td>{inq.Date}</td>
                    <td className="srp-cap">{inq.Category}</td>
                    <td>{inq.CustomerName}</td>
                    <td>{inq.Units}</td>
                    <td>
                      <strong>{formatLkr(inq.EstimatedTotal)}</strong>
                    </td>
                    <td>
                      {inq.ConvertedSOID ? (
                        canViewSo ? (
                          <Link to={`/sales-orders/${inq.ConvertedSOID}`} className="srp-link">
                            SO #{inq.ConvertedSOID}
                          </Link>
                        ) : (
                          <span>SO #{inq.ConvertedSOID}</span>
                        )
                      ) : (
                        <span className="status-badge status-pending">Open Pipeline</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : deviations.length === 0 ? (
        <div className="srp-empty-state">No policy deviations recorded in this date window.</div>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Deviation #</th>
                <th>Date</th>
                <th>Code</th>
                <th>Linked Record</th>
                <th>Discount vs Max</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {deviations.map((v) => (
                <tr key={v.Id}>
                  <td>
                    {canViewViolations ? (
                      <Link to={`/deviations/${v.Id}`} className="srp-link">
                        #{v.Id}
                      </Link>
                    ) : (
                      <strong>#{v.Id}</strong>
                    )}
                  </td>
                  <td>{v.CreatedDateTime ? v.CreatedDateTime.slice(0, 10) : "—"}</td>
                  <td>
                    <span className="status-badge status-pending">{v.ViolationTypeCode}</span>
                  </td>
                  <td>
                    {v.SoID ? (
                      canViewSo ? (
                        <Link to={`/sales-orders/${v.SoID}`} className="srp-link">
                          SO #{v.SoID}
                        </Link>
                      ) : (
                        <span>SO #{v.SoID}</span>
                      )
                    ) : v.InquiryID ? (
                      canViewInquiries ? (
                        <Link to={`/inquiries/${v.InquiryID}`} className="srp-link">
                          Inquiry #{v.InquiryID}
                        </Link>
                      ) : (
                        <span>Inquiry #{v.InquiryID}</span>
                      )
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {v.AppliedDiscount != null && v.MaxDiscountAllowed != null ? (
                      <span>
                        <strong>{v.AppliedDiscount}%</strong> (max {v.MaxDiscountAllowed}%
                        {v.DiscountExcess != null ? `, +${v.DiscountExcess}%` : ""})
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    <span
                      className={`status-badge ${
                        v.IsApproved ? "status-approved" : "status-rejected"
                      }`}
                    >
                      {v.IsApproved ? "Approved" : "Pending"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
