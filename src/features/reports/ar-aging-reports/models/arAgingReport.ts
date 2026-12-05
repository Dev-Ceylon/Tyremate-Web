export type ArAgingBucketKey = "current" | "1_30" | "31_60" | "61_90" | "90_plus"
export type ArAgingBucketFilter = "all" | ArAgingBucketKey

export type ArAgingSortColumn =
  | "customerName"
  | "current"
  | "days1To30"
  | "days31To60"
  | "days61To90"
  | "days90Plus"
  | "totalOverdue"
  | "totalReceivable"
  | "maxDaysPastDue"

export type ArAgingQueryParams = {
  asOfDate?: string
  search?: string
  bucket?: ArAgingBucketFilter
  onlyOverdue?: boolean
  onlyCreditHold?: boolean
  sortBy?: ArAgingSortColumn
  sortOrder?: "asc" | "desc"
  customerId?: number | null
}

export type ExportArAgingParams = ArAgingQueryParams & {
  type?: "summary" | "detailed"
}

export type ArAgingBucketStat = {
  amount: number
  count: number
  percent: number
}

export type ArAgingSummary = {
  totalReceivable: number
  totalOverdue: number
  overduePercent: number
  totalStoreCredit: number
  netReceivable: number
  customerCount: number
  overdueCustomerCount: number
  creditHoldCustomerCount: number
  overLimitCustomerCount: number
  invoiceCount: number
  buckets: {
    current: ArAgingBucketStat
    days1To30: ArAgingBucketStat
    days31To60: ArAgingBucketStat
    days61To90: ArAgingBucketStat
    days90Plus: ArAgingBucketStat
  }
}

export type ArAgingInvoiceItem = {
  InvoiceID: number
  InvoiceNumber: string
  InvoiceDate: string
  DueDate: string | null
  EffectiveDueDate: string
  SourceType: string
  SourceID: number | null
  Total: number
  AmountPaid: number
  BalanceDue: number
  DaysPastDue: number
  Bucket: ArAgingBucketKey
  BucketLabel: string
  Status: string
}

export type ArAgingCustomerRow = {
  GroupKey: string
  CustomerID: number | null
  CustomerCode: string
  CustomerName: string
  CustomerPhone: string
  IsWalkin: boolean
  CreditLimit: number | null
  CreditPeriodDays: number
  CreditHold: number
  CreditHoldReason: string | null
  AvailableStoreCredit: number
  InvoiceCount: number
  OverdueInvoiceCount: number
  MaxDaysPastDue: number
  OldestDueDate: string | null
  Current: number
  Days1To30: number
  Days31To60: number
  Days61To90: number
  Days90Plus: number
  TotalOverdue: number
  TotalReceivable: number
  NetBalance: number
  CreditUtilizationPercent: number | null
  IsOverLimit: boolean
  Invoices: ArAgingInvoiceItem[]
}

export type ArAgingReportResult = {
  asOfDate: string
  summary: ArAgingSummary
  filteredSummary: ArAgingSummary
  customers: ArAgingCustomerRow[]
}
