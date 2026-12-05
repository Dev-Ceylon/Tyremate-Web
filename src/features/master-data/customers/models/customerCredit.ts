export type CreditBreachCode = "crdh" | "crdl" | "ovdu"

export type CustomerCreditBreach = {
  code: CreditBreachCode
  message: string
  creditHoldReason?: string | null
  limit?: number
  currentExposure?: number
  projectedExposure?: number
  excess?: number
  overdueAmount?: number
  overdueInvoiceCount?: number
  maxDaysOverdue?: number
}

export type CustomerCreditSnapshot = {
  CustomerID: number
  CustomerCode: string
  Name: string
  CreditLimit: number | null
  CreditPeriodDays: number
  CreditHold: number
  CreditHoldReason: string | null
  UnpaidInvoiceCount: number
  UnpaidInvoiceBalance: number
  OverdueInvoiceCount: number
  OverdueBalance: number
  OldestOverdueDueDate: string | null
  MaxDaysOverdue: number
  AvailableStoreCredit: number
  UninvoicedSOExposure: number
  AsOfDate: string
  NetExposure: number
  AvailableCredit: number | null
}

export type CustomerCreditEvaluation = {
  customerId: number
  customerCode: string
  customerName: string
  status: "OK" | "WARNING" | "BLOCKED"
  breaches: CustomerCreditBreach[]
  warnings: CustomerCreditBreach[]
  summary: {
    creditLimit: number | null
    creditPeriodDays: number
    creditHold: number
    creditHoldReason: string | null
    unpaidInvoiceCount: number
    unpaidInvoiceBalance: number
    uninvoicedSOExposure: number
    availableStoreCredit: number
    netExposure: number
    orderTotal: number
    upfrontPayment: number
    netOrderCredit: number
    projectedExposure: number
    availableCredit: number | null
    overdueInvoiceCount: number
    overdueBalance: number
    maxDaysOverdue: number
    oldestOverdueDueDate: string | null
  }
}

export type CreditOverridePayload = {
  approved: boolean
  reason: string
}
