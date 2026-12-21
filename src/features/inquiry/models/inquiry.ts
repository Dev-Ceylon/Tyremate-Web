import type { WalkinCustomerForm as WalkinCustomerPayload } from "../../../shared/walkinCustomer/models/walkinCustomer"
import type { LinkedPoRecord } from "./inquiryPo"
import type { LinkedSoRecord } from "./inquirySo"
import type { SoDeliveryRecord } from "../../sales-order/models/delivery"
import type { SoPaymentRecord } from "../../sales-order/models/salesOrder"
import type { SalesOrderPaymentPayload } from "../../sales-order/models/payment"

export type InquiryPaymentRecord = SoPaymentRecord & {
  SoID?: number | null
  InquiryID?: number | null
}

export type InquiryPaymentPayload = SalesOrderPaymentPayload & {
  SoID?: number
}

export interface InquiryDeliveryInvoiceSummary {
  InvoiceID: number
  InvoiceNumber?: string | null
  Status: string
  Total: number
  AmountPaid: number
  BalanceDue: number
}

export type InquiryDeliveryRecord = SoDeliveryRecord & {
  DeliveryAmount?: number
  Invoice?: InquiryDeliveryInvoiceSummary | null
}

export type InquiryCategory = "tyre" | "battery" | "unified"

export interface InquiryItemPayload {
  ProductId: number
  Quantity: number
  UnitPrice: number
  DiscountPercent?: number
  Notes?: string | null
}

export interface InquiryItemRecord {
  Id: number
  InquiryId: number
  ProductId: number
  ProductTypeId: number
  ProductCode?: string
  ProductName?: string
  ProductBrand?: string | null
  ProductModel?: string | null
  ProductUnit?: string
  ProductTypeCode?: string
  ProductTypeName?: string
  Quantity: number
  UnitPrice: number
  DiscountPercent: number
  LineTotal: number
  Notes?: string | null
  AttributesSnapshotJson?: string
  AttributesSnapshot?: Record<string, unknown>
  IsAdminApproved: boolean
  AvailableQuantity?: number
  NeedToOrderQty?: number
}

export interface InquiryTyrePayload {
  TyreID: number
  Price: number
  Discount: number
  Qty: number
  IsAdminApproved?: number
}

export interface InquiryTyreRecord extends InquiryTyrePayload {
  ID: number
  InquiryID: number
  Size?: string
  Pattern?: string
  Brand?: string
  DiscountOffered?: number | null
  AvailableQuantity?: number
  NeedToOrderQty?: number
  DeliveredQty?: number
  PendingDeliveryQty?: number
}

export interface InquiryBatteryPayload {
  BatteryID: number
  Price: number
  Discount: number
  Qty: number
  IsAdminApproved?: number
}

export interface InquiryBatteryRecord extends InquiryBatteryPayload {
  ID: number
  InquiryID: number
  Brand?: string
  Model?: string
  Capacity?: string
  Voltage?: string
  Application?: string
  Technology?: string
  PartNumber?: string
  DiscountOffered?: number | null
  AvailableQuantity?: number
  NeedToOrderQty?: number
  DeliveredQty?: number
  PendingDeliveryQty?: number
}

export interface InquiryPayload {
  Date?: string
  ReminderDate?: string
  Category?: InquiryCategory
  CustomerID?: number | null
  WalkinCustomer?: WalkinCustomerPayload
  Notes?: string
  IsAdminApproved?: number
  ConvertedSOID?: number | null
  IsCompleted?: number
  tyres?: InquiryTyrePayload[]
  batteries?: InquiryBatteryPayload[]
  items?: InquiryItemPayload[]
  lightweightReturn?: boolean
}

/**
 * Mirrors the backend Customer summary so list and detail views can render
 * registered and walk-in customers through one branch.
 */
export type InquiryCustomerSummary =
  | { IsWalkinCustomer: true; CustomerName: string } & WalkinCustomerPayload
  | {
      IsWalkinCustomer: false
      CustomerName?: string
      CustomerCode?: string
    }

export interface InquiryRecord {
  InquiryID: number
  Date: string
  Category?: InquiryCategory
  CustomerID: number | null
  CustomerName?: string
  CustomerCode?: string
  IsAdminApproved: number
  IsCompleted?: number
  Notes: string
  ConvertedSOID: number | null
  LinkedSoCount?: number
  OrderedQty?: number
  DeliveryCount?: number
  PendingDeliveryCount?: number
  CompletedDeliveryCount?: number
  DeliveredQty?: number
  CompletedDeliveredQty?: number
  PendingDeliveryQty?: number
  IsReadyToDeliver?: number
  Customer?: InquiryCustomerSummary
  items?: InquiryItemRecord[]
  tyres?: InquiryTyreRecord[]
  batteries?: InquiryBatteryRecord[]
  RequestedDate?: string | null
  LinkedPOs?: LinkedPoRecord[]
  LinkedSOs?: LinkedSoRecord[]
  LinkedDeliveries?: InquiryDeliveryRecord[]
  TargetSoID?: number | null
  Payments?: InquiryPaymentRecord[]
  PayableTotal?: number
  SettledAmount?: number
  RemainingAmount?: number
  IsPaymentCompleted?: number
  ApprovedViolations?: Array<{
    Id: number
    ViolationTypeCode: string
    TyreID?: number | null
    BatteryID?: number | null
    MaxDiscountAllowed?: number | null
    AppliedDiscount?: number | null
    DiscountExcess?: number | null
    IsApproved: number
    ApproveNote?: string | null
    ApprovedBy?: string | null
  }>
}

export interface InquiryReminderPayload {
  InquiryID: number
  ReminderDate: string
  ReminderNote: string
  IsDone: number
}

export interface InquiryReminderRecord extends InquiryReminderPayload {
  ID: number
}

export interface InquiryCategoryCounts {
  all: number
  tyre: number
  battery: number
  unified?: number
}

export interface InquiryPagedParams {
  category?: "all" | InquiryCategory
  productTypeId?: number | null
  conversion?: "all" | "converted" | "unconverted"
  status?: "all" | "pending" | "completed"
  delivery?: "all" | "ready" | "not_ready" | "delivered"
  date?: string
  search?: string
  page?: number
  limit?: number
  sortBy?: "InquiryID" | "Date" | "CustomerName"
  sortOrder?: "ASC" | "DESC"
}

export interface InquiryPagedResult {
  items: InquiryRecord[]
  totalCount: number
  categoryCounts: InquiryCategoryCounts
  page: number
  limit: number
  offset: number
  totalPages: number
}