import type { PoDetailedRecord, PoRecord, PoTyreRecord } from "../../purchase-order/models/purchaseOrder"
import type { SoLinkedInquiryRecord } from "../../inquiry/models/inquirySo"
import type { SoLinkedPreSaleRecord } from "../../pre-sale/models/preSale"
import type { SoDeliveryRecord } from "./delivery"
export type { SoDeliveryRecord } from "./delivery"
import type { SOCategory } from "../../../shared/constants/soCategoryConstants"
import type { CreditOverridePayload } from "../../master-data/customers/models/customerCredit"
export type { SOCategory }

export type SoPayload = {
  Date: string
  Category?: SOCategory
  IsAdminApproved?: number
  IsCompleted?: number
  IsPaymentCompleted?: number
}

export type SoRecord = {
  SoID: number
  Date: string
  Category?: SOCategory
  IsAdminApproved: number
  IsCompleted: number
  IsPaymentCompleted: number
}

export type SoTodaySalesSummary = {
  OrderCount: number
  TotalSale: number
}

export type SoCustomerSummary =
  | {
      IsWalkinCustomer: true
      CustomerName: string
      CustomerPhone: string
      CustomerAddress: string
      CustomerEmail?: string | null
      VehicleNumber?: string | null
      TinNo?: string | null
      VatNo?: string | null
    }
  | {
      IsWalkinCustomer: false
      CustomerName?: string
      CustomerCode?: string
    }

export type SoPaymentReceiptMeta = {
  ID?: number
  SortOrder?: number
  ReceiptPath?: string
  ReceiptEncIV?: string
  ReceiptEncAuthTag?: string
  ReceiptEncKey?: string
  OriginalFileName?: string | null
}

export type SoPaymentRecord = {
  PaymentID?: number
  CreatedAt?: string | null
  Invoices?: Array<{
    InvoiceID: number
    InvoiceNumber?: string | null
  }>
  PaymentTypeCode: string
  PaymentTypeName: string
  Amount: number
  IsAdvance?: boolean
  ReferenceNumber?: string
  PaymentDate?: string
  BankName?: string
  PaidAmount?: number
  BalanceAmount?: number
  Collected?: number | boolean
  ReceiptPath?: string
  ReceiptEncIV?: string
  ReceiptEncAuthTag?: string
  ReceiptEncKey?: string
  Receipts?: SoPaymentReceiptMeta[]
}

export type SoBatteryRecord = {
  ID: number
  SoID: number
  BatteryID: number
  Price: number
  Discount: number
  Qty: number
  NeedToOrderQty: number
  IsAdminApproved: number
  Brand?: string
  Model?: string
  Capacity?: string
  Voltage?: string
  Application?: string
  MaintenanceType?: string
  returnedQty?: number
  reTurnCompleted?: number
}

export type SOItemPayload = {
  ProductId: number
  Quantity: number
  UnitPrice?: number
  DiscountPercent?: number
  Notes?: string | null
}

export type SOItemAllocationRecord = {
  Id: number
  SOItemId: number
  ProductStorageId: number
  BatchId?: number | null
  AllocatedQty: number
  DeliveredQty: number
  RemainingAllocatedQty: number
  LocationId: number
  LocationCode?: string
  LocationName?: string
  BatchCode?: string | null
  DotOrSerial?: string | null
}

export type SOItemRecord = {
  Id: number
  SOId: number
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
  DeliveredQuantity: number
  RemainingQuantity: number
  UnitPrice: number
  DiscountPercent: number
  LineTotal: number
  FulfillmentSource: "STOCK" | "PO" | "MIXED"
  Notes?: string | null
  Allocations?: SOItemAllocationRecord[]
}

export type SoDetailedRecord = SoRecord & {
  Category?: SOCategory
  Customer?: SoCustomerSummary
  CustomerName?: string
  CustomerCode?: string
  IsWalkinCustomer?: number | boolean
  WalkinPhone?: string | null
  TotalSale?: number
  TotalDiscount?: number
  RemainingAmount?: number
  Tyres?: SoTyreRecord[]
  Batteries?: SoBatteryRecord[]
  items?: SOItemRecord[]
  PO?: PoDetailedRecord | null
  Returns?: SoReturnTyresRecord[]
  SalesReturns?: Array<{ SalesReturnID: number; ReturnNo: string; StatusCode?: string; StatusName?: string; ReturnTypeName?: string; RequestedDate?: string; TotalQty?: number; RefundedAmount?: number }>
  Payments?: SoPaymentRecord[]
  LinkedInquiries?: SoLinkedInquiryRecord[]
  LinkedPreSales?: SoLinkedPreSaleRecord[]
  Violations?: any[]
}

export type SoCategoryCounts = {
  all: number
  tyre: number
  battery: number
  unified?: number
}

export type SoPagedParams = {
  category?: "all" | SOCategory
  productTypeId?: number | null
  page?: number
  limit?: number
  sortBy?: string
  sortOrder?: "ASC" | "DESC"
}

export type SoPagedResult = {
  items: SoDetailedRecord[]
  totalCount: number
  categoryCounts: SoCategoryCounts
  page: number
  limit: number
  offset: number
  totalPages: number
}

export type SoCustomerPayload = {
  SoID: number
  CustomerID: number
}

export type SoCustomerRecord = {
  ID: number
  SoID: number
  CustomerID: number
}

export type SoWalkinCustomerPayload = {
  SoID: number
  CustomerName: string
  CustomerPhone: string
  CustomerAddress: string
  CustomerEmail?: string
  VehicleNumber?: string
  TinNo?: string
  VatNo?: string
}

export type SoWalkinCustomerRecord = {
  ID: number
  SoID: number
  CustomerName: string
  CustomerPhone: string
  CustomerAddress: string
  CustomerEmail?: string | null
  VehicleNumber?: string | null
  TinNo?: string | null
  VatNo?: string | null
}

export type SoTyrePayload = {
  SoID: number
  TyreID: number
  Price: number
  Discount: number
  Qty: number
  NeedToOrderQty: number
  IsAdminApproved?: number
}

export type SoTyreRecord = {
  ID: number
  SoID: number
  TyreID: number
  Price: number
  Discount: number
  Qty: number
  NeedToOrderQty: number
  IsAdminApproved: number
  Size?: string
  Pattern?: string
  Brand?: string
  returnedQty?: number
  reTurnCompleted?: number | boolean
}

export type SoReturnTyresPayload = {
  SoID: number
  SoTyreID: number
  TyreID: number
  Price: number
  Discount: number
  Qty: number
  NeedToOrderQty: number
  ReturnDate: string
  Reason?: string
  AllocationId?: number
  StorageManagerID?: number | null
  StorageManagerBatchID?: number | null
  DOT?: string | null
}

export type SoReturnTyresRecord = {
  ID: number
  SoTyreID: number
  Qty: number
  ReturnDate: string
  Reason?: string | null
  TyreID?: number
  Size?: string
  Pattern?: string
  Brand?: string
  Price?: number
  StatusId?: number | null
  SalesReturnID?: number | null
  StatusCode?: string | null
  StatusName?: string | null
}

export type PoPayload = {
  SoID: number
  IsAdminApproved?: number
  IsSupplierApproved?: number
  Date?: string
}

export type PoTyrePayload = {
  POID: number
  TyreID: number
  Price: number
  Discount: number
  Qty: number
  IsAdminApproved?: number
}

export type StorageAllocationInput = {
  StorageManagerID: number | null
  StorageManagerBatchID?: number | null
  Qty: number
  TakeNowQty?: number | null
}

export type SoTyreStorageAllocationRecord = {
  Id: number
  AllocationID?: number
  SoTyreID: number
  StorageManagerID: number | null
  StorageManagerBatchID: number | null
  Qty: number
  CreatedAt?: string
  LocationName?: string | null
  DOT?: string | null
  AvailableQty?: number
  ReturnedQty?: number
}

export type SoBatteryStorageAllocationRecord = {
  Id: number
  AllocationID?: number
  SoBatteryID: number
  BatteryStorageManagerID: number | null
  BatteryStorageManagerBatchID: number | null
  Qty: number
  CreatedAt?: string
  LocationName?: string | null
  BatchCode?: string | null
  ExpiryDate?: string | null
  AvailableQty?: number
  ReturnedQty?: number
}

export type ReturnAllocationItem = {
  allocationId: number
  storageManagerId: number | null
  storageManagerBatchId: number | null
  dot: string | null
  batchCode?: string | null
  expiryDate?: string | null
  locationName: string | null
  allocatedQty: number
  alreadyReturned: number
  returnQty: number
}

export type SalesOrderLineInput = {
  TyreID?: number | null
  BatteryID?: number | null
  Price: number
  Discount: number
  Allocations: StorageAllocationInput[]
  NeedToOrderQty: number
  TakeNowQty?: number | null
  IsAdminApproved?: number
}

export type SalesOrderPaymentInput = {
  CashPayment: {
    PaymentTypeCode: string
    AmountReceived: number
    BalanceToReturn: number
  } | null
  ChequePayment: {
    PaymentTypeCode: string
    ChequeNumber: string
    ChequeDate: string
    BankName: string
    Amount: number
  } | null
  BankTransferPayment: {
    PaymentTypeCode: string
    BankDetailsID: number
    Amount: number
    BankName?: string
    AccountNumber?: string
    AccountName?: string
    Branch?: string
  } | null
  IsAdvance?: boolean
}

export type CreateSalesOrderPayload = {
  Date: string
  Category?: SOCategory
  IsAdvance?: boolean
  InquiryID?: number
  CustomerID?: number | null
  CustomerName?: string
  CustomerPhone?: string
  CustomerAddress?: string
  CustomerEmail?: string
  VehicleNumber?: string
  TinNo?: string
  VatNo?: string
  IsAdminApproved?: number
  IsCompleted?: number
  IsPaymentCompleted?: number
  Payment?: SalesOrderPaymentInput
  UpfrontPaymentAmount?: number
  CreditOverride?: CreditOverridePayload | null
  Lines?: SalesOrderLineInput[]
  items?: SOItemPayload[]
}

export type CreateSalesOrderWithAutoPOResult = {
  so: SoRecord
  customerLink: SoCustomerRecord | SoWalkinCustomerRecord
  lineItems: (SoTyreRecord | SoBatteryRecord)[]
  po: PoRecord | null
  poTyres: PoTyreRecord[]
  poBatteries?: any[]
  delivery: SoDeliveryRecord | null
}

export type CompleteSalesOrderResult = {
  success: boolean
  soId: number
  isCompleted: 1
}

export type SoWarehouseDispatchLine = {
  tyreId: number
  displayName: string
  dot: string
  storageManagerId: number | null
  qty: number
}

export type SoWarehouseDispatchSite = {
  locationId: number | null
  locationName: string
  locationCode: string
  totalQty: number
  lines: SoWarehouseDispatchLine[]
}

export type SoWarehouseDispatch = {
  soId: number
  date: string
  deliveryId?: number
  deliveryDate?: string
  gatePassNo?: string
  customerName: string
  customerCode: string
  warehouses: SoWarehouseDispatchSite[]
}
