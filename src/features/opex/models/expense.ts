export type ExpenseType = "OPEX" | "CAPEX"
export type ExpenseStatus = "PENDING" | "APPROVED" | "PAID" | "REJECTED" | "VOID"
export type ExpensePaymentMethod = "CASH" | "BANK_TRANSFER" | "CHEQUE" | "CARD"
export type ExpenseRecurrenceInterval = "MONTHLY" | "QUARTERLY" | "YEARLY"
export type CapexDepreciationMethod = "NONE" | "STRAIGHT_LINE"
export type CapexAssetStatus = "ACTIVE" | "DISPOSED"

export interface ExpenseCategoryRecord {
  Id: number
  Code: string
  Name: string
  ExpenseType: ExpenseType
  Description: string | null
  IsSystem: number
  IsActive: number
  CreatedAt: string
}

export interface ExpenseRecord {
  Id: number
  ExpenseNo: string
  ExpenseType: ExpenseType
  CategoryId: number
  CategoryCode: string
  CategoryName: string
  BranchId: number | null
  BranchCode: string | null
  BranchName: string | null
  ExpenseDate: string
  Title: string
  VendorName: string | null
  InvoiceNo: string | null
  Amount: number
  PaymentMethod: ExpensePaymentMethod
  BankDetailId: number | null
  BankName: string | null
  BankAccountNumber: string | null
  PaymentRef: string | null
  Status: ExpenseStatus
  PaidDate: string | null
  Notes: string | null
  IsRecurring: number
  RecurrenceInterval: ExpenseRecurrenceInterval | null
  NextDueDate: string | null
  AssetName: string | null
  AssetTag: string | null
  UsefulLifeMonths: number | null
  SalvageValue: number
  DepreciationMethod: CapexDepreciationMethod
  AssetStatus: CapexAssetStatus | null
  MonthlyDepreciation: number
  MonthsElapsed: number
  AccumulatedDepreciation: number
  NetBookValue: number
  CreatedBy: number | null
  CreatedByName: string | null
  ApprovedBy: number | null
  ApprovedByName: string | null
  ApprovedAt: string | null
  CreatedAt: string
  UpdatedAt: string
}

export interface ExpensePagedResult {
  items: ExpenseRecord[]
  totalCount: number
  page: number
  limit: number
  totalPages: number
}

export interface ExpenseSummary {
  totalOpex: number
  totalCapex: number
  pendingAmount: number
  pendingCount: number
  approvedUnpaidAmount: number
  approvedUnpaidCount: number
  paidTotal: number
  opexCount: number
  capexCount: number
  totalCount: number
  activeCapexNetBookValue: number
  monthlyDepreciationTotal: number
}

export interface ExpenseFilterParams {
  expenseType?: "ALL" | ExpenseType
  status?: "ALL" | ExpenseStatus
  categoryId?: number | null
  branchId?: number | null
  fromDate?: string
  toDate?: string
  search?: string
  page?: number
  limit?: number
}

export interface CreateExpensePayload {
  expenseType: ExpenseType
  categoryId: number
  branchId?: number | null
  expenseDate: string
  title: string
  vendorName?: string | null
  invoiceNo?: string | null
  amount: number
  paymentMethod?: ExpensePaymentMethod
  bankDetailId?: number | null
  paymentRef?: string | null
  notes?: string | null
  isRecurring?: boolean
  recurrenceInterval?: ExpenseRecurrenceInterval | null
  nextDueDate?: string | null
  assetName?: string | null
  assetTag?: string | null
  usefulLifeMonths?: number | null
  salvageValue?: number
  depreciationMethod?: CapexDepreciationMethod
  assetStatus?: CapexAssetStatus | null
  initialStatus?: "PENDING" | "APPROVED" | "PAID"
  paidDate?: string | null
}

export interface MarkExpensePaidPayload {
  paidDate?: string
  paymentMethod?: ExpensePaymentMethod
  bankDetailId?: number | null
  paymentRef?: string | null
}
