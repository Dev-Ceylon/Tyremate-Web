export type StockTransferCategory = "tyre" | "battery"

export type StockTransferStatus =
  | "DRAFT"
  | "IN_TRANSIT"
  | "RECEIVED"
  | "PARTIAL_RECEIVED"
  | "CANCELLED"

export type TransferableLotOption = {
  Category: StockTransferCategory
  StorageManagerID: number
  BatchID: number | null
  ItemID: number
  ItemLabel: string
  DOT: string | null
  BatchCode: string | null
  MfgDate: string | null
  ExpiryDate: string | null
  AvailableQty: number
  UnitCost: number
}

export type StockTransferLineRecord = {
  ID: number
  TransferID: number
  TyreID: number | null
  BatteryID: number | null
  SourceStorageManagerID: number | null
  SourceBatchID: number | null
  DOT: string | null
  BatchCode: string | null
  MfgDate: string | null
  ExpiryDate: string | null
  RequestedQty: number
  DispatchedQty: number
  ReceivedQty: number
  VarianceQty: number
  UnitCost: number
  VarianceReason: string | null
  DestinationStorageManagerID: number | null
  DestinationBatchID: number | null
  CreatedAt: string
  TyreBrand?: string | null
  TyreSize?: string | null
  TyrePattern?: string | null
  BatteryBrand?: string | null
  BatteryModel?: string | null
  BatteryCapacity?: string | null
  BatteryVoltage?: string | null
}

export type StockTransferRecord = {
  ID: number
  TransferNo: string
  Category: StockTransferCategory
  FromBranchID: number
  FromBranchName: string
  ToBranchID: number
  ToBranchName: string
  FromLocationID: number
  FromLocationName: string | null
  FromLocationCode: string | null
  ToLocationID: number
  ToLocationName: string | null
  ToLocationCode: string | null
  Status: StockTransferStatus
  TransferDate: string
  VehicleNo: string | null
  DriverName: string | null
  Notes: string | null
  CreatedBy: string | null
  DispatchedBy: string | null
  DispatchedAt: string | null
  ReceivedBy: string | null
  ReceivedAt: string | null
  CancelledBy: string | null
  CancelledAt: string | null
  CancelReason: string | null
  CreatedAt: string
  LineCount: number
  TotalRequestedQty: number
  TotalDispatchedQty: number
  TotalReceivedQty: number
  TotalVarianceQty: number
  TotalValue: number
  Lines?: StockTransferLineRecord[]
}

export type StockTransferSummary = {
  totalCount: number
  draftCount: number
  inTransitCount: number
  receivedCount: number
  partialReceivedCount: number
  cancelledCount: number
  inTransitUnits: number
  inTransitValue: number
}

export type StockTransferFilters = {
  category?: StockTransferCategory | "all"
  status?: StockTransferStatus | "all"
  fromBranchId?: number | null
  toBranchId?: number | null
  branchId?: number | null
  fromDate?: string
  toDate?: string
  search?: string
}

export type CreateStockTransferPayload = {
  Category: StockTransferCategory
  FromLocationID: number
  ToLocationID: number
  TransferDate?: string
  VehicleNo?: string | null
  DriverName?: string | null
  Notes?: string | null
  dispatchImmediately?: boolean
  Lines: Array<{
    SourceStorageManagerID?: number | null
    SourceBatchID?: number | null
    RequestedQty: number
  }>
}

export type DispatchStockTransferPayload = {
  VehicleNo?: string | null
  DriverName?: string | null
}

export type ReceiveStockTransferPayload = {
  Lines?: Array<{
    LineID: number
    ReceivedQty: number
    VarianceReason?: string | null
  }>
}

export type CancelStockTransferPayload = {
  reason?: string | null
}
