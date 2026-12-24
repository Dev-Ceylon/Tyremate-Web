import type { SalesOrderPaymentPayload } from "../../sales-order/models/payment"
import type { SoPaymentRecord } from "../../sales-order/models/salesOrder"
import type { WalkinCustomerForm } from "../../../shared/walkinCustomer/models/walkinCustomer"

export type PreSaleCategory = "unified" | "tyre" | "battery"

export interface PreSaleItemRecord {
  Id: number
  PreSaleId: number
  ProductId: number
  ProductTypeId: number
  Quantity: number
  UnitPrice: number
  DiscountPercent: number
  LineTotal: number
  Notes?: string | null
  AttributesSnapshotJson?: string
  AttributesSnapshot?: Record<string, unknown>
  IsAdminApproved: boolean
  CreatedAt?: string
  ProductCode?: string
  ProductName?: string
  ProductBrand?: string
  ProductModel?: string
  ProductUnit?: string
  MaxDiscountPercent?: number
  ProductTypeCode?: string
  ProductTypeName?: string
  AvailableQuantity?: number
  NeedToOrderQty?: number
}

export interface PreSaleCustomerSummary {
  IsWalkinCustomer: boolean
  CustomerName?: string | null
  CustomerCode?: string | null
  CustomerPhone?: string | null
  CustomerAddress?: string | null
  CustomerEmail?: string | null
  VehicleNumber?: string | null
  TinNo?: string | null
  VatNo?: string | null
}

export interface LinkedSoRecord {
  SoID: number
  LinkedDate?: string | null
  Date?: string | null
  Category?: string | null
  CreatedDateTime?: string | null
  IsAdminApproved?: number
  IsCompleted?: number
  IsPaymentCompleted?: number
  CustomerName?: string | null
  CustomerCode?: string | null
  TotalSale?: number
  TotalDiscount?: number
  OrderedQty?: number
  DeliveryCount?: number
  PendingDeliveryCount?: number
  CompletedDeliveryCount?: number
  DeliveredQty?: number
  IsReadyToDeliver?: number
}

export interface SoLinkedPreSaleRecord {
  PreSaleID: number
  LinkedDate?: string | null
  Date?: string | null
  Category?: string | null
  CustomerID?: number | null
  CustomerName?: string | null
  IsWalkinCustomer?: number
  IsAdminApproved?: number
  IsCompleted?: number
  ConvertedSOID?: number | null
}

export interface PreSaleDeliveryLineRecord {
  ID: number
  SODeliveryID: number
  SoTyreID?: number | null
  TyreID?: number | null
  SoBatteryID?: number | null
  BatteryID?: number | null
  SOItemId?: number | null
  ProductId?: number | null
  ProductCode?: string | null
  ProductName?: string | null
  ProductTypeCode?: string | null
  ProductTypeName?: string | null
  TyreSize?: string | null
  TyrePattern?: string | null
  TyreBrand?: string | null
  BatteryBrand?: string | null
  BatteryModel?: string | null
  BatteryCapacity?: string | null
  BatteryVoltage?: string | null
  Size?: string | null
  Pattern?: string | null
  Brand?: string | null
  Model?: string | null
  Capacity?: string | null
  Voltage?: string | null
  Qty: number
  LocationName?: string | null
  DOT?: string | null
  BatchCode?: string | null
  UnitPrice?: number
  Discount?: number
  Amount?: number
}

export interface PreSaleDeliveryRecord {
  ID: number
  SoID: number
  DeliveryDate: string
  DeliveryNumber?: string | null
  Notes?: string | null
  TotalQty?: number
  DeliveryAmount?: number
  GatePassNo?: string | null
  IsCompleted?: number
  CompletedAt?: string | null
  CompletedByUserId?: number | null
  CompletedByName?: string | null
  GatePass?: {
    Issued?: boolean
    GatePassNo?: string | null
    Shortfall?: number
    RequiredThreshold?: number
  } | null
  Invoice?: {
    InvoiceID: number
    InvoiceNumber: string
    Status: string
    TotalAmount: number
    PaidAmount: number
    AmountPaid?: number
    BalanceDue: number
  } | null
  Lines?: PreSaleDeliveryLineRecord[]
}

export interface PreSalePaymentRecord {
  PaymentID: number
  SoID?: number | null
  PreSaleID?: number | null
  IsAdvance?: boolean
  PaymentDate: string
  PaymentTypeCode: string
  PaymentTypeName: string
  Amount: number
  CashAmount?: number
  ChequeAmount?: number
  BankAmount?: number
  ChequeNo?: string | null
  ChequeDate?: string | null
  BankName?: string | null
  IsChequeCollected?: number
  ReceiptCount?: number
  ReferenceNo?: string | null
}

export interface PreSaleRecord {
  PreSaleID: number
  Date: string
  Category?: PreSaleCategory
  CustomerID: number | null
  CustomerName?: string
  CustomerCode?: string
  IsAdminApproved: number
  IsCompleted?: number
  Notes: string
  ConvertedSOID: number | null
  SalesRepID?: number | null
  LinkedSoCount?: number
  OrderedQty?: number
  DeliveryCount?: number
  PendingDeliveryCount?: number
  CompletedDeliveryCount?: number
  DeliveredQty?: number
  CompletedDeliveredQty?: number
  PendingDeliveryQty?: number
  IsReadyToDeliver?: number
  Customer?: PreSaleCustomerSummary
  items?: PreSaleItemRecord[]
  LinkedSOs?: LinkedSoRecord[]
  LinkedDeliveries?: PreSaleDeliveryRecord[]
  TargetSoID?: number | null
  Payments?: SoPaymentRecord[]
  PayableTotal?: number
  SettledAmount?: number
  RemainingAmount?: number
  IsPaymentCompleted?: number
  ApprovedViolations?: Array<{
    Id: number
    ViolationTypeCode: string
    ProductId?: number | null
    AppliedDiscount?: number | null
  }>
}

export interface PreSalePayload {
  Category?: PreSaleCategory
  CustomerID?: number | null
  WalkinCustomer?: WalkinCustomerForm
  ReminderDate?: string
  Notes?: string
  IsAdminApproved?: number
  SalesRepID?: number | null
  lightweightReturn?: boolean
  items: Array<{
    ProductId: number
    Quantity: number
    UnitPrice: number
    DiscountPercent?: number
    Notes?: string | null
  }>
}

export type PreSalePaymentPayload = SalesOrderPaymentPayload & {
  SoID?: number
}

export interface PreSaleReminderPayload {
  ReminderDate: string
  ReminderNote?: string
}

export interface PreSaleReminderRecord {
  ID: number
  PreSaleID: number
  ReminderID: number
  ReminderDate: string
  ReminderNote?: string | null
  IsDone: number
}

export interface PreSalePagedParams {
  category?: "all" | PreSaleCategory
  productTypeId?: number | null
  conversion?: "all" | "converted" | "unconverted"
  status?: "all" | "pending" | "completed"
  delivery?: "all" | "ready" | "not_ready" | "delivered"
  date?: string
  search?: string
  page?: number
  limit?: number
  sortBy?: "PreSaleID" | "Date" | "CustomerName"
  sortOrder?: "ASC" | "DESC"
}

export interface PreSaleCategoryCounts {
  all: number
  tyre: number
  battery: number
  unified?: number
}

export interface PreSalePagedResult {
  items: PreSaleRecord[]
  totalCount: number
  categoryCounts: PreSaleCategoryCounts
  page: number
  limit: number
  offset: number
  totalPages: number
}
