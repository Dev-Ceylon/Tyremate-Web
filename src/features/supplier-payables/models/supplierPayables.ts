export type SupplierBillCategory = "tyre" | "battery" | "general"

export type SupplierBillStatus = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "CANCELLED"

export type SupplierPaymentMethod = "CASH" | "BANK_TRANSFER" | "CHEQUE"

export type SupplierPaymentStatus = "CLEARED" | "PENDING" | "BOUNCED" | "CANCELLED"

export type SupplierDebitNoteStatus = "APPLIED" | "CANCELLED"

export const SUPPLIER_PAYMENT_METHOD_LABELS: Record<SupplierPaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE: "Cheque / PDC",
}

export type SupplierBillLineRecord = {
  ID: number
  BillID: number
  GoodsReceiptLineID: number | null
  TyreID: number | null
  BatteryID: number | null
  Description: string
  Qty: number
  UnitPrice: number
  DiscountPct: number
  LineTotal: number
  CreatedAt: string
  TyreBrand?: string | null
  TyreSize?: string | null
  TyrePattern?: string | null
  BatteryBrand?: string | null
  BatteryModel?: string | null
  BatteryCapacity?: string | null
  BatteryVoltage?: string | null
}

export type SupplierBillAllocationSummary = {
  ID: number
  PaymentID: number
  BillID: number
  AllocatedAmount: number
  CreatedAt: string
  PaymentNo: string
  PaymentDate: string
  PaymentMethod: SupplierPaymentMethod
  PaymentStatus: SupplierPaymentStatus
  ReferenceNo: string | null
  ChequeNumber: string | null
  ChequeDate: string | null
  BankName: string | null
}

export type SupplierDebitNoteRecord = {
  ID: number
  DebitNoteNo: string
  SupplierID: number
  SupplierCode?: string | null
  SupplierName?: string | null
  BillID: number | null
  BillNo?: string | null
  DebitNoteDate: string
  Amount: number
  Reason: string
  Status: SupplierDebitNoteStatus
  CreatedBy: string | null
  CreatedAt: string
  CancelledBy: string | null
  CancelledAt: string | null
  CancelReason: string | null
}

export type SupplierBillRecord = {
  ID: number
  BillNo: string
  SupplierID: number
  SupplierCode: string
  SupplierName: string
  POID: number | null
  GoodsReceiptID: number | null
  GRNNumber: string | null
  Category: SupplierBillCategory
  SupplierInvoiceNo: string | null
  BillDate: string
  DueDate: string
  Subtotal: number
  TaxAmount: number
  DiscountAmount: number
  OtherCharges: number
  TotalAmount: number
  Status: SupplierBillStatus
  Notes: string | null
  CreatedBy: string | null
  CreatedAt: string
  CancelledBy: string | null
  CancelledAt: string | null
  CancelReason: string | null
  ClearedPaidAmount: number
  PendingChequeAmount: number
  DebitNoteAmount: number
  BalanceDue: number
  UnallocatedBalance: number
  LineCount: number
  Lines?: SupplierBillLineRecord[]
  Allocations?: SupplierBillAllocationSummary[]
  DebitNotes?: SupplierDebitNoteRecord[]
}

export type SupplierBillSummary = {
  totalCount: number
  unpaidCount: number
  partiallyPaidCount: number
  paidCount: number
  cancelledCount: number
  overdueCount: number
  unbilledGrnCount: number
  totalOpenPayable: number
  totalOverduePayable: number
  totalPendingCheques: number
}

export type UnbilledGoodsReceiptSummary = {
  GoodsReceiptID: number
  GRNNumber: string
  POID: number
  Category: string
  SupplierID: number
  SupplierCode: string
  SupplierName: string
  CreditTermDays: number
  ReceiptDate: string
  DeliveryNoteNumber: string | null
  LineCount: number
  TotalAcceptedQty: number
  EstimatedAmount: number
}

export type GoodsReceiptForBilling = {
  GoodsReceiptID: number
  GRNNumber: string
  POID: number
  Category: string
  SupplierID: number
  SupplierCode: string
  SupplierName: string
  CreditTermDays: number
  ReceiptDate: string
  DeliveryNoteNumber: string | null
  Status: string
  Lines: Array<{
    GoodsReceiptLineID: number
    PoTyresID: number | null
    PoBatteriesID: number | null
    AcceptedQty: number
    ReceivedQty: number
    DamagedQty: number
    TyreID: number | null
    BatteryID: number | null
    UnitPrice: number
    DiscountPct: number
    TyreBrand?: string | null
    TyreSize?: string | null
    TyrePattern?: string | null
    BatteryBrand?: string | null
    BatteryModel?: string | null
    BatteryCapacity?: string | null
    BatteryVoltage?: string | null
  }>
}

export type SupplierPaymentAllocationDetail = {
  ID: number
  PaymentID: number
  BillID: number
  AllocatedAmount: number
  CreatedAt: string
  BillNo: string
  SupplierInvoiceNo: string | null
  BillDate: string
  DueDate: string
  BillTotalAmount: number
  BillStatus: SupplierBillStatus
}

export type SupplierPaymentRecord = {
  ID: number
  PaymentNo: string
  SupplierID: number
  SupplierCode: string
  SupplierName: string
  PaymentDate: string
  PaymentMethod: SupplierPaymentMethod
  Amount: number
  Status: SupplierPaymentStatus
  BankDetailsID: number | null
  AccountBankName?: string | null
  AccountNumber?: string | null
  ReferenceNo: string | null
  ChequeNumber: string | null
  ChequeDate: string | null
  BankName: string | null
  ClearedAt: string | null
  ClearedBy: string | null
  Notes: string | null
  CreatedBy: string | null
  CreatedAt: string
  CancelledBy: string | null
  CancelledAt: string | null
  CancelReason: string | null
  AllocatedAmount: number
  UnallocatedAmount: number
  AllocationCount: number
  Allocations?: SupplierPaymentAllocationDetail[]
}

export type SupplierPayableTotals = {
  SupplierID: number
  CreditTermDays: number
  CreditLimit: number | null
  OpeningBalance: number
  OpeningBalanceDate: string | null
  TotalBilled: number
  TotalClearedPaid: number
  TotalPendingCheques: number
  TotalDebitNotes: number
  OpenBillBalance: number
  OverdueBalance: number
  NetPayableBalance: number
  OpenBillCount: number
  OverdueBillCount: number
}

export type SupplierBillFilters = {
  supplierId?: number | null
  poId?: number | null
  category?: SupplierBillCategory | "all"
  status?: SupplierBillStatus | "OVERDUE" | "OPEN" | "all"
  overdueOnly?: boolean
  fromDate?: string
  toDate?: string
  asOfDate?: string
  search?: string
}

export type SupplierPaymentFilters = {
  supplierId?: number | null
  status?: SupplierPaymentStatus | "all"
  paymentMethod?: SupplierPaymentMethod | "all"
  fromDate?: string
  toDate?: string
  search?: string
}

export type CreateBillFromGrnPayload = {
  GoodsReceiptID: number
  SupplierInvoiceNo?: string | null
  BillDate?: string
  DueDate?: string
  TaxAmount?: number
  DiscountAmount?: number
  OtherCharges?: number
  Notes?: string | null
  LineOverrides?: Array<{
    GoodsReceiptLineID: number
    UnitPrice?: number
    DiscountPct?: number
    Description?: string
  }>
}

export type CreateDirectBillPayload = {
  SupplierID: number
  POID?: number | null
  Category?: SupplierBillCategory
  SupplierInvoiceNo?: string | null
  BillDate?: string
  DueDate?: string
  TaxAmount?: number
  DiscountAmount?: number
  OtherCharges?: number
  Notes?: string | null
  Lines: Array<{
    Description: string
    Qty: number
    UnitPrice: number
    DiscountPct?: number
    TyreID?: number | null
    BatteryID?: number | null
  }>
}

export type CreateDebitNotePayload = {
  SupplierID: number
  BillID?: number | null
  DebitNoteDate?: string
  Amount: number
  Reason: string
}

export type CancelBillPayload = {
  reason: string
}

export type RecordSupplierPaymentPayload = {
  SupplierID: number
  PaymentDate?: string
  PaymentMethod: SupplierPaymentMethod
  Amount: number
  BankDetailsID?: number | null
  ReferenceNo?: string | null
  ChequeNumber?: string | null
  ChequeDate?: string | null
  BankName?: string | null
  Notes?: string | null
  markCleared?: boolean
  autoAllocate?: boolean
  Allocations?: Array<{
    BillID: number
    AllocatedAmount: number
  }>
}

export type ClearSupplierChequePayload = {
  clearedDate?: string
}

export type BounceOrCancelPaymentPayload = {
  status: "BOUNCED" | "CANCELLED"
  reason: string
}
