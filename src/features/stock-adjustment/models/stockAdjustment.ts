export type StockAdjustmentCategory = "tyre" | "battery"

export type StockAdjustmentStatus = "PENDING" | "APPROVED" | "REJECTED"

export type StockAdjustmentReasonCode =
  | "STOCK_TAKE"
  | "DAMAGED"
  | "EXPIRED"
  | "LOSS_THEFT"
  | "FOUND"
  | "CORRECTION"

export const STOCK_ADJUSTMENT_REASON_LABELS: Record<StockAdjustmentReasonCode, string> = {
  STOCK_TAKE: "Physical Stock-Take Variance",
  DAMAGED: "Damaged in Warehouse",
  EXPIRED: "Expired / Dead Stock",
  LOSS_THEFT: "Loss / Theft / Shrinkage",
  FOUND: "Unrecorded Stock Found",
  CORRECTION: "Administrative Correction",
}

export type StockAdjustmentLineRecord = {
  ID: number
  AdjustmentID: number
  TyreID: number | null
  BatteryID: number | null
  StorageManagerID: number | null
  BatchID: number | null
  DOT: string | null
  BatchCode: string | null
  MfgDate: string | null
  ExpiryDate: string | null
  SystemQtyBefore: number
  AdjustmentQty: number
  SystemQtyAfter: number
  UnitCost: number
  LineValueImpact: number
  LineNote: string | null
  CreatedAt: string
  TyreBrand?: string | null
  TyreSize?: string | null
  TyrePattern?: string | null
  BatteryBrand?: string | null
  BatteryModel?: string | null
  BatteryCapacity?: string | null
  BatteryVoltage?: string | null
}

export type StockAdjustmentRecord = {
  ID: number
  AdjustmentNo: string
  Category: StockAdjustmentCategory
  BranchID: number
  BranchName: string
  LocationID: number
  LocationName: string | null
  LocationCode: string | null
  ReasonCode: StockAdjustmentReasonCode
  Status: StockAdjustmentStatus
  AdjustmentDate: string
  ReferenceNo: string | null
  Notes: string
  TotalValueImpact: number
  RequestedBy: string | null
  ApprovedBy: string | null
  ApprovedAt: string | null
  ReviewNote: string | null
  CreatedAt: string
  LineCount: number
  NetQtyDelta: number
  Lines?: StockAdjustmentLineRecord[]
}

export type StockAdjustmentSummary = {
  totalCount: number
  pendingCount: number
  approvedCount: number
  rejectedCount: number
  approvedShrinkageValue: number
  approvedGainValue: number
  netApprovedImpact: number
  byReason: Array<{
    reasonCode: StockAdjustmentReasonCode
    count: number
    netImpact: number
  }>
}

export type StockAdjustmentFilters = {
  category?: StockAdjustmentCategory | "all"
  status?: StockAdjustmentStatus | "all"
  reasonCode?: StockAdjustmentReasonCode | "all"
  branchId?: number | null
  fromDate?: string
  toDate?: string
  search?: string
}

export type CreateStockAdjustmentLinePayload = {
  StorageManagerID?: number | null
  BatchID?: number | null
  TyreID?: number | null
  BatteryID?: number | null
  DOT?: string | null
  BatchCode?: string | null
  MfgDate?: string | null
  ExpiryDate?: string | null
  AdjustmentQty?: number
  CountedQty?: number
  LineNote?: string | null
}

export type CreateStockAdjustmentPayload = {
  Category: StockAdjustmentCategory
  LocationID: number
  ReasonCode: StockAdjustmentReasonCode
  AdjustmentDate?: string
  ReferenceNo?: string | null
  Notes: string
  autoApprove?: boolean
  ReviewNote?: string | null
  Lines: CreateStockAdjustmentLinePayload[]
}

export type ReviewStockAdjustmentPayload = {
  reviewNote?: string | null
}
