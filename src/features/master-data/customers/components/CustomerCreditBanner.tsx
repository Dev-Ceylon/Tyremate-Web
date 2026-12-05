import { useAuthorization } from "../../../../shared/hooks/auth/useAuthorization"
import type {
  CreditOverridePayload,
  CustomerCreditEvaluation,
} from "../models/customerCredit"

type CustomerCreditBannerProps = {
  evaluation: CustomerCreditEvaluation | null
  loading?: boolean
  error?: string | null
  mode: "sales-order" | "inquiry"
  override?: CreditOverridePayload
  onChangeOverride?: (next: CreditOverridePayload) => void
  disabled?: boolean
}

function formatLkr(value: number): string {
  return `LKR ${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function CustomerCreditBanner({
  evaluation,
  loading = false,
  error = null,
  mode,
  override,
  onChangeOverride,
  disabled = false,
}: CustomerCreditBannerProps) {
  const { hasPermission } = useAuthorization()
  const canApproveCreditOverride = hasPermission("violations.approve")

  if (error) {
    return (
      <div className="credit-health-banner credit-health-banner-warning" role="status">
        <div className="credit-health-banner-top">
          <span className="credit-health-title">Credit Check Unavailable</span>
          <span className="status-badge status-pending">Warning</span>
        </div>
        <p className="credit-health-note">{error}</p>
      </div>
    )
  }

  if (!evaluation) {
    if (!loading) return null
    return (
      <div className="credit-health-banner credit-health-banner-neutral" role="status">
        <div className="credit-health-banner-top">
          <span className="credit-health-title">Checking customer credit standing…</span>
          <span className="tm-spinner tm-spinner-xs" aria-hidden="true" />
        </div>
      </div>
    )
  }

  const { summary, status, breaches, warnings } = evaluation
  const hasLimit = summary.creditLimit !== null
  const hasHold = summary.creditHold === 1
  const hasOverdue = summary.overdueBalance > 0.01
  const isBlocked = status === "BLOCKED"
  const isWarning = status === "WARNING" || (mode === "inquiry" && (hasHold || hasOverdue))

  const toneClass = isBlocked
    ? "credit-health-banner-blocked"
    : isWarning
      ? "credit-health-banner-warning"
      : "credit-health-banner-ok"

  const badgeClass = isBlocked
    ? "status-badge status-cancelled"
    : isWarning
      ? "status-badge status-pending"
      : "status-badge status-completed"

  const badgeLabel = hasHold
    ? "Credit Hold"
    : isBlocked
      ? "Credit Blocked"
      : isWarning
        ? "Credit Warning"
        : "Credit OK"

  const issues = [...breaches, ...warnings]
  const overrideApproved = Boolean(override?.approved)
  const overrideReason = override?.reason ?? ""

  return (
    <section
      className={`credit-health-banner ${toneClass}`}
      aria-live="polite"
      aria-label="Customer Credit Standing"
    >
      <div className="credit-health-banner-top">
        <div className="credit-health-title-group">
          <span className="credit-health-title">
            Customer Credit Standing
            {loading ? " (updating…)" : ""}
          </span>
          <span className="credit-health-terms">
            Terms: {summary.creditPeriodDays > 0 ? `Net ${summary.creditPeriodDays}d` : "Cash / Due on Invoice"}
          </span>
        </div>
        <span className={badgeClass}>{badgeLabel}</span>
      </div>

      <div className="credit-health-metrics">
        <div className="credit-health-metric">
          <span className="credit-health-metric-label">Credit Limit</span>
          <span className="credit-health-metric-value">
            {hasLimit ? formatLkr(summary.creditLimit ?? 0) : "Unlimited"}
          </span>
        </div>

        <div className="credit-health-metric">
          <span className="credit-health-metric-label">Current Exposure</span>
          <span className="credit-health-metric-value">
            {formatLkr(summary.netExposure)}
          </span>
          {summary.uninvoicedSOExposure > 0.01 || summary.availableStoreCredit > 0.01 ? (
            <span className="credit-health-metric-sub">
              Inv {formatLkr(summary.unpaidInvoiceBalance)}
              {summary.uninvoicedSOExposure > 0.01
                ? ` + Open SO ${formatLkr(summary.uninvoicedSOExposure)}`
                : ""}
              {summary.availableStoreCredit > 0.01
                ? ` - Credit ${formatLkr(summary.availableStoreCredit)}`
                : ""}
            </span>
          ) : null}
        </div>

        {summary.orderTotal > 0.01 ? (
          <div className="credit-health-metric">
            <span className="credit-health-metric-label">Projected Exposure</span>
            <span
              className={`credit-health-metric-value ${
                hasLimit && summary.projectedExposure > (summary.creditLimit ?? 0) + 0.01
                  ? "credit-health-value-danger"
                  : ""
              }`}
            >
              {formatLkr(summary.projectedExposure)}
            </span>
          </div>
        ) : null}

        <div className="credit-health-metric">
          <span className="credit-health-metric-label">Available Credit</span>
          <span
            className={`credit-health-metric-value ${
              summary.availableCredit !== null && summary.availableCredit < 0
                ? "credit-health-value-danger"
                : ""
            }`}
          >
            {summary.availableCredit !== null ? formatLkr(summary.availableCredit) : "No Cap"}
          </span>
        </div>

        <div className="credit-health-metric">
          <span className="credit-health-metric-label">Overdue Balance</span>
          <span
            className={`credit-health-metric-value ${
              hasOverdue ? "credit-health-value-danger" : ""
            }`}
          >
            {hasOverdue ? formatLkr(summary.overdueBalance) : "None"}
          </span>
          {hasOverdue ? (
            <span className="credit-health-metric-sub">
              {summary.overdueInvoiceCount} inv · oldest {summary.maxDaysOverdue}d
            </span>
          ) : null}
        </div>
      </div>

      {issues.length > 0 ? (
        <ul className="credit-health-issues">
          {issues.map((item, idx) => (
            <li key={`${item.code}-${idx}`}>{item.message}</li>
          ))}
        </ul>
      ) : null}

      {mode === "inquiry" && (isBlocked || isWarning) ? (
        <p className="credit-health-note">
          Heads-up for Sales Rep: You can still save this inquiry, but converting it to a credit Sales Order will require payment clearance or Manager/Admin approval.
        </p>
      ) : null}

      {mode === "sales-order" && isBlocked ? (
        <div className="credit-health-override-box">
          <p className="credit-health-note">
            Collecting 100% upfront cash or bank transfer payment lets this order proceed without credit approval.
          </p>

          {canApproveCreditOverride && onChangeOverride ? (
            <div className="credit-health-override-controls">
              <label className="credit-health-override-toggle">
                <input
                  type="checkbox"
                  checked={overrideApproved}
                  onChange={(e) =>
                    onChangeOverride({
                      approved: e.target.checked,
                      reason: e.target.checked ? overrideReason : "",
                    })
                  }
                  disabled={disabled}
                />
                <span>Override credit block (Manager / Admin approval — logged for audit)</span>
              </label>

              {overrideApproved ? (
                <label className="field-label credit-health-override-reason">
                  Override Reason *
                  <input
                    className="text-input"
                    type="text"
                    value={overrideReason}
                    onChange={(e) =>
                      onChangeOverride({
                        approved: true,
                        reason: e.target.value,
                      })
                    }
                    placeholder="Enter reason (e.g. Cheque promised tomorrow, Director approved)"
                    disabled={disabled}
                    required
                  />
                </label>
              ) : null}
            </div>
          ) : (
            <p className="credit-health-restricted-note">
              Credit override requires Manager or Admin approval, or 100% upfront cash/bank payment.
            </p>
          )}
        </div>
      ) : null}
    </section>
  )
}
