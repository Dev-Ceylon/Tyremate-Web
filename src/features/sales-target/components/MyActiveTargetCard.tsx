import React from "react"
import { CheckCircle2, TrendingUp } from "lucide-react"
import type { PeriodType, SalesTargetRecord } from "../models/salesTarget"
import { Icons } from "../../../shared/ui/icons/icon"

interface MyActiveTargetCardProps {
  cadence: PeriodType
  title: string
  target: SalesTargetRecord | null
  variant?: "detailed" | "compact"
}

function formatCurrency(amount: number): string {
  return "Rs. " + Number(amount || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatCompactCurrency(amount: number): string {
  const value = Number(amount || 0)
  const hasFraction = Math.abs(value % 1) >= 0.005
  return (
    "Rs. " +
    value.toLocaleString("en-US", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0,
    })
  )
}

function getCategoryIcon(category: string) {
  switch (category) {
    case "tyre":
      return <Icons.Tyre size={13} />
    case "battery":
      return <Icons.Battery size={13} />
    default:
      return null
  }
}

function getCategoryName(category: string) {
  switch (category) {
    case "tyre":
      return "Tyres Only"
    case "battery":
      return "Batteries Only"
    default:
      return "All Products"
  }
}

function getCompactCategoryLabel(category: string): string | null {
  switch (category) {
    case "tyre":
      return "Tyres"
    case "battery":
      return "Batteries"
    default:
      return null
  }
}

export function MyActiveTargetCard({
  cadence,
  title,
  target,
  variant = "detailed",
}: MyActiveTargetCardProps) {
  if (!target) {
    const emptyDesc =
      cadence === "daily" || cadence === "weekly"
        ? `Automatically divided once a monthly or annual target is assigned.`
        : `No active ${cadence} target assigned for this period.`
    return (
      <div
        className={`my-target-card panel panel-strong${variant === "compact" ? " my-target-card--compact" : ""}`}
      >
        <div className="my-target-empty-card">
          <p className="my-target-empty-cadence-title">{title}</p>
          <p className="my-target-empty-desc">
            {emptyDesc}
          </p>
        </div>
      </div>
    )
  }

  const isAchieved = target.IsAchieved === 1 || target.Status === "achieved"
  const cappedPercentage = Math.min(target.AmountPercentage, 100)
  const daysLeft = target.DaysRemaining
  const surpassedAmount = Math.max(0, Math.round((target.ActualAmount - target.TargetAmount) * 100) / 100)
  const carryForwardAmount = Number(target.CarryForwardAmount) || 0
  const carryForwardQty = Number(target.CarryForwardQty) || 0
  const hasCarryForward = carryForwardAmount > 0 || carryForwardQty > 0
  const baseAmount = target.BaseTargetAmount ?? target.TargetAmount

  const pendingInquiryCount = Number(target.PendingInquiryCount) || 0
  const pendingInquiryAmount = Number(target.PendingInquiryAmount) || 0
  const predictedAmount = Number(target.PredictedAmount ?? target.ActualAmount) || 0
  const predictedPercentage = Number(target.PredictedPercentage ?? target.AmountPercentage) || 0
  const cappedPredictedPercentage = Math.min(Math.max(predictedPercentage, cappedPercentage), 100)
  const hasPendingForecast = pendingInquiryCount > 0 && pendingInquiryAmount > 0
  const wouldHitTarget = !isAchieved && target.TargetAmount > 0 && predictedAmount >= target.TargetAmount

  if (variant === "compact") {
    const compactCategoryLabel = getCompactCategoryLabel(target.Category)
    const carryTitle =
      carryForwardAmount > 0
        ? `Includes +${formatCurrency(carryForwardAmount)} carried forward (Base: ${formatCurrency(baseAmount)})`
        : undefined
    const hasUnitQuota = target.TargetQty != null && target.TargetQty > 0

    return (
      <article
        className={`my-target-card my-target-card--compact my-target-card--${cadence} panel panel-strong${isAchieved ? " is-achieved" : ""}`}
      >
        <div className="my-target-compact-header">
          <div className="my-target-compact-title-group">
            <h3 className="my-target-compact-title">{title}</h3>
            {compactCategoryLabel && (
              <span className="my-target-compact-cat">
                {getCategoryIcon(target.Category)}
                <span>{compactCategoryLabel}</span>
              </span>
            )}
          </div>
          {isAchieved ? (
            <span className="my-target-compact-status is-achieved">
              <CheckCircle2 size={13} />
              <span>Achieved</span>
            </span>
          ) : daysLeft > 0 ? (
            <span className="my-target-compact-status">{daysLeft}d left</span>
          ) : daysLeft === 0 ? (
            <span className="my-target-compact-status is-urgent">Ends today</span>
          ) : (
            <span className="my-target-compact-status is-ended">Ended</span>
          )}
        </div>

        <div className="my-target-compact-kpi">
          <div className="my-target-compact-amounts">
            <span className="my-target-compact-actual">
              {formatCompactCurrency(target.ActualAmount)}
            </span>
            <span className="my-target-compact-target">
              <span>of {formatCompactCurrency(target.TargetAmount)}</span>
              {carryForwardAmount > 0 && (
                <span className="my-target-compact-carry" title={carryTitle}>
                  +{formatCompactCurrency(carryForwardAmount)} c/f
                </span>
              )}
            </span>
          </div>
          <span className={`my-target-compact-pct${isAchieved ? " is-achieved" : ""}`}>
            {target.AmountPercentage}%
          </span>
        </div>

        <div className="my-target-progress-stack">
          {hasPendingForecast && (
            <progress
              className="target-stat-progress-bar my-target-compact-progress my-target-progress-predicted"
              value={cappedPredictedPercentage}
              max={100}
              aria-label={`${title} projected progress including open inquiries`}
            />
          )}
          <progress
            className={`target-stat-progress-bar my-target-compact-progress${hasPendingForecast ? " my-target-progress-actual" : ""}${isAchieved ? " is-achieved" : ""}`}
            value={cappedPercentage}
            max={100}
            aria-label={`${title} revenue progress`}
          />
        </div>

        {hasPendingForecast && (
          <div
            className="my-target-compact-forecast"
            title={`Includes +${formatCurrency(pendingInquiryAmount)} from ${pendingInquiryCount} open ${pendingInquiryCount === 1 ? "inquiry" : "inquiries"} not yet approved as Sales Orders`}
          >
            <span className="my-target-compact-forecast-left">
              <TrendingUp size={12} aria-hidden="true" />
              <span>
                Est. {formatCompactCurrency(predictedAmount)} ({predictedPercentage}%)
              </span>
            </span>
            <span className="my-target-compact-forecast-meta">
              {pendingInquiryCount} open {pendingInquiryCount === 1 ? "inq." : "inqs."}
            </span>
          </div>
        )}

        <div className="my-target-compact-footer">
          <span className={`my-target-compact-remaining${isAchieved ? " is-achieved" : ""}`}>
            {isAchieved ? (
              surpassedAmount > 0 ? (
                <>
                  <strong>+{formatCompactCurrency(surpassedAmount)}</strong> ahead
                </>
              ) : (
                <strong>Goal met</strong>
              )
            ) : (
              <>
                <strong>{formatCompactCurrency(target.RemainingAmount)}</strong> left
              </>
            )}
          </span>
          <span className="my-target-compact-meta">
            <span>
              {target.OrderCount} {target.OrderCount === 1 ? "order" : "orders"}
            </span>
            {hasUnitQuota && (
              <>
                <span className="my-target-compact-dot" aria-hidden="true">
                  &middot;
                </span>
                <span>
                  {target.ActualQty}/{target.TargetQty} units
                </span>
              </>
            )}
          </span>
        </div>
      </article>
    )
  }

  const derivedLabel = target.IsDerived
    ? target.DerivedFromPeriodType === "annually"
      ? "Auto-divided from Annual"
      : "Auto-divided from Monthly"
    : null

  return (
    <div className={`my-target-card panel panel-strong${isAchieved ? " is-achieved" : ""}`}>
      {/* Header */}
      <div className="my-target-card-header">
        <div>
          <h3 className="my-target-card-cadence">{title}</h3>
          <p className="my-target-card-dates">
            {target.StartDate} &rarr; {target.EndDate}
          </p>
        </div>
        <div>
          {isAchieved ? (
            <span className="status-badge status-approved">Achieved!</span>
          ) : daysLeft > 0 ? (
            <span className="status-badge status-pending">{daysLeft} days left</span>
          ) : daysLeft === 0 ? (
            <span className="status-badge status-pending">Ends today</span>
          ) : (
            <span className="status-badge status-rejected">Ended</span>
          )}
        </div>
      </div>

      {/* Main Revenue Body */}
      <div className="my-target-card-body">
        <div className="my-target-revenue-row">
          <span className="my-target-actual-amount">
            {formatCurrency(target.ActualAmount)}
          </span>
          <span className={`my-target-percentage${isAchieved ? " is-achieved" : ""}`}>
            {target.AmountPercentage}%
          </span>
        </div>

        <p className="my-target-goal-meta">
          Target Quota: <strong>{formatCurrency(target.TargetAmount)}</strong>
        </p>

        {hasCarryForward && (
          <div className="my-target-carry-box">
            <span>
              Includes{" "}
              {carryForwardAmount > 0 ? `+${formatCurrency(carryForwardAmount)}` : ""}
              {carryForwardAmount > 0 && carryForwardQty > 0 ? " & " : ""}
              {carryForwardQty > 0 ? `+${carryForwardQty} units` : ""}{" "}
              carried forward from unachieved prior {cadence === "daily" ? "days" : cadence === "weekly" ? "weeks" : cadence === "monthly" ? "months" : "years"}
              {carryForwardAmount > 0 ? ` (Base: ${formatCurrency(baseAmount)})` : ""}
            </span>
          </div>
        )}

        {/* Visual Progress Bar (Actual + Pending Inquiry Forecast) */}
        <div className="my-target-progress-stack">
          {hasPendingForecast && (
            <progress
              className="target-stat-progress-bar my-target-progress-predicted"
              value={cappedPredictedPercentage}
              max={100}
              aria-label={`${title} projected progress including open inquiries`}
            />
          )}
          <progress
            className={`target-stat-progress-bar${hasPendingForecast ? " my-target-progress-actual" : ""}${isAchieved ? " is-achieved" : ""}`}
            value={cappedPercentage}
            max={100}
            aria-label={`${title} revenue progress`}
          />
        </div>

        {/* Remaining amount banner */}
        <div className={`my-target-remaining-box${isAchieved ? " is-achieved" : ""}`}>
          {isAchieved ? (
            <span>
              {surpassedAmount > 0
                ? `Goal Achieved! Surpassed by ${formatCurrency(surpassedAmount)}`
                : "Goal Achieved!"}
            </span>
          ) : (
            <span>
              {formatCurrency(target.RemainingAmount)} needed to hit target
            </span>
          )}
        </div>

        {/* Pending Inquiry Pipeline Prediction */}
        {hasPendingForecast && (
          <div className="my-target-forecast-box">
            <div className="my-target-forecast-top">
              <span className="my-target-forecast-title">
                <TrendingUp size={13} aria-hidden="true" />
                <span>Projected with Open Inquiries</span>
              </span>
              <span className={`my-target-forecast-pct${wouldHitTarget ? " is-hitting" : ""}`}>
                {wouldHitTarget ? `${predictedPercentage}% · Hits Target` : `${predictedPercentage}%`}
              </span>
            </div>
            <span className="my-target-forecast-detail">
              +{formatCurrency(pendingInquiryAmount)} from {pendingInquiryCount} open{" "}
              {pendingInquiryCount === 1 ? "inquiry" : "inquiries"} &rarr; Est.{" "}
              <strong>{formatCurrency(predictedAmount)}</strong>
            </span>
          </div>
        )}

        {/* Target Meta Indicators */}
        <div className="my-target-meta-row">
          {derivedLabel && (
            <span className="my-target-pill my-target-pill-derived">
              {derivedLabel}
            </span>
          )}
          {hasCarryForward && (
            <span className="my-target-pill my-target-pill-carry">
              Carry-Forward Active
            </span>
          )}
          <span className="my-target-pill">
            {getCategoryIcon(target.Category)}
            <span>{getCategoryName(target.Category)}</span>
          </span>

          {target.TargetQty != null && target.TargetQty > 0 ? (
            <span className="my-target-pill">
              {target.ActualQty} / {target.TargetQty} units ({target.QtyPercentage || 0}%)
            </span>
          ) : (
            <span className="my-target-pill">
              {target.ActualQty} units sold
            </span>
          )}

          <span className="my-target-pill">
            {target.OrderCount} orders
          </span>
        </div>

        {/* Admin/Manager Notes */}
        {target.Notes && (
          <div className="my-target-notes-callout">
            &ldquo;{target.Notes}&rdquo;
          </div>
        )}
      </div>
    </div>
  )
}
