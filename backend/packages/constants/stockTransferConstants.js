// Stock Transfer Note (STN) constants — single source of truth for categories & statuses.

const STOCK_TRANSFER_CATEGORIES = {
  TYRE: "tyre",
  BATTERY: "battery",
}

const STOCK_TRANSFER_STATUSES = {
  DRAFT: "DRAFT",
  IN_TRANSIT: "IN_TRANSIT",
  RECEIVED: "RECEIVED",
  PARTIAL_RECEIVED: "PARTIAL_RECEIVED",
  CANCELLED: "CANCELLED",
}

const STOCK_TRANSFER_STATUS_LABELS = {
  [STOCK_TRANSFER_STATUSES.DRAFT]: "Draft",
  [STOCK_TRANSFER_STATUSES.IN_TRANSIT]: "In Transit",
  [STOCK_TRANSFER_STATUSES.RECEIVED]: "Received",
  [STOCK_TRANSFER_STATUSES.PARTIAL_RECEIVED]: "Partial Received",
  [STOCK_TRANSFER_STATUSES.CANCELLED]: "Cancelled",
}

const STOCK_TRANSFER_DOC_PREFIX = "STN"

const isValidTransferCategory = (value) =>
  value === STOCK_TRANSFER_CATEGORIES.TYRE || value === STOCK_TRANSFER_CATEGORIES.BATTERY

const isValidTransferStatus = (value) =>
  Object.values(STOCK_TRANSFER_STATUSES).includes(value)

module.exports = {
  STOCK_TRANSFER_CATEGORIES,
  STOCK_TRANSFER_STATUSES,
  STOCK_TRANSFER_STATUS_LABELS,
  STOCK_TRANSFER_DOC_PREFIX,
  isValidTransferCategory,
  isValidTransferStatus,
}
