const creditControlRepo = require("../repositories/customerCreditControlRepository")
const soPolicyViolationRepo = require("../repositories/soPolicyViolationRepository")
const { POLICY_VIOLATION_CODES } = require("../constants/policyViolationConstants")

const TOLERANCE = 0.01

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

const localToday = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

const formatLkr = (value) =>
  `LKR ${new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)}`

const canApproveCreditOverride = (ctx) => {
  const user = ctx?.user
  if (!user) return false
  const perms = Array.isArray(user.permissions) ? user.permissions : []
  if (perms.includes("god") || perms.includes("violations.approve")) {
    return true
  }
  const roles = Array.isArray(user.roles) ? user.roles : []
  return roles.some((r) => [0, 1, 2].includes(Number(r.roleId)))
}

/**
 * Computes settled upfront cash/bank amount from a sales order payment payload.
 * Uncleared cheques do not reduce credit exposure until cleared.
 */
const computeSettledUpfrontFromPayment = (payment) => {
  if (!payment || typeof payment !== "object") return 0
  let settled = 0
  if (payment.CashPayment) {
    const received = Number(payment.CashPayment.AmountReceived ?? 0)
    const change = Number(payment.CashPayment.BalanceToReturn ?? 0)
    if (Number.isFinite(received) && Number.isFinite(change)) {
      settled += Math.max(0, received - change)
    }
  }
  if (payment.BankTransferPayment) {
    const amount = Number(payment.BankTransferPayment.Amount ?? 0)
    if (Number.isFinite(amount) && amount > 0) {
      settled += amount
    }
  }
  if (payment.ChequePayment && Number(payment.ChequePayment.Collected) === 1) {
    const amount = Number(payment.ChequePayment.Amount ?? 0)
    if (Number.isFinite(amount) && amount > 0) {
      settled += amount
    }
  }
  return round2(settled)
}

exports.canApproveCreditOverride = canApproveCreditOverride
exports.computeSettledUpfrontFromPayment = computeSettledUpfrontFromPayment

exports.getCustomerCreditSnapshot = (customerId, asOfDate = null) => {
  const parsedId = Number(customerId)
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new Error("Valid customer id is required")
  }
  const effectiveDate = asOfDate && /^\d{4}-\d{2}-\d{2}$/.test(asOfDate) ? asOfDate : localToday()
  const snapshot = creditControlRepo.getCustomerCreditSnapshot(parsedId, effectiveDate)
  if (!snapshot) {
    throw new Error("Customer not found")
  }
  const netExposure = Math.max(
    0,
    round2(snapshot.UnpaidInvoiceBalance + snapshot.UninvoicedSOExposure - snapshot.AvailableStoreCredit)
  )
  const availableCredit =
    snapshot.CreditLimit !== null ? round2(snapshot.CreditLimit - netExposure) : null

  return {
    ...snapshot,
    AsOfDate: effectiveDate,
    NetExposure: netExposure,
    AvailableCredit: availableCredit,
  }
}

/**
 * Evaluates whether a proposed Sales Order (or Inquiry) breaches the customer's
 * credit hold, overdue invoice policy, or credit limit.
 */
exports.evaluateOrderCredit = ({
  customerId,
  orderTotal = 0,
  upfrontPayment = 0,
  asOfDate = null,
} = {}) => {
  if (!customerId) {
    return null
  }
  const snapshot = exports.getCustomerCreditSnapshot(customerId, asOfDate)
  const safeOrderTotal = Math.max(0, round2(orderTotal))
  const safeUpfront = Math.max(0, round2(upfrontPayment))
  const netOrderCredit = Math.max(0, round2(safeOrderTotal - safeUpfront))
  const projectedExposure = round2(snapshot.NetExposure + netOrderCredit)

  const breaches = []
  const warnings = []

  if (snapshot.CreditHold === 1) {
    const reasonSuffix = snapshot.CreditHoldReason ? ` (${snapshot.CreditHoldReason})` : ""
    const item = {
      code: POLICY_VIOLATION_CODES.CREDIT_HOLD,
      message: `Customer account is on Credit Hold${reasonSuffix}`,
      creditHoldReason: snapshot.CreditHoldReason,
    }
    if (netOrderCredit > TOLERANCE) {
      breaches.push(item)
    } else {
      warnings.push({
        ...item,
        message:
          safeOrderTotal > TOLERANCE
            ? `${item.message} — permitted because order is fully covered upfront`
            : `${item.message} — new credit orders will be blocked until resolved`,
      })
    }
  }

  if (snapshot.OverdueBalance > TOLERANCE) {
    const item = {
      code: POLICY_VIOLATION_CODES.OVERDUE_BALANCE,
      message: `Customer has ${formatLkr(snapshot.OverdueBalance)} overdue across ${snapshot.OverdueInvoiceCount} invoice(s) (oldest ${snapshot.MaxDaysOverdue} days overdue)`,
      overdueAmount: snapshot.OverdueBalance,
      overdueInvoiceCount: snapshot.OverdueInvoiceCount,
      maxDaysOverdue: snapshot.MaxDaysOverdue,
    }
    if (netOrderCredit > TOLERANCE) {
      breaches.push(item)
    } else {
      warnings.push({
        ...item,
        message:
          safeOrderTotal > TOLERANCE
            ? `${item.message} — upfront payment covers this order`
            : `${item.message} — new credit orders will require settlement or manager approval`,
      })
    }
  }

  if (snapshot.CreditLimit !== null) {
    if (netOrderCredit > TOLERANCE && projectedExposure > snapshot.CreditLimit + TOLERANCE) {
      const excess = round2(projectedExposure - snapshot.CreditLimit)
      breaches.push({
        code: POLICY_VIOLATION_CODES.CREDIT_LIMIT_EXCEEDED,
        message: `Credit limit exceeded: projected exposure ${formatLkr(projectedExposure)} exceeds limit ${formatLkr(snapshot.CreditLimit)} by ${formatLkr(excess)}`,
        limit: snapshot.CreditLimit,
        currentExposure: snapshot.NetExposure,
        projectedExposure,
        excess,
      })
    } else if (snapshot.CreditLimit > 0 && projectedExposure >= snapshot.CreditLimit * 0.85) {
      warnings.push({
        code: POLICY_VIOLATION_CODES.CREDIT_LIMIT_EXCEEDED,
        message: `Approaching credit limit: projected exposure ${formatLkr(projectedExposure)} of ${formatLkr(snapshot.CreditLimit)}`,
        limit: snapshot.CreditLimit,
        projectedExposure,
      })
    }
  }

  const status = breaches.length > 0 ? "BLOCKED" : warnings.length > 0 ? "WARNING" : "OK"

  return {
    customerId: snapshot.CustomerID,
    customerCode: snapshot.CustomerCode,
    customerName: snapshot.Name,
    status,
    breaches,
    warnings,
    summary: {
      creditLimit: snapshot.CreditLimit,
      creditPeriodDays: snapshot.CreditPeriodDays,
      creditHold: snapshot.CreditHold,
      creditHoldReason: snapshot.CreditHoldReason,
      unpaidInvoiceCount: snapshot.UnpaidInvoiceCount,
      unpaidInvoiceBalance: snapshot.UnpaidInvoiceBalance,
      uninvoicedSOExposure: snapshot.UninvoicedSOExposure,
      availableStoreCredit: snapshot.AvailableStoreCredit,
      netExposure: snapshot.NetExposure,
      orderTotal: safeOrderTotal,
      upfrontPayment: safeUpfront,
      netOrderCredit,
      projectedExposure,
      availableCredit: snapshot.AvailableCredit,
      overdueInvoiceCount: snapshot.OverdueInvoiceCount,
      overdueBalance: snapshot.OverdueBalance,
      maxDaysOverdue: snapshot.MaxDaysOverdue,
      oldestOverdueDueDate: snapshot.OldestOverdueDueDate,
    },
  }
}

/**
 * Validates credit rules before creating a Sales Order.
 * Throws if breached and not overridden by an authorized approver with a reason.
 */
exports.enforceOrderCredit = ({
  customerId,
  orderTotal,
  upfrontPayment = 0,
  creditOverride = null,
  approvedInquiryViolationCodes = null,
  ctx = null,
} = {}) => {
  if (!customerId) {
    return { evaluation: null, overrideApproved: false, overrideReason: null }
  }

  const evaluation = exports.evaluateOrderCredit({
    customerId,
    orderTotal,
    upfrontPayment,
  })

  if (!evaluation || evaluation.breaches.length === 0) {
    return { evaluation, overrideApproved: false, overrideReason: null }
  }

  const suppressedCodes =
    approvedInquiryViolationCodes instanceof Set ? approvedInquiryViolationCodes : new Set()
  const remainingBreaches = evaluation.breaches.filter((b) => !suppressedCodes.has(b.code))

  // All credit breaches were already approved on the linked inquiry — allow without re-logging.
  if (remainingBreaches.length === 0) {
    return { evaluation, overrideApproved: false, overrideReason: null }
  }

  const wantsOverride = Boolean(creditOverride && (creditOverride.approved || creditOverride.Approved))
  if (wantsOverride) {
    if (!canApproveCreditOverride(ctx)) {
      throw new Error(
        "You do not have permission to override customer credit controls (violations.approve)"
      )
    }
    const reason = String(creditOverride.reason ?? creditOverride.Reason ?? "").trim()
    if (!reason) {
      throw new Error("An override reason is required when approving a customer credit breach")
    }
    return { evaluation, overrideApproved: true, overrideReason: reason }
  }

  const breachText = remainingBreaches.map((b) => b.message).join("; ")
  throw new Error(`Order blocked by credit control: ${breachText}.`)
}

/**
 * Logs one pre-approved SOPolicyViolation row per credit breach when a
 * Manager/Admin overrides credit control on a Sales Order.
 */
exports.recordCreditOverrideViolations = ({
  soId,
  customerId,
  evaluation,
  overrideReason,
  suppressedViolationCodes = null,
  ctx,
}) => {
  if (!evaluation || !Array.isArray(evaluation.breaches) || evaluation.breaches.length === 0) {
    return []
  }
  const suppressed =
    suppressedViolationCodes instanceof Set ? suppressedViolationCodes : new Set()
  const breachesToRecord = evaluation.breaches.filter((b) => !suppressed.has(b.code))
  if (breachesToRecord.length === 0) {
    return []
  }

  const actor = ctx?.user?.displayName || ctx?.user?.username || ctx?.changedBy || "System"
  const nowIso = new Date().toISOString()

  return breachesToRecord.map((breach) =>
    soPolicyViolationRepo.insertSOPolicyViolation({
      SoID: soId,
      SoTyreID: null,
      TyreID: null,
      CustomerID: customerId,
      ViolationTypeCode: breach.code,
      Qty: 1,
      Price: evaluation.summary.orderTotal,
      Details: `${breach.message} | Projected exposure: ${formatLkr(evaluation.summary.projectedExposure)}`,
      IsApproved: 1,
      ApproveNote: overrideReason,
      ApprovedBy: actor,
      ApprovedDateTime: nowIso,
      ResponsibleUser: actor,
    })
  )
}

/**
 * Re-checks Credit Hold before issuing an unpaid/credit Gate Pass.
 */
exports.assertGatePassCreditClearance = ({
  soId,
  customerId,
  shortfall = 0,
  creditOverride = null,
  ctx = null,
} = {}) => {
  if (!customerId || Number(shortfall) <= TOLERANCE) {
    return { overrideRecorded: false }
  }

  const snapshot = exports.getCustomerCreditSnapshot(customerId)
  if (snapshot.CreditHold !== 1) {
    return { overrideRecorded: false }
  }

  const wantsOverride = Boolean(creditOverride && (creditOverride.approved || creditOverride.Approved))
  if (wantsOverride) {
    if (!canApproveCreditOverride(ctx)) {
      throw new Error("You do not have permission to override a Credit Hold on Gate Pass dispatch (violations.approve)")
    }
    const reason = String(creditOverride.reason ?? creditOverride.Reason ?? "").trim()
    if (!reason) {
      throw new Error("An override reason is required to issue a Gate Pass for an account on Credit Hold")
    }
    const actor = ctx?.user?.displayName || ctx?.user?.username || ctx?.changedBy || "System"
    soPolicyViolationRepo.insertSOPolicyViolation({
      SoID: soId,
      SoTyreID: null,
      TyreID: null,
      CustomerID: customerId,
      ViolationTypeCode: POLICY_VIOLATION_CODES.CREDIT_HOLD,
      Qty: 1,
      Price: round2(shortfall),
      Details: `Gate pass issued with unpaid shortfall ${formatLkr(shortfall)} while customer is on Credit Hold${snapshot.CreditHoldReason ? ` (${snapshot.CreditHoldReason})` : ""}`,
      IsApproved: 1,
      ApproveNote: reason,
      ApprovedBy: actor,
      ApprovedDateTime: new Date().toISOString(),
      ResponsibleUser: actor,
    })
    return { overrideRecorded: true }
  }

  const reasonSuffix = snapshot.CreditHoldReason ? ` (${snapshot.CreditHoldReason})` : ""
  throw new Error(
    `Gate pass blocked: Customer account is on Credit Hold${reasonSuffix}. Settle the ${formatLkr(shortfall)} shortfall or request a Manager/Admin credit override.`
  )
}
