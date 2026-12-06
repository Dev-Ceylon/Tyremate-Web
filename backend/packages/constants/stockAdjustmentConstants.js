// Audited Stock Adjustment constants — single source of truth for reason codes & statuses.

const STOCK_ADJUSTMENT_CATEGORIES = {
  TYRE: "tyre",
  BATTERY: "battery",
}

const STOCK_ADJUSTMENT_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
}

const STOCK_ADJUSTMENT_STATUS_LABELS = {
  [STOCK_ADJUSTMENT_STATUSES.PENDING]: "Pending Approval",
  [STOCK_ADJUSTMENT_STATUSES.APPROVED]: "Approved",
  [STOCK_ADJUSTMENT_STATUSES.REJECTED]: "Rejected",
}

const STOCK_ADJUSTMENT_REASONS = {
  STOCK_TAKE: "STOCK_TAKE",
  DAMAGED: "DAMAGED",
  EXPIRED: "EXPIRED",
  LOSS_THEFT: "LOSS_THEFT",
  FOUND: "FOUND",
  CORRECTION: "CORRECTION",
}

const STOCK_ADJUSTMENT_REASON_LABELS = {
  [STOCK_ADJUSTMENT_REASONS.STOCK_TAKE]: "Physical Stock-Take Variance",
  [STOCK_ADJUSTMENT_REASONS.DAMAGED]: "Damaged in Warehouse",
  [STOCK_ADJUSTMENT_REASONS.EXPIRED]: "Expired / Dead Stock",
  [STOCK_ADJUSTMENT_REASONS.LOSS_THEFT]: "Loss / Theft / Shrinkage",
  [STOCK_ADJUSTMENT_REASONS.FOUND]: "Unrecorded Stock Found",
  [STOCK_ADJUSTMENT_REASONS.CORRECTION]: "Administrative Correction",
}

const STOCK_ADJUSTMENT_DOC_PREFIX = "ADJ"

const isValidAdjustmentCategory = (value) =>
  value === STOCK_ADJUSTMENT_CATEGORIES.TYRE || value === STOCK_ADJUSTMENT_CATEGORIES.BATTERY

const isValidAdjustmentStatus = (value) =>
  Object.values(STOCK_ADJUSTMENT_STATUSES).includes(value)

const isValidAdjustmentReason = (value) =>
  Object.values(STOCK_ADJUSTMENT_REASONS).includes(value)

module.exports = {
  STOCK_ADJUSTMENT_CATEGORIES,
  STOCK_ADJUSTMENT_STATUSES,
  STOCK_ADJUSTMENT_STATUS_LABELS,
  STOCK_ADJUSTMENT_REASONS,
  STOCK_ADJUSTMENT_REASON_LABELS,
  STOCK_ADJUSTMENT_DOC_PREFIX,
  isValidAdjustmentCategory,
  isValidAdjustmentStatus,
  isValidAdjustmentReason,
}
