"use client"
import React from "react"
import {
  GitBranch,
  Landmark,
  Layers,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react"
import type { SalesRepScorecardKpis } from "../models/salesRepPerformance"
import { formatLkr } from "../utils/performanceFormatters"

interface RepKpiGridProps {
  kpis: SalesRepScorecardKpis
}

export function RepKpiGrid({ kpis }: RepKpiGridProps) {
  const cappedAttainment = Math.min(kpis.attainmentPct, 100)
  const isAchieved = kpis.attainmentPct >= 100
  const isPositiveGrowth = kpis.revenueGrowthPct >= 0

  return (
    <div className="srp-kpi-grid">
      {/* 1. Approved Revenue & Prior-Period Growth */}
      <div className="metric-card panel srp-stat-card srp-stat-card--revenue">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--blue" aria-hidden="true">
              <Wallet size={15} />
            </span>
            <p className="hero-card-label">Approved Revenue</p>
          </div>
          <span
            className={`srp-growth-chip${isPositiveGrowth ? " is-up" : " is-down"}`}
            title={`Prior period: ${formatLkr(kpis.previousRevenue)}`}
          >
            {isPositiveGrowth ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {isPositiveGrowth ? "+" : ""}
            {kpis.revenueGrowthPct}%
          </span>
        </div>
        <h2 className="srp-stat-value">{formatLkr(kpis.approvedRevenue)}</h2>
        <p className="srp-stat-sub">
          {kpis.targetAmount > 0
            ? `Quota: ${formatLkr(kpis.targetAmount)} (${kpis.attainmentPct}%)`
            : `Prior period: ${formatLkr(kpis.previousRevenue)}`}
        </p>
        {kpis.targetAmount > 0 && (
          <progress
            className={`srp-progress${isAchieved ? " is-achieved" : ""}`}
            value={cappedAttainment}
            max={100}
            aria-label="Quota attainment percentage"
          />
        )}
      </div>

      {/* 2. Open Inquiry Pipeline & Forecast */}
      <div className="metric-card panel srp-stat-card srp-stat-card--pipeline">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--amber" aria-hidden="true">
              <Layers size={15} />
            </span>
            <p className="hero-card-label">Open Pipeline</p>
          </div>
          {kpis.targetAmount > 0 && (
            <span className="srp-stat-rate">
              {kpis.predictedAttainmentPct}% est.
            </span>
          )}
        </div>
        <h2 className="srp-stat-value">{formatLkr(kpis.pendingInquiryAmount)}</h2>
        <p className="srp-stat-sub">
          {kpis.pendingInquiryCount} open{" "}
          {kpis.pendingInquiryCount === 1 ? "inquiry" : "inquiries"} · Forecast{" "}
          <strong>{formatLkr(kpis.predictedRevenue)}</strong>
        </p>
      </div>

      {/* 3. Orders & Unit Volume */}
      <div className="metric-card panel srp-stat-card srp-stat-card--health">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--indigo" aria-hidden="true">
              <ShoppingBag size={15} />
            </span>
            <p className="hero-card-label">Orders &amp; Volume</p>
          </div>
        </div>
        <h2 className="srp-stat-value">
          {kpis.approvedOrders}{" "}
          <span className="srp-stat-unit">
            {kpis.approvedOrders === 1 ? "order" : "orders"}
          </span>
        </h2>
        <p className="srp-stat-sub">
          {kpis.unitsSold.toLocaleString()} units · Avg {formatLkr(kpis.avgOrderValue)}
        </p>
        <div className="srp-stat-split-row">
          <span>{kpis.completedOrders} completed</span>
          <span>{kpis.draftOrders} draft</span>
        </div>
      </div>

      {/* 4. Inquiry Conversion */}
      <div className="metric-card panel srp-stat-card srp-stat-card--top">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--emerald" aria-hidden="true">
              <GitBranch size={15} />
            </span>
            <p className="hero-card-label">Inquiry Conversion</p>
          </div>
        </div>
        <h2 className="srp-stat-value">{kpis.conversionRate}%</h2>
        <p className="srp-stat-sub">
          {kpis.convertedInquiries} of {kpis.totalInquiries} inquiries converted to SO
        </p>
        <div className="srp-stat-split-row">
          <span>{kpis.completedInquiries} completed inquiries</span>
        </div>
      </div>

      {/* 5. Collections & Receivables */}
      <div className="metric-card panel srp-stat-card srp-stat-card--revenue">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--blue" aria-hidden="true">
              <Landmark size={15} />
            </span>
            <p className="hero-card-label">Collections</p>
          </div>
          <span className="srp-stat-rate">{kpis.collectionRate}%</span>
        </div>
        <h2 className="srp-stat-value">{formatLkr(kpis.settledCollections)}</h2>
        <p className="srp-stat-sub">
          Outstanding: <strong>{formatLkr(kpis.outstandingReceivables)}</strong>
        </p>
        {kpis.pendingChequeAmount > 0 && (
          <p className="srp-stat-sub">
            Pending cheques: {formatLkr(kpis.pendingChequeAmount)}
          </p>
        )}
      </div>

      {/* 6. Deliveries & Discount Discipline */}
      <div className="metric-card panel srp-stat-card srp-stat-card--health">
        <div className="srp-stat-top">
          <div className="srp-stat-label-row">
            <span className="srp-stat-icon srp-stat-icon--indigo" aria-hidden="true">
              <Truck size={15} />
            </span>
            <p className="hero-card-label">Deliveries &amp; Discipline</p>
          </div>
        </div>
        <h2 className="srp-stat-value">
          {kpis.completedDeliveries}/{kpis.totalDeliveries}{" "}
          <span className="srp-stat-unit">delivered</span>
        </h2>
        <p className="srp-stat-sub">
          Avg discount {kpis.avgDiscountPct}% ({formatLkr(kpis.totalDiscount)})
        </p>
        <div className="srp-stat-split-row">
          <span className={kpis.discountViolations > 0 ? "srp-violation-warn" : ""}>
            {kpis.discountViolations} over-max{" "}
            {kpis.discountViolations === 1 ? "deviation" : "deviations"}
          </span>
          {kpis.pendingViolations > 0 && (
            <span className="srp-violation-warn">{kpis.pendingViolations} pending</span>
          )}
        </div>
      </div>
    </div>
  )
}
