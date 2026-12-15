"use client"
import React, { useMemo } from "react"
import { ChevronLeft, ChevronRight, Flame, Trophy, X } from "lucide-react"
import { Link } from "@/lib/router"
import { useAuthorization } from "@/shared/hooks/auth/useAuthorization"
import type {
  SalesRepCalendarResult,
  SalesRepDayActivityResult,
} from "../models/salesRepPerformance"
import { formatCompactLkr, formatLkr } from "../utils/performanceFormatters"

interface RepPerformanceCalendarProps {
  calendar: SalesRepCalendarResult | null
  calYear: number
  calMonth: number
  loading: boolean
  error: string | null
  selectedDate: string | null
  dayActivity: SalesRepDayActivityResult | null
  dayLoading: boolean
  dayError: string | null
  onPrevMonth: () => void
  onNextMonth: () => void
  onGoToCurrentMonth: () => void
  onSelectDate: (date: string) => void
  onClearSelectedDate: () => void
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

export function RepPerformanceCalendar({
  calendar,
  calYear,
  calMonth,
  loading,
  error,
  selectedDate,
  dayActivity,
  dayLoading,
  dayError,
  onPrevMonth,
  onNextMonth,
  onGoToCurrentMonth,
  onSelectDate,
  onClearSelectedDate,
}: RepPerformanceCalendarProps) {
  const { hasPermission } = useAuthorization()
  const canViewSo = hasPermission("so.view")
  const canViewInquiries = hasPermission("inquiry.view")
  const monthLabel = `${MONTH_NAMES[Math.max(0, Math.min(11, calMonth - 1))]} ${calYear}`

  const leadingBlanks = useMemo(() => {
    if (!calendar || calendar.days.length === 0) return 0
    return calendar.days[0].dayOfWeek
  }, [calendar])

  return (
    <section className="panel srp-calendar-panel" aria-label="Sales activity calendar">
      <div className="srp-panel-head">
        <div>
          <h2 className="srp-table-title">Monthly Activity &amp; Quota Calendar</h2>
          <p className="srp-table-subtitle">
            Click any day to inspect orders, inquiries, and completed deliveries recorded on that date.
          </p>
        </div>

        <div className="srp-cal-nav">
          <button
            type="button"
            className="secondary-button"
            onClick={onPrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="srp-cal-month-label">{monthLabel}</span>
          <button
            type="button"
            className="secondary-button"
            onClick={onNextMonth}
            aria-label="Next month"
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={onGoToCurrentMonth}
          >
            Today
          </button>
        </div>
      </div>

      {/* Streak & Summary Strip */}
      {calendar && (
        <div className="srp-cal-summary-strip">
          <div className="srp-cal-summary-chip">
            <span className="srp-cal-chip-label">Active Selling Days</span>
            <strong className="srp-cal-chip-value">{calendar.summary.activeSellingDays}</strong>
          </div>
          <div className="srp-cal-summary-chip">
            <span className="srp-cal-chip-label">Quota Met Days</span>
            <strong className="srp-cal-chip-value srp-cal-chip-green">
              {calendar.summary.quotaMetDays}
            </strong>
          </div>
          <div className="srp-cal-summary-chip">
            <span className="srp-cal-chip-label">
              <Flame size={13} aria-hidden="true" /> Current Streak
            </span>
            <strong className="srp-cal-chip-value">
              {calendar.summary.currentStreak}{" "}
              {calendar.summary.currentStreak === 1 ? "day" : "days"}
            </strong>
          </div>
          <div className="srp-cal-summary-chip">
            <span className="srp-cal-chip-label">Longest Streak</span>
            <strong className="srp-cal-chip-value">
              {calendar.summary.longestStreak}{" "}
              {calendar.summary.longestStreak === 1 ? "day" : "days"}
            </strong>
          </div>
          <div className="srp-cal-summary-chip">
            <span className="srp-cal-chip-label">
              <Trophy size={13} aria-hidden="true" /> Best Day
            </span>
            <strong className="srp-cal-chip-value">
              {calendar.summary.bestDay
                ? `${calendar.summary.bestDay.date} (${formatCompactLkr(calendar.summary.bestDay.approvedRevenue)})`
                : "—"}
            </strong>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="srp-cal-legend">
        <span className="srp-legend-item">
          <span className="srp-cal-swatch is-quota-met" /> Quota Met
        </span>
        <span className="srp-legend-item">
          <span className="srp-cal-swatch is-sales" /> Sales Recorded
        </span>
        <span className="srp-legend-item">
          <span className="srp-cal-swatch is-inquiries" /> Inquiries / Deliveries
        </span>
        <span className="srp-legend-item">
          <span className="srp-cal-swatch is-none" /> No Activity
        </span>
      </div>

      {error && (
        <div className="srp-error-banner" role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading && !calendar ? (
        <div className="srp-empty-state">Loading monthly calendar…</div>
      ) : calendar ? (
        <div className="srp-cal-grid-wrap">
          <div className="srp-cal-grid" role="grid" aria-label={`Activity calendar for ${monthLabel}`}>
            {WEEKDAYS.map((day) => (
              <div key={day} className="srp-cal-weekday" role="columnheader">
                {day}
              </div>
            ))}

            {Array.from({ length: leadingBlanks }).map((_, i) => (
              <div key={`blank-${i}`} className="srp-cal-cell is-blank" aria-hidden="true" />
            ))}

            {calendar.days.map((day) => {
              const isFuture = day.heatLevel === "future"
              const isSelected = selectedDate === day.date
              const heatClass =
                day.heatLevel === "quota_met"
                  ? "is-quota-met"
                  : day.heatLevel === "sales"
                    ? "is-sales"
                    : day.heatLevel === "inquiries"
                      ? "is-inquiries"
                      : isFuture
                        ? "is-future"
                        : "is-none"

              return (
                <button
                  key={day.date}
                  type="button"
                  disabled={isFuture}
                  className={`srp-cal-cell ${heatClass}${isSelected ? " is-selected" : ""}`}
                  onClick={() => onSelectDate(day.date)}
                  title={
                    isFuture
                      ? `${day.date} (Upcoming)`
                      : `${day.date}: ${formatLkr(day.approvedRevenue)} (${day.orderCount} orders, ${day.inquiryCount} inquiries, ${day.completedDeliveries} deliveries)`
                  }
                >
                  <div className="srp-cal-cell-top">
                    <span className="srp-cal-day-num">{day.dayOfMonth}</span>
                    {day.orderCount > 0 && (
                      <span className="srp-cal-count-pill">{day.orderCount} SO</span>
                    )}
                  </div>

                  {day.approvedRevenue > 0 ? (
                    <span className="srp-cal-cell-rev">
                      {formatCompactLkr(day.approvedRevenue)}
                    </span>
                  ) : day.inquiryCount > 0 ? (
                    <span className="srp-cal-cell-inq">
                      {day.inquiryCount} {day.inquiryCount === 1 ? "inq" : "inqs"}
                    </span>
                  ) : day.completedDeliveries > 0 ? (
                    <span className="srp-cal-cell-inq">
                      {day.completedDeliveries} del
                    </span>
                  ) : (
                    <span className="srp-cal-cell-empty">—</span>
                  )}

                  {day.dailyTarget > 0 && !isFuture && (
                    <span className="srp-cal-cell-target">
                      Goal {formatCompactLkr(day.dailyTarget)}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {/* Single-Day Activity Inspector */}
      {selectedDate && (
        <div className="srp-day-inspector" aria-live="polite">
          <div className="srp-day-inspector-head">
            <div>
              <h3 className="srp-table-title">Activity Detail · {selectedDate}</h3>
              <p className="srp-table-subtitle">
                All orders, inquiries, and completed deliveries attributed on this date.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={onClearSelectedDate}
              aria-label="Close day detail"
            >
              <X size={15} /> Close
            </button>
          </div>

          {dayLoading ? (
            <p className="srp-stat-sub">Loading day activity…</p>
          ) : dayError ? (
            <p className="srp-violation-warn">{dayError}</p>
          ) : dayActivity ? (
            <div className="srp-day-inspector-grid">
              {/* Orders */}
              <div className="srp-day-block srp-day-block--orders">
                <h4 className="srp-day-block-title">
                  Sales Orders ({dayActivity.orders.length})
                </h4>
                {dayActivity.orders.length === 0 ? (
                  <p className="srp-stat-sub">No sales orders on this date.</p>
                ) : (
                  <ul className="srp-day-list">
                    {dayActivity.orders.map((o) => (
                      <li key={o.SoID} className="srp-day-list-item">
                        <div>
                          {canViewSo ? (
                            <Link to={`/sales-orders/${o.SoID}`} className="srp-link">
                              SO #{o.SoID}
                            </Link>
                          ) : (
                            <strong>SO #{o.SoID}</strong>
                          )}{" "}
                          · {o.CustomerName}
                          <div className="srp-metric-secondary">
                            {o.Units} units · Settled {formatLkr(o.SettledAmount)}
                          </div>
                        </div>
                        <strong>{formatLkr(o.NetTotal)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Inquiries */}
              <div className="srp-day-block srp-day-block--inquiries">
                <h4 className="srp-day-block-title">
                  Inquiries ({dayActivity.inquiries.length})
                </h4>
                {dayActivity.inquiries.length === 0 ? (
                  <p className="srp-stat-sub">No inquiries logged on this date.</p>
                ) : (
                  <ul className="srp-day-list">
                    {dayActivity.inquiries.map((inq) => (
                      <li key={inq.InquiryID} className="srp-day-list-item">
                        <div>
                          {canViewInquiries ? (
                            <Link to={`/inquiries/${inq.InquiryID}`} className="srp-link">
                              Inquiry #{inq.InquiryID}
                            </Link>
                          ) : (
                            <strong>Inquiry #{inq.InquiryID}</strong>
                          )}{" "}
                          · {inq.CustomerName}
                          <div className="srp-metric-secondary">
                            {inq.Units} units ·{" "}
                            {inq.ConvertedSOID ? `Converted to SO #${inq.ConvertedSOID}` : "Open"}
                          </div>
                        </div>
                        <strong>{formatLkr(inq.EstimatedTotal)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Deliveries */}
              <div className="srp-day-block srp-day-block--deliveries">
                <h4 className="srp-day-block-title">
                  Deliveries ({dayActivity.deliveries.length})
                </h4>
                {dayActivity.deliveries.length === 0 ? (
                  <p className="srp-stat-sub">No deliveries recorded on this date.</p>
                ) : (
                  <ul className="srp-day-list">
                    {dayActivity.deliveries.map((del) => (
                      <li key={del.DeliveryID} className="srp-day-list-item">
                        <div>
                          {canViewSo ? (
                            <Link to={`/sales-orders/${del.SoID}`} className="srp-link">
                              {del.GatePassNo || `Delivery #${del.DeliveryID}`}
                            </Link>
                          ) : (
                            <strong>{del.GatePassNo || `Delivery #${del.DeliveryID}`}</strong>
                          )}{" "}
                          · {del.CustomerName}
                          <div className="srp-metric-secondary">
                            SO #{del.SoID} · {del.Units} units
                          </div>
                        </div>
                        <strong>{formatLkr(del.Amount)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  )
}
