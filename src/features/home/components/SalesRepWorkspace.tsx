import React, { useMemo } from "react"
import { Link } from "@/lib/router"
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  Plus,
  RotateCw,
  Target,
  TrendingUp,
} from "lucide-react"
import PermissionGate from "../../../shared/components/PermissionGate"
import { LoadingState } from "../../../shared/ui/progress"
import { Icons } from "../../../shared/ui/icons/icon"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import { useInquiryList } from "../../inquiry/hooks/useInquiryList"
import type { InquiryRecord } from "../../inquiry/models/inquiry"
import { getInquiryDeliveryReadiness } from "../../inquiry/utils/inquiryDeliveryStatus"
import { SalesRepHomeTargets } from "../../sales-target/components/SalesRepHomeTargets"

type SalesRepWorkspaceProps = {
  onSignOut?: () => void
}

function resolveCustomerName(inquiry: InquiryRecord): { name: string; isWalkin: boolean } {
  const isWalkin = Boolean(inquiry.Customer?.IsWalkinCustomer)
  const name =
    inquiry.Customer?.CustomerName ||
    inquiry.CustomerName ||
    (inquiry.CustomerID ? `Customer #${inquiry.CustomerID}` : "Walk-in Customer")
  return { name, isWalkin }
}

function getInquiryStatusBadge(inquiry: InquiryRecord) {
  if (Number(inquiry.IsCompleted) === 1) {
    return (
      <span className="status-badge status-completed">
        {inquiry.ConvertedSOID != null
          ? `Completed · SO #${inquiry.ConvertedSOID}`
          : "Completed"}
      </span>
    )
  }
  if (inquiry.ConvertedSOID != null) {
    return (
      <span className="status-badge status-pending">
        Pending &middot; SO #{inquiry.ConvertedSOID}
      </span>
    )
  }
  return <span className="status-badge status-pending">Pending</span>
}

function formatTodayLabel(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function SalesRepWorkspace(_props: SalesRepWorkspaceProps = {}) {
  const { user } = useAuthContext()
  const { inquiries, loading, error, refresh } = useInquiryList()

  const repDisplayName = user?.displayName || user?.username || "Sales Rep"
  const todayLabel = useMemo(() => formatTodayLabel(), [])

  const pipeline = useMemo(() => {
    const total = inquiries.length
    const converted = inquiries.filter((i) => i.ConvertedSOID != null).length
    const open = total - converted
    const conversionRate = total > 0 ? Math.round((converted / total) * 100) : 0
    const batteryCount = inquiries.filter((i) => i.Category === "battery").length
    const tyreCount = total - batteryCount
    const recent = [...inquiries]
      .sort((a, b) => Number(b.InquiryID) - Number(a.InquiryID))
      .slice(0, 5)

    return {
      total,
      converted,
      open,
      conversionRate,
      tyreCount,
      batteryCount,
      recent,
    }
  }, [inquiries])

  return (
    <div className="sales-rep-workspace">
      <section className="page-header panel sales-rep-hero target-section-mb">
        <div className="sales-rep-hero-copy">
          <div className="sales-rep-hero-meta">
            <p className="eyebrow">Sales Representative</p>
            <span className="sales-rep-date-pill">
              <Calendar size={12} />
              <span>{todayLabel}</span>
            </span>
          </div>
          <h1>Welcome back, {repDisplayName}</h1>
          <p className="hero-text">
            Monitor your real-time target quotas, log customer inquiries, and follow up on quotes.
          </p>
        </div>

        <div className="header-actions sales-rep-hero-actions">
          <PermissionGate permission="inquiry.create">
            <Link className="primary-action sales-rep-hero-primary" to="/inquiries/new">
              <Plus size={16} />
              <span>New Inquiry</span>
            </Link>
          </PermissionGate>
          <Link className="secondary-action sales-rep-hero-secondary" to="/inquiries">
            <ClipboardList size={15} />
            <span>Inquiries</span>
          </Link>
          <PermissionGate permission="targets.view_own">
            <Link className="secondary-action sales-rep-hero-secondary" to="/my-targets">
              <Target size={15} />
              <span>My Targets</span>
            </Link>
          </PermissionGate>
        </div>
      </section>

      {/* Target Quota & Performance Section */}
      <PermissionGate permission="targets.view_own">
        <SalesRepHomeTargets />
      </PermissionGate>

      {/* Inquiry Pipeline Section */}
      <section className="inquiry-pipeline-card panel panel-strong target-section-mb">
        <div className="table-panel-header sales-rep-section-header">
          <div>
            <p className="section-label">Inquiry Pipeline</p>
            <h2>Customer Inquiries</h2>
            <p className="sales-rep-targets-subtitle">
              Track active customer quotes, monitor order conversions, and follow up on recent leads.
            </p>
          </div>
          <div className="header-actions sales-rep-section-actions">
            <button
              type="button"
              className="secondary-action target-refresh-btn"
              onClick={() => void refresh()}
              disabled={loading}
              title="Refresh inquiry pipeline"
            >
              <RotateCw size={14} className={loading ? "target-spin-icon" : ""} />
              <span>Refresh</span>
            </button>
            <PermissionGate permission="inquiry.create">
              <Link className="primary-action inquiry-pipeline-new-btn" to="/inquiries/new">
                <Plus size={15} />
                <span>New Inquiry</span>
              </Link>
            </PermissionGate>
            <Link className="secondary-action sales-rep-all-link-btn" to="/inquiries">
              <span>All Inquiries &rarr;</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <LoadingState message="Loading your inquiry pipeline…" />
        ) : error ? (
          <div className="target-error-card">
            <p className="target-error-card-title">Error loading inquiries</p>
            <p className="target-error-card-desc">{error}</p>
          </div>
        ) : (
          <>
            {/* Pipeline KPI Strip */}
            <div className="inquiry-pipeline-kpi-grid">
              <article className="inquiry-kpi-card inquiry-kpi-open">
                <div className="inquiry-kpi-top">
                  <div className="inquiry-kpi-icon inquiry-kpi-icon-open">
                    <Clock size={18} />
                  </div>
                  {pipeline.open > 0 ? (
                    <span className="status-badge status-pending">Follow-up</span>
                  ) : (
                    <span className="status-badge status-approved">All Clear</span>
                  )}
                </div>
                <span className="inquiry-kpi-label">Active / Open</span>
                <strong className="inquiry-kpi-value">{pipeline.open}</strong>
                <p className="inquiry-kpi-desc">Pending quotation or Sales Order conversion.</p>
              </article>

              <article className="inquiry-kpi-card inquiry-kpi-converted">
                <div className="inquiry-kpi-top">
                  <div className="inquiry-kpi-icon inquiry-kpi-icon-converted">
                    <CheckCircle2 size={18} />
                  </div>
                  <span className="status-badge status-approved">Orders</span>
                </div>
                <span className="inquiry-kpi-label">Converted</span>
                <strong className="inquiry-kpi-value">{pipeline.converted}</strong>
                <p className="inquiry-kpi-desc">Inquiries successfully turned into Sales Orders.</p>
              </article>

              <article className="inquiry-kpi-card inquiry-kpi-rate">
                <div className="inquiry-kpi-top">
                  <div className="inquiry-kpi-icon inquiry-kpi-icon-rate">
                    <TrendingUp size={18} />
                  </div>
                  <span className="inquiry-kpi-ratio-pill">
                    {pipeline.converted} / {pipeline.total}
                  </span>
                </div>
                <span className="inquiry-kpi-label">Conversion Rate</span>
                <strong className="inquiry-kpi-value">{pipeline.conversionRate}%</strong>
                <progress
                  className="inquiry-pipeline-progress"
                  value={pipeline.conversionRate}
                  max={100}
                  aria-label="Inquiry to order conversion rate"
                />
                <p className="inquiry-kpi-desc">Share of logged inquiries converted to orders.</p>
              </article>

              <article className="inquiry-kpi-card inquiry-kpi-total">
                <div className="inquiry-kpi-top">
                  <div className="inquiry-kpi-icon inquiry-kpi-icon-total">
                    <ClipboardList size={18} />
                  </div>
                  <span className="inquiry-kpi-ratio-pill">All Time</span>
                </div>
                <span className="inquiry-kpi-label">Total Inquiries</span>
                <strong className="inquiry-kpi-value">{pipeline.total}</strong>
                <div className="inquiry-kpi-category-row">
                  <span className="inquiry-kpi-cat-chip">
                    <Icons.Tyre size={12} /> {pipeline.tyreCount}
                  </span>
                  <span className="inquiry-kpi-cat-chip">
                    <Icons.Battery size={12} /> {pipeline.batteryCount}
                  </span>
                </div>
              </article>
            </div>

            {/* Recent Inquiries List / Empty State */}
            {pipeline.recent.length > 0 ? (
              <div className="inquiry-recent-box">
                <div className="inquiry-recent-header">
                  <div className="inquiry-recent-title-group">
                    <h3 className="inquiry-recent-title">Recent Inquiries</h3>
                    <span className="inquiry-recent-count">
                      Latest {pipeline.recent.length} of {pipeline.total}
                    </span>
                  </div>
                  <Link className="inquiry-recent-all-link" to="/inquiries">
                    <span>Manage all</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>

                <div className="inquiry-recent-list">
                  {pipeline.recent.map((inq) => {
                    const { name, isWalkin } = resolveCustomerName(inq)
                    const isBattery = inq.Category === "battery"

                    return (
                      <Link
                        key={inq.InquiryID}
                        to={`/inquiries/${inq.InquiryID}`}
                        className="inquiry-recent-row"
                      >
                        <div className="inquiry-recent-row-left">
                          <span className="inquiry-recent-id">INQ #{inq.InquiryID}</span>
                          <div className="inquiry-recent-customer-wrap">
                            <div className="inquiry-recent-customer-line">
                              <span className="inquiry-recent-customer">{name}</span>
                              {isWalkin && <span className="inquiry-walkin-tag">Walk-in</span>}
                            </div>
                            <div className="inquiry-recent-meta">
                              <span>{inq.Date || "—"}</span>
                              <span className="inquiry-meta-dot">&middot;</span>
                              <span className="inquiry-recent-cat">
                                {isBattery ? (
                                  <>
                                    <Icons.Battery size={12} /> Batteries
                                  </>
                                ) : (
                                  <>
                                    <Icons.Tyre size={12} /> Tyres
                                  </>
                                )}
                              </span>
                              {inq.Notes ? (
                                <>
                                  <span className="inquiry-meta-dot">&middot;</span>
                                  <span className="inquiry-recent-note">{inq.Notes}</span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="inquiry-recent-row-right">
                          <div className="inquiry-recent-badges">
                            {getInquiryStatusBadge(inq)}
                            {(() => {
                              const readiness = getInquiryDeliveryReadiness(inq)
                              if (!readiness.hasSo) return null
                              return (
                                <span
                                  className={`status-badge status-${readiness.tone}`}
                                  title={readiness.detailText}
                                >
                                  {readiness.isReady ? readiness.label : readiness.shortLabel}
                                </span>
                              )
                            })()}
                          </div>
                          <ArrowRight size={15} className="inquiry-recent-arrow" />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="sales-rep-empty-targets-box">
                <div className="sales-rep-empty-icon-wrap">
                  <FileText size={28} />
                </div>
                <p className="sales-rep-empty-title">No Customer Inquiries Yet</p>
                <p className="sales-rep-empty-desc">
                  Start logging customer tyre or battery inquiries to track quotations and convert them into Sales Orders.
                </p>
                <PermissionGate permission="inquiry.create">
                  <Link className="primary-action inquiry-pipeline-new-btn" to="/inquiries/new">
                    <Plus size={15} />
                    <span>Create First Inquiry</span>
                  </Link>
                </PermissionGate>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}

export default SalesRepWorkspace
