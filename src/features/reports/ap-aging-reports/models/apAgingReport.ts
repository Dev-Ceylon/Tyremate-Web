export type ApAgingBucketKey = "current" | "1_30" | "31_60" | "61_90" | "90_plus"

export type ApAgingQueryParams = {
  asOfDate?: string
  search?: string
  bucket?: ApAgingBucketKey | "all" | "overdue"
  category?: "all" | "tyre" | "battery" | "general"
  onlyOverdue?: boolean
  supplierId?: number | null
  sortBy?: "totalOverdue" | "totalPayable" | "maxDaysPastDue" | "supplierName"
  sortOrder?: "asc" | "desc"
}

export type ExportApAgingParams = ApAgingQueryParams

export type ApAgingBucketSummary = {
  key: ApAgingBucketKey
  code: string
  label: string
  amount: number
  sharePercent: number
  billCount: number
}

export type ApAgingBillItem = {
  BillID: number
  BillNo: string
  SupplierInvoiceNo: string
  GRNNumber: string
  POID: number | null
  Category: string
  BillDate: string
  DueDate: string
  Status: string
  TotalAmount: number
  ClearedPaidAmount: number
  PendingChequeAmount: number
  DebitNoteAmount: number
  BalanceDue: number
  DaysPastDue: number
  Bucket: ApAgingBucketKey
  BucketLabel: string
}

export type ApAgingSupplierRow = {
  SupplierID: number
  SupplierCode: string
  SupplierName: string
  SupplierPhone: string
  CreditTermDays: number
  CreditLimit: number | null
  PendingChequeTotal: number
  BillCount: number
  OverdueBillCount: number
  MaxDaysPastDue: number
  OldestDueDate: string | null
  Current: number
  Days1To30: number
  Days31To60: number
  Days61To90: number
  Days90Plus: number
  TotalOverdue: number
  TotalPayable: number
  NetExposureAfterPdc: number
  CreditUtilizationPercent: number | null
  IsOverLimit: boolean
  Bills: ApAgingBillItem[]
}

export type ApAgingReportResult = {
  asOfDate: string
  filters: {
    search: string
    bucket: string
    category: string
    onlyOverdue: boolean
    supplierId: number | null
    sortBy: string
    sortOrder: string
  }
  summary: {
    totalPayable: number
    totalCurrent: number
    totalOverdue: number
    days1To30: number
    days31To60: number
    days61To90: number
    days90Plus: number
    totalPendingCheques: number
    dueWithin7Days: number
    dueWithin14Days: number
    supplierCount: number
    overdueSupplierCount: number
    openBillCount: number
    overdueBillCount: number
    buckets: ApAgingBucketSummary[]
  }
  suppliers: ApAgingSupplierRow[]
}
