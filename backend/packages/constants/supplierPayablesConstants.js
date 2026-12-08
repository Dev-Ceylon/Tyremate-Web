const SUPPLIER_BILL_CATEGORIES = Object.freeze({
  TYRE: "tyre",
  BATTERY: "battery",
  GENERAL: "general",
})

const SUPPLIER_BILL_STATUSES = Object.freeze({
  UNPAID: "UNPAID",
  PARTIALLY_PAID: "PARTIALLY_PAID",
  PAID: "PAID",
  CANCELLED: "CANCELLED",
})

const SUPPLIER_PAYMENT_METHODS = Object.freeze({
  CASH: "CASH",
  BANK_TRANSFER: "BANK_TRANSFER",
  CHEQUE: "CHEQUE",
})

const SUPPLIER_PAYMENT_METHOD_LABELS = Object.freeze({
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE: "Cheque / PDC",
})

const SUPPLIER_PAYMENT_STATUSES = Object.freeze({
  CLEARED: "CLEARED",
  PENDING: "PENDING",
  BOUNCED: "BOUNCED",
  CANCELLED: "CANCELLED",
})

const SUPPLIER_DEBIT_NOTE_STATUSES = Object.freeze({
  APPLIED: "APPLIED",
  CANCELLED: "CANCELLED",
})

const AP_AGING_BUCKETS = Object.freeze({
  CURRENT: "CURRENT",
  DAYS_1_30: "DAYS_1_30",
  DAYS_31_60: "DAYS_31_60",
  DAYS_61_90: "DAYS_61_90",
  DAYS_90_PLUS: "DAYS_90_PLUS",
})

const AP_AGING_BUCKET_LABELS = Object.freeze({
  CURRENT: "Current (Not Yet Due)",
  DAYS_1_30: "1–30 Days Overdue",
  DAYS_31_60: "31–60 Days Overdue",
  DAYS_61_90: "61–90 Days Overdue",
  DAYS_90_PLUS: "90+ Days Overdue",
})

const AP_DOC_PREFIXES = Object.freeze({
  BILL: "BILL",
  PAYMENT: "SPAY",
  DEBIT_NOTE: "SDN",
})

const DEFAULT_SUPPLIER_CREDIT_TERM_DAYS = 30

const isValidBillCategory = (value) =>
  Object.values(SUPPLIER_BILL_CATEGORIES).includes(String(value || "").toLowerCase())

const isValidBillStatus = (value) =>
  Object.values(SUPPLIER_BILL_STATUSES).includes(String(value || "").toUpperCase())

const isValidPaymentMethod = (value) =>
  Object.values(SUPPLIER_PAYMENT_METHODS).includes(String(value || "").toUpperCase())

const isValidPaymentStatus = (value) =>
  Object.values(SUPPLIER_PAYMENT_STATUSES).includes(String(value || "").toUpperCase())

module.exports = {
  SUPPLIER_BILL_CATEGORIES,
  SUPPLIER_BILL_STATUSES,
  SUPPLIER_PAYMENT_METHODS,
  SUPPLIER_PAYMENT_METHOD_LABELS,
  SUPPLIER_PAYMENT_STATUSES,
  SUPPLIER_DEBIT_NOTE_STATUSES,
  AP_AGING_BUCKETS,
  AP_AGING_BUCKET_LABELS,
  AP_DOC_PREFIXES,
  DEFAULT_SUPPLIER_CREDIT_TERM_DAYS,
  isValidBillCategory,
  isValidBillStatus,
  isValidPaymentMethod,
  isValidPaymentStatus,
}
