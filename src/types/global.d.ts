import type { UpdateUserProfilePayload, UserProfileRecord } from "../features/account/models/userProfile"
import type { FeatureFlagsState } from "../features/feature-flags/models/featureFlags"
import type {
  CreateExpensePayload,
  ExpenseCategoryRecord,
  ExpenseFilterParams,
  ExpensePagedResult,
  ExpenseRecord,
  ExpenseSummary,
  ExpenseType,
  MarkExpensePaidPayload,
} from "../features/opex/models/expense"
import type { SupplierPayload, SupplierRecord, SupplierTypeRecord } from "../features/master-data/suppliers/models/supplier"
import type {
  ProductGetPagedOptions,
  ProductPagedResult,
  ProductPayload,
  ProductRecord,
  ProductSearchOptions,
  ProductStockSummary,
  ProductStorageBatchPagedResult,
  ProductStorageBatchRecord,
  ProductStoragePagedResult,
  ProductStorageRecord,
  ProductSupplierPagedResult,
  ProductSupplierRecord,
  ProductSupplierUpsertPayload,
  ProductTypePagedResult,
  ProductTypePayload,
  ProductTypeRecord,
  UnifiedStockSnapshotPagedResult,
} from "../features/products/models/productTypes"
import type {
  ActiveTargetsMap,
  SalesRepUser,
  SalesTargetFilter,
  SalesTargetPayload,
  SalesTargetRecord,
  SalesTargetUpdatePayload,
} from "../features/sales-target/models/salesTarget"
import type {
  SalesRepCalendarOptions,
  SalesRepCalendarResult,
  SalesRepDayActivityOptions,
  SalesRepDayActivityResult,
  SalesRepDrilldownResult,
  SalesRepLeaderboardResult,
  SalesRepPerformanceFilter,
  SalesRepScorecardFilter,
  SalesRepScorecardResult,
} from "../features/sales-rep-performance/models/salesRepPerformance"
import type { ContractorPayload, ContractorRecord } from "../features/master-data/contractors/models/contractor"
import type {
  CustomerPayload,
  CustomerRecord,
  CustomerSearchParams,
  CustomerSearchResult,
} from "../features/master-data/customers/models/customer"
import type {
  CreditOverridePayload,
  CustomerCreditEvaluation,
  CustomerCreditSnapshot,
} from "../features/master-data/customers/models/customerCredit"
import type {
  CustomerStatementQueryParams,
  CustomerStatementResult,
} from "../features/master-data/customers/models/customerStatement"
import type {
  CancelStockTransferPayload,
  CreateStockTransferPayload,
  DispatchStockTransferPayload,
  ReceiveStockTransferPayload,
  StockTransferCategory,
  StockTransferFilters,
  StockTransferRecord,
  StockTransferSummary,
  TransferableLotOption,
} from "../features/stock-transfer/models/stockTransfer"
import type {
  CreateStockAdjustmentPayload,
  ReviewStockAdjustmentPayload,
  StockAdjustmentFilters,
  StockAdjustmentRecord,
  StockAdjustmentSummary,
} from "../features/stock-adjustment/models/stockAdjustment"
import type {
  BounceOrCancelPaymentPayload,
  CancelBillPayload,
  ClearSupplierChequePayload,
  CreateBillFromGrnPayload,
  CreateDebitNotePayload,
  CreateDirectBillPayload,
  GoodsReceiptForBilling,
  RecordSupplierPaymentPayload,
  SupplierBillFilters,
  SupplierBillRecord,
  SupplierBillSummary,
  SupplierDebitNoteRecord,
  SupplierPayableTotals,
  SupplierPaymentFilters,
  SupplierPaymentRecord,
  UnbilledGoodsReceiptSummary,
} from "../features/supplier-payables/models/supplierPayables"
import type { BranchPayload, BranchRecord } from "../features/master-data/branches/models/branch"
import type {
  InquiryPayload,
  InquiryPagedParams,
  InquiryPagedResult,
  InquiryRecord,
  InquiryReminderPayload,
  InquiryReminderRecord,
} from "../features/inquiry/models/inquiry"
import type { LinkedPoRecord, LinkedInquiryRecord } from "../features/inquiry/models/inquiryPo"
import type { LinkedSoRecord, SoLinkedInquiryRecord } from "../features/inquiry/models/inquirySo"
import type {
  PreSalePagedParams,
  PreSalePagedResult,
  PreSalePayload,
  PreSaleRecord,
  PreSaleReminderPayload,
  PreSaleReminderRecord,
  SoLinkedPreSaleRecord,
} from "../features/pre-sale/models/preSale"
import type {
  ReminderPayload,
  ReminderRecord,
  PendingReminderRecord,
} from "../features/reminder/models/reminder"
import type {
  StorageLocationPayload,
  StorageLocationRecord,
} from "../features/master-data/storage-locations/models/storageLocation"
export type StorageLocationTypePayload = {
  LocationTypeCode: string
  LocationTypeName: string
}
export type StorageLocationTypeRecord = {
  Id: number
  LocationTypeCode: string
  LocationTypeName: string
}
import type { TyrePayload, TyreRecord } from "../features/master-data/tyres/models/tyre"
import type { BatteryPayload, BatteryRecord } from "../features/master-data/batteries/models/battery"
import type {
  BankDetailPayload,
  BankDetailRecord,
} from "../features/master-data/bank-details/models/bankDetail"
import type { TyreSupplier, TyreSupplierApiRecord } from "../features/tyre-suppliers/models/tyreSupplier"
import type { BatterySupplier, BatterySupplierApiRecord } from "../features/battery-suppliers/models/batterySupplier"
import type { User } from "../features/auth/models/user"
import type {
  SalesOrderPaymentPayload,
  CompleteChequePaymentResult as SOCompleteChequePaymentResult,
} from "../features/sales-order/models/payment"
import type { CashReceiptMetadata } from "../shared/payment/models/payment"
import type {
  CreateDagWithTyresPayload,
  CreateDagWithTyresResult,
  DagPayload,
  DagRecord,
  DagTyrePayload,
  DagTyreRecord,
  DagDetailedRecord,
  SellDagTyresPayload,
  SellDagTyresResult,
  UpdateDagTyreSerialCostResult,
  DagContractorApprovalRecord,
  DagContractorApprovalStatus,
  DagContractorAssignmentPayload,
  CompleteDagChequePaymentResult,
} from "../features/dag/models/dag"
import type { DagPaymentPayload } from "../features/dag/models/payment"
import type {
  DAGGatePassPayload,
  DAGGatePassRecord,
} from "../features/gatepass/dag-gatepass/models/dagGatePass"
import type {
  StorageManagerPayload,
  StorageManagerBatchRecord,
  StorageManagerLocationBatchRecord,
  StorageManagerLocationRecord,
  StorageManagerRecord,
} from "../features/storage-manager/models/storageManager"
import type {
  BatteryStorageManagerPayload,
  BatteryStorageManagerBatchPayload,
  BatteryStorageManagerBatchRecord,
  BatteryStorageManagerLocationBatchRecord,
  BatteryStorageManagerLocationRecord,
  BatteryStorageManagerRecord,
} from "../features/storage-manager/models/batteryStorageManager"
import type { ConsumablePayload, ConsumableRecord } from "../shared/models/consumables/consumable"
import type { ConsumableLocationPayload, ConsumableLocationRecord } from "../shared/models/consumables/consumableLocation"
import type { BatteryLocationPayload, BatteryLocationRecord } from "../features/master-data/battery-locations/models/batteryLocation"
import type { ConsumableStorageManagerPayload, ConsumableStorageManagerRecord } from "../shared/models/consumables/consumableStorageManager"
import type { StockSnapshotRecord } from "../features/stock-snapshot/models/stockSnapshot"
import type {
  CreateSalesOrderPayload,
  CreateSalesOrderWithAutoPOResult,
  CompleteSalesOrderResult,
  PoPayload,
  PoTyrePayload,
  PoTyreRecord,
  PoTyreBatchPayload,
  PoTyreBatchRecord,
  PoTyreBatchStatusRecord,
  PoRecord,
  SoCustomerPayload,
  SoCustomerRecord,
  SoPayload,
  SoRecord,
  PoTyreAllocationPayload,
  SoDetailedRecord,
  SoPagedParams,
  SoPagedResult,
  SoReturnTyresPayload,
  SoTodaySalesSummary,
  SoTyrePayload,
  SoTyreRecord,
  SoWarehouseDispatch,
  SoTyreStorageAllocationRecord,
  ReturnAllocationItem,
} from "../features/sales-order/models/salesOrder"
import type { SoDeliveryProgress, SoDeliveryRecord, SOGatePassRecord, RecordSoDeliveryPayload } from "../features/sales-order/models/delivery"
import type { PoPendingCount } from "../features/purchase-order/models/purchaseOrder"
import type { CountRecord } from "../shared/models/common/count"
import type { SalesTrendPoint } from "../shared/models/salesTrend"
import type { StatusRecord } from "../shared/model/status"
import type { DevTempLockStatus, DevTempLockConfigPayload } from "../features/dev-temp-lock/models/devTempLock"
import type { PrinterInfo } from "../shared/models/printer"
import type {
  NotificationCrudPayload,
  NotificationPayload,
  NotificationRecord,
  ReminderNotificationPayload
} from "../features/notification/models/notification"
import type {
  OtherServicePayload,
  OtherServiceRecord,
  OtherServiceDetailedRecord,
  OtherServicePaymentPayload,
  CompleteChequePaymentResult as OSCompleteChequePaymentResult,
  CompleteOtherServiceResult,
  MakeOSPaymentResult
} from "../features/other-service/models/otherService"
import type {
  ReportQueryParams,
  ExportReportParams,
  SalesReportOverview,
  SalesTransactionsReportResult,
  ReportExportResult,
  SaveCsvResult,
} from "../features/reports/sales-reports/models/salesReport"
import type {
  PoReportQueryParams,
  ExportPoReportParams,
  PoReportOverview,
  PoTransactionsReportResult,
} from "../features/reports/po-reports/models/poReport"
import type {
  CashFlowReportQueryParams,
  ExportCashFlowParams,
  CashFlowOverview,
  CashFlowLedgerResult,
} from "../features/reports/cash-flow-reports/models/cashFlowReport"
import type {
  BatteryReportQueryParams,
  ExportBatteryReportParams,
  BatteryReportOverview,
  BatteryTransactionsReportResult,
} from "../features/reports/battery-reports/models/batteryReport"
import type {
  ArAgingQueryParams,
  ExportArAgingParams,
  ArAgingReportResult,
} from "../features/reports/ar-aging-reports/models/arAgingReport"
import type {
  ApAgingQueryParams,
  ExportApAgingParams,
  ApAgingReportResult,
} from "../features/reports/ap-aging-reports/models/apAgingReport"
import type {
  SupplierStatementQueryParams,
  SupplierStatementResult,
} from "../features/supplier-payables/models/supplierStatement"
import type { GoodsReceiptPayload, GoodsReceiptLineRecord, PendingGoodsReceiptFilters, PendingGoodsReceiptRecord, PendingDagGoodsReceiptRecord, DagGoodsReceiptPayload, DagGoodsReceiptResult } from "../features/goods-receipt/models/goodsReceipt"
import type {
  InvoiceRecord,
  InvoiceDetailedRecord,
  InvoiceSourceType,
  DirectInvoicePayload,
  UpdateInvoicePayload,
  CancelInvoicePayload,
  CreditNotePayload,
} from "../features/invoice/models/invoice"

export { }

type IpcErrorInfo = {
  channel: string
  message: string
}

type ErrorAuditLogRecord = {
  Id: number
  Channel: string | null
  Code: string | null
  ErrorName: string
  Message: string
  StackTrace: string | null
  Details: string | null
  Source: string
  ChangedBy: string | null
  CreatedDateTime: string
}

type ErrorAuditLogQuery = {
  channel?: string
  code?: string
  limit?: number
}

type RendererErrorReportPayload = {
  channel?: string
  code?: string
  details?: unknown
  errorName?: string
  message: string
  source: "ipc" | "render" | "unhandled"
  stackTrace?: string | null
}

declare global {
  interface Window {
    api: {
      devTempLock: {
        getStatus: () => Promise<DevTempLockStatus>
        configure: (payload: DevTempLockConfigPayload) => Promise<DevTempLockStatus>
      }
      productTypes: {
        list: (options?: { activeOnly?: boolean; search?: string; page?: number; limit?: number }) => Promise<ProductTypePagedResult>
        getById: (id: number) => Promise<ProductTypeRecord>
        create: (payload: ProductTypePayload) => Promise<ProductTypeRecord>
        update: (id: number, payload: ProductTypePayload) => Promise<ProductTypeRecord>
        setActive: (id: number, isActive: boolean) => Promise<ProductTypeRecord>
      }
      //products
      products: {
        getProducts: () => Promise<any[]>
        getPaged: (options?: ProductGetPagedOptions) => Promise<ProductPagedResult>
        search: (options?: ProductSearchOptions) => Promise<ProductRecord[]>
        getById: (id: number) => Promise<ProductRecord>
        getByIds: (ids: number[]) => Promise<ProductRecord[]>
        create: (payload: ProductPayload) => Promise<ProductRecord>
        update: (id: number, payload: ProductPayload) => Promise<ProductRecord>
        setActive: (id: number, isActive: boolean) => Promise<ProductRecord>
      }
      productSuppliers: {
        listByProduct: (productId: number, options?: { page?: number; limit?: number }) => Promise<ProductSupplierPagedResult>
        listBySupplier: (supplierId: number, options?: { page?: number; limit?: number }) => Promise<ProductSupplierPagedResult>
        upsert: (payload: ProductSupplierUpsertPayload) => Promise<ProductSupplierRecord>
        remove: (id: number) => Promise<{ success: boolean }>
      }

      //suppliers
      suppliers: {
        suggest: (field: string, query: string) => Promise<string[]>
        getSuppliers: () => Promise<SupplierRecord[]>
        getSupplierById: (supplierId: number) => Promise<SupplierRecord>
        getSupplierTypes: () => Promise<SupplierTypeRecord[]>
        getSuppliersByProductType: (productTypeId: number) => Promise<SupplierRecord[]>
        createSupplier: (data: SupplierPayload) => Promise<SupplierRecord>
        updateSupplier: (supplierId: number, data: SupplierPayload) => Promise<SupplierRecord>
        deleteSupplier: (supplierId: number) => Promise<{ success: true }>
      }

      contractors: {
        suggest: (field: string, query: string) => Promise<string[]>
        getContractors: () => Promise<ContractorRecord[]>
        getContractorById: (contractorId: number) => Promise<ContractorRecord>
        createContractor: (data: ContractorPayload) => Promise<ContractorRecord>
        updateContractor: (contractorId: number, data: ContractorPayload) => Promise<ContractorRecord>
        deleteContractor: (contractorId: number) => Promise<{ success: true }>
      }

      customers: {
        suggest: (field: string, query: string) => Promise<string[]>
        getCustomers: () => Promise<CustomerRecord[]>
        searchCustomers: (params?: CustomerSearchParams) => Promise<CustomerSearchResult>
        getCustomerById: (customerId: number) => Promise<CustomerRecord>
        createCustomer: (data: CustomerPayload) => Promise<CustomerRecord>
        updateCustomer: (customerId: number, data: CustomerPayload) => Promise<CustomerRecord>
        deleteCustomer: (customerId: number) => Promise<{ success: true }>
      }

      inquiries: {
        getInquiries: () => Promise<InquiryRecord[]>
        getInquiriesPaged: (params?: InquiryPagedParams) => Promise<InquiryPagedResult>
        getInquiryById: (inquiryId: number) => Promise<InquiryRecord>
        createInquiry: (data: InquiryPayload) => Promise<InquiryRecord>
        updateInquiry: (inquiryId: number, data: InquiryPayload) => Promise<InquiryRecord>
        deleteInquiry: (inquiryId: number) => Promise<{ success: true }>
        updateInquiryStatus: (inquiryId: number, status: number) => Promise<InquiryRecord>
        completeDelivery: (inquiryId: number, deliveryId: number) => Promise<{ delivery: unknown; inquiry: InquiryRecord; autoCompleted?: boolean }>
        makePayment: (
          inquiryId: number,
          payment: SalesOrderPaymentPayload & { SoID?: number },
        ) => Promise<{
          success: boolean
          inquiryId: number
          soId: number | null
          isPaymentCompleted: number
          inquiry: InquiryRecord
        }>
        makeDeliveryPayment: (
          inquiryId: number,
          deliveryId: number,
          payment: SalesOrderPaymentPayload,
        ) => Promise<{
          success: boolean
          inquiryId: number
          soId: number
          deliveryId: number
          invoice: unknown
          isPaymentCompleted: number
          inquiry: InquiryRecord
        }>
        completeChequePayment: (
          inquiryId: number,
          paymentId: number,
        ) => Promise<{
          success: boolean
          inquiryId: number
          soId: number | null
          isPaymentCompleted: number
          inquiry: InquiryRecord
        }>
        addReminder: (inquiryId: number, data: InquiryReminderPayload) => Promise<InquiryReminderRecord>
        updateReminder: (reminderId: number, data: InquiryReminderPayload) => Promise<InquiryReminderRecord>
        markReminderDone: (reminderId: number, isDone: boolean) => Promise<InquiryReminderRecord>
        deleteReminder: (reminderId: number) => Promise<{ success: true }>
}

      //inquiry <-> purchase order links
      inquiryPo: {
        getByInquiryId: (inquiryId: number) => Promise<LinkedPoRecord[]>
        getByPoId: (poId: number) => Promise<LinkedInquiryRecord[]>
        link: (inquiryId: number, poId: number) => Promise<LinkedPoRecord[]>
        unlink: (inquiryId: number, poId: number) => Promise<LinkedPoRecord[]>
        getConversionLines: (inquiryId: number) => Promise<any[]>
      }

      //inquiry <-> sales order links
      inquirySo: {
        getByInquiryId: (inquiryId: number) => Promise<LinkedSoRecord[]>
        getBySoId: (soId: number) => Promise<SoLinkedInquiryRecord[]>
        link: (inquiryId: number, soId: number) => Promise<LinkedSoRecord[]>
        unlink: (inquiryId: number, soId: number) => Promise<LinkedSoRecord[]>
        getConversionLines: (inquiryId: number) => Promise<any[]>
      }

      preSales: {
        getPreSales: () => Promise<PreSaleRecord[]>
        getPreSalesPaged: (params?: PreSalePagedParams) => Promise<PreSalePagedResult>
        getPreSaleById: (preSaleId: number) => Promise<PreSaleRecord>
        createPreSale: (data: PreSalePayload) => Promise<PreSaleRecord>
        updatePreSale: (preSaleId: number, data: PreSalePayload) => Promise<PreSaleRecord>
        deletePreSale: (preSaleId: number) => Promise<{ success: true }>
        updatePreSaleStatus: (preSaleId: number, status: number) => Promise<PreSaleRecord>
        completeDelivery: (preSaleId: number, deliveryId: number) => Promise<{ delivery: unknown; preSale: PreSaleRecord; autoCompleted?: boolean }>
        makePayment: (
          preSaleId: number,
          payment: SalesOrderPaymentPayload & { SoID?: number },
        ) => Promise<{
          success: boolean
          preSaleId: number
          soId: number | null
          isPaymentCompleted: number
          preSale: PreSaleRecord
        }>
        makeDeliveryPayment: (
          preSaleId: number,
          deliveryId: number,
          payment: SalesOrderPaymentPayload,
        ) => Promise<{
          success: boolean
          preSaleId: number
          soId: number
          deliveryId: number
          invoice: unknown
          isPaymentCompleted: number
          preSale: PreSaleRecord
        }>
        completeChequePayment: (
          preSaleId: number,
          paymentId: number,
        ) => Promise<{
          success: boolean
          preSaleId: number
          soId: number | null
          isPaymentCompleted: number
          preSale: PreSaleRecord
        }>
        addReminder: (preSaleId: number, data: PreSaleReminderPayload) => Promise<PreSaleReminderRecord>
        updateReminder: (reminderId: number, data: PreSaleReminderPayload) => Promise<PreSaleReminderRecord>
        markReminderDone: (reminderId: number, isDone: boolean) => Promise<PreSaleReminderRecord>
        deleteReminder: (reminderId: number) => Promise<{ success: true }>
      }

      preSaleSo: {
        getByPreSaleId: (preSaleId: number) => Promise<LinkedSoRecord[]>
        getBySoId: (soId: number) => Promise<SoLinkedPreSaleRecord[]>
        link: (preSaleId: number, soId: number) => Promise<LinkedSoRecord[]>
        unlink: (preSaleId: number, soId: number) => Promise<LinkedSoRecord[]>
        getConversionLines: (preSaleId: number) => Promise<any[]>
      }

      //reminders
      reminders: {
        getReminders: () => Promise<ReminderRecord[]>
        getTodaysPendingReminders: () => Promise<PendingReminderRecord[]>
        getPendingReminders: () => Promise<ReminderRecord[]>
        getReminderById: (reminderId: number) => Promise<ReminderRecord>
        getReminderDetails: (reminderId: number) => Promise<any>
        createReminder: (data: ReminderPayload) => Promise<ReminderRecord>
        updateReminder: (reminderId: number, data: ReminderPayload) => Promise<ReminderRecord>
        markReminderCompleted: (reminderId: number, isCompleted: boolean) => Promise<ReminderRecord>
        deleteReminder: (reminderId: number) => Promise<{ success: true }>
        getSoIdBySOReminderId: (reminderId: number) => Promise<number | null>
        syncBatteryReminders: () => Promise<any>
        syncTyreExpiryReminders: () => Promise<any>
      }

      notifications: {
        getNotifications: () => Promise<NotificationRecord[]>
        getNotificationById: (notificationId: number) => Promise<NotificationRecord>
        getNotificationByCode: (code: string) => Promise<NotificationRecord>
        createNotification: (data: NotificationPayload) => Promise<NotificationRecord>
        updateNotification: (
          notificationId: number,
          data: NotificationPayload
        ) => Promise<NotificationRecord>
        deleteNotification: (notificationId: number) => Promise<{ success: true }>
        deleteAllNotifications: () => Promise<any>
      }

      errorAuditLogs: {
        getErrorAuditLogs: (options?: ErrorAuditLogQuery) => Promise<ErrorAuditLogRecord[]>
      }

      errorReporter: {
        report: (payload: RendererErrorReportPayload) => Promise<{ success: true }>
      }

      reminderEvents: {
        onChanged: (callback: (payload: any) => void) => (() => void) | void
      }

      storageLocations: {
        suggest: (field: string, query: string) => Promise<string[]>
        getStorageLocations: () => Promise<StorageLocationRecord[]>
        getStorageLocationsByBranch: (branchId: number, productTypeId?: number | null) => Promise<StorageLocationRecord[]>
        getStorageLocationsByLocationType: (locationTypeId: number) => Promise<StorageLocationRecord[]>
        getStorageLocationById: (id: number) => Promise<StorageLocationRecord>
        createStorageLocation: (data: StorageLocationPayload) => Promise<StorageLocationRecord>
        updateStorageLocation: (id: number, data: StorageLocationPayload) => Promise<StorageLocationRecord>
        deleteStorageLocation: (id: number) => Promise<{ success: true }>
      }

      storageLocationTypes: {
        suggest: (field: string, query: string) => Promise<string[]>
        getStorageLocationTypes: () => Promise<StorageLocationTypeRecord[]>
        getStorageLocationTypeById: (id: number) => Promise<StorageLocationTypeRecord>
        createStorageLocationType: (data: StorageLocationTypePayload) => Promise<StorageLocationTypeRecord>
        updateStorageLocationType: (id: number, data: StorageLocationTypePayload) => Promise<StorageLocationTypeRecord>
        deleteStorageLocationType: (id: number) => Promise<{ success: true }>
      }

      branches: {
        suggest: (field: string, query: string) => Promise<string[]>
        getBranches: () => Promise<BranchRecord[]>
        getBranchById: (id: number) => Promise<BranchRecord>
        createBranch: (data: BranchPayload) => Promise<BranchRecord>
        updateBranch: (id: number, data: BranchPayload) => Promise<BranchRecord>
        deleteBranch: (id: number) => Promise<{ success: true }>
      }

      bankDetails: {
        suggest: (field: string, query: string) => Promise<string[]>
        getBankDetails: () => Promise<BankDetailRecord[]>
        getBankDetailById: (id: number) => Promise<BankDetailRecord>
        createBankDetail: (data: BankDetailPayload) => Promise<BankDetailRecord>
        updateBankDetail: (id: number, data: BankDetailPayload) => Promise<BankDetailRecord>
        deleteBankDetail: (id: number) => Promise<{ success: true }>
      }

      storageManagers: {
        getStorageManagers: () => Promise<StorageManagerRecord[]>
        getStorageManagersByLocation: (locationId: number) => Promise<StorageManagerLocationRecord[]>
        getStorageManagerById: (id: number) => Promise<StorageManagerRecord>
        getStorageManagersByTyreId: (tyreId: number) => Promise<StorageManagerRecord[]>
        getBatchesByTyreId: (tyreId: number) => Promise<StorageManagerBatchRecord[]>
        getBatchesByStorageManagerId: (id: number) => Promise<StorageManagerBatchRecord[]>
        getBatchesByLocation: (locationId: number) => Promise<StorageManagerLocationBatchRecord[]>
        createStorageManager: (data: StorageManagerPayload) => Promise<StorageManagerRecord>
        updateStorageManager: (id: number, data: StorageManagerPayload) => Promise<StorageManagerRecord>
        deleteStorageManager: (id: number) => Promise<{ success: true }>
      }

      consumables: {
        suggest: (field: string, query: string) => Promise<string[]>
        getConsumables: () => Promise<ConsumableRecord[]>
        getConsumableById: (id: number) => Promise<ConsumableRecord>
        getConsumablesByCategory: (category: string) => Promise<ConsumableRecord[]>
        getConsumablesWithStock: () => Promise<ConsumableRecord[]>
        getLowStockCount: () => Promise<CountRecord>
        createConsumable: (data: ConsumablePayload) => Promise<ConsumableRecord>
        updateConsumable: (id: number, data: ConsumablePayload) => Promise<ConsumableRecord>
        deleteConsumable: (id: number) => Promise<{ success: true }>
      }

      consumableLocations: {
        suggest: (field: string, query: string) => Promise<string[]>
        getConsumableLocations: () => Promise<ConsumableLocationRecord[]>
        getConsumableLocationsByBranch: (branchId: number) => Promise<ConsumableLocationRecord[]>
        getConsumableLocationById: (id: number) => Promise<ConsumableLocationRecord>
        createConsumableLocation: (data: ConsumableLocationPayload) => Promise<ConsumableLocationRecord>
        updateConsumableLocation: (id: number, data: ConsumableLocationPayload) => Promise<ConsumableLocationRecord>
        deleteConsumableLocation: (id: number) => Promise<{ success: true }>
      }

      batteryLocations: {
        suggest: (field: string, query: string) => Promise<string[]>
        getBatteryLocations: () => Promise<BatteryLocationRecord[]>
        getBatteryLocationsByBranch: (branchId: number) => Promise<BatteryLocationRecord[]>
        getBatteryLocationById: (id: number) => Promise<BatteryLocationRecord>
        createBatteryLocation: (data: BatteryLocationPayload) => Promise<BatteryLocationRecord>
        updateBatteryLocation: (id: number, data: BatteryLocationPayload) => Promise<BatteryLocationRecord>
        deleteBatteryLocation: (id: number) => Promise<{ success: true }>
      }

      consumableStorageManagers: {
        getConsumableStorageManagers: () => Promise<ConsumableStorageManagerRecord[]>
        getConsumableStorageManagersByLocation: (locationId: number) => Promise<ConsumableStorageManagerRecord[]>
        getConsumableStorageManagerById: (id: number) => Promise<ConsumableStorageManagerRecord>
        createConsumableStorageManager: (data: ConsumableStorageManagerPayload) => Promise<ConsumableStorageManagerRecord>
        updateConsumableStorageManager: (id: number, data: ConsumableStorageManagerPayload) => Promise<ConsumableStorageManagerRecord>
        deleteConsumableStorageManager: (id: number) => Promise<{ success: true }>
      }

      batteryStorageManagers: {
        getBatteryStorageManagers: () => Promise<BatteryStorageManagerRecord[]>
        getBatteryStorageManagersByLocation: (locationId: number) => Promise<BatteryStorageManagerLocationRecord[]>
        getBatteryStorageManagerById: (id: number) => Promise<BatteryStorageManagerRecord>
        getBatteryStorageManagersByBatteryId: (batteryId: number) => Promise<BatteryStorageManagerRecord[]>
        getBatchesByBatteryId: (batteryId: number) => Promise<BatteryStorageManagerBatchRecord[]>
        getBatchesByStorageManagerId: (id: number) => Promise<BatteryStorageManagerBatchRecord[]>
        getBatchesByLocation: (locationId: number) => Promise<BatteryStorageManagerLocationBatchRecord[]>
        getStorageLocationsByBranch: (branchId: number, productTypeId?: number | null) => Promise<StorageLocationRecord[]>
        getStorageLocationById: (id: number) => Promise<StorageLocationRecord>
        createBatteryStorageManager: (data: BatteryStorageManagerPayload) => Promise<BatteryStorageManagerRecord>
        updateBatteryStorageManager: (id: number, data: BatteryStorageManagerPayload) => Promise<BatteryStorageManagerRecord>
        deleteBatteryStorageManager: (id: number) => Promise<{ success: true }>
        createBatch: (storageManagerId: number, data: BatteryStorageManagerBatchPayload) => Promise<BatteryStorageManagerBatchRecord>
        updateBatch: (id: number, data: BatteryStorageManagerBatchPayload) => Promise<BatteryStorageManagerBatchRecord>
        deleteBatch: (id: number) => Promise<{ success: true }>
      }

      otherServices: {
        getOtherServices: () => Promise<OtherServiceRecord[]>
        getOtherServiceById: (id: number) => Promise<OtherServiceDetailedRecord>
        createOtherService: (data: OtherServicePayload) => Promise<OtherServiceRecord>
        updateOtherService: (id: number, data: OtherServicePayload) => Promise<OtherServiceRecord>
        deleteOtherService: (id: number) => Promise<{ success: true }>
        makeAPaymentForOS: (osId: number, payload: OtherServicePaymentPayload) => Promise<MakeOSPaymentResult>
        completeChequePayment: (osId: number, paymentId: number) => Promise<OSCompleteChequePaymentResult>
        completeOtherService: (osId: number) => Promise<CompleteOtherServiceResult>
      }

      invoices: {
        getInvoices: () => Promise<InvoiceRecord[]>
        getOutstandingInvoices: () => Promise<InvoiceRecord[]>
        getInvoiceById: (invoiceId: number) => Promise<InvoiceDetailedRecord>
        getBySource: (sourceType: InvoiceSourceType, sourceId: number) => Promise<InvoiceDetailedRecord | null>
        getBySourceIds: (sourceType: InvoiceSourceType, sourceIds: number[]) => Promise<InvoiceRecord[]>
        generateFromSO: (soId: number) => Promise<InvoiceDetailedRecord>
        generateFromDAG: (dagId: number) => Promise<InvoiceDetailedRecord>
        generateFromOtherService: (osId: number) => Promise<InvoiceDetailedRecord>
        generateFromDelivery: (deliveryId: number) => Promise<InvoiceDetailedRecord>
        createDirect: (data: DirectInvoicePayload) => Promise<InvoiceDetailedRecord>
        updateInvoice: (invoiceId: number, data: UpdateInvoicePayload) => Promise<InvoiceDetailedRecord>
        cancelInvoice: (invoiceId: number, data: CancelInvoicePayload) => Promise<InvoiceDetailedRecord>
        createCreditNote: (invoiceId: number, data: CreditNotePayload) => Promise<InvoiceDetailedRecord>
        recordPayment: (invoiceId: number, data: { Payment: unknown }) => Promise<InvoiceDetailedRecord>
      }

      stockSnapshots: {
        getStockSnapshots: () => Promise<StockSnapshotRecord[]>
        getStockSnapshotByTyreId: (tyreId: number) => Promise<StockSnapshotRecord>
        getUnifiedPaged: (options?: {
          page?: number
          limit?: number
          productTypeId?: number | null
          branchId?: number | null
          search?: string
          lowStockOnly?: boolean
        }) => Promise<UnifiedStockSnapshotPagedResult>
      }

      productStorage: {
        getPaged: (options?: {
          page?: number
          limit?: number
          branchId?: number | null
          locationId?: number | null
          productTypeId?: number | null
          search?: string
          lowStockOnly?: boolean
        }) => Promise<ProductStoragePagedResult>
        getByProductIds: (productIds: number[]) => Promise<ProductStockSummary[]>
        listBatches: (storageId: number, options?: { includeEmpty?: boolean; page?: number; limit?: number }) => Promise<ProductStorageBatchPagedResult>
        listBatchesByStorageIds: (
          storageIds: number[],
          options?: { includeEmpty?: boolean; limit?: number },
        ) => Promise<Record<number, ProductStorageBatchRecord[]>>
        stockIn: (payload: {
          productId: number
          locationId: number
          quantity: number
          batchCode?: string | null
          dotOrSerial?: string | null
          manufactureDate?: string | null
          expiryDate?: string | null
          lastRechargedDate?: string | null
          unitCost?: number
        }) => Promise<{ storage: ProductStorageRecord; batch: ProductStorageBatchRecord | null }>
        stockOut: (payload: {
          productId: number
          locationId: number
          quantity: number
          batchId?: number | null
          strategy?: "FEFO" | "FIFO"
        }) => Promise<{ storage: ProductStorageRecord; deductions: any[] }>
        reserve: (payload: { productId: number; locationId: number; quantity: number }) => Promise<ProductStorageRecord>
        releaseReservation: (payload: { productId: number; locationId: number; quantity: number }) => Promise<ProductStorageRecord>
        updateRechargeDate: (payload: { batchId: number; lastRechargedDate: string }) => Promise<ProductStorageBatchRecord>
      }

      tyres: {
        suggest: (field: string, query: string) => Promise<string[]>
        getTyres: () => Promise<TyreRecord[]>
        getTyresWithAvailableQuantity: () => Promise<TyreRecord[]>
        searchTyresWithAvailableQuantity: (params?: { searchTerm?: string; limit?: number; offset?: number }) => Promise<{ items: TyreRecord[]; totalCount: number }>
        getLowStockCount: () => Promise<CountRecord>
        getTyreById: (tyreId: number) => Promise<TyreRecord>
        getTyreByIdWithAvailableQuantity: (tyreId: number) => Promise<TyreRecord>
        createTyre: (data: TyrePayload) => Promise<TyreRecord>
        updateTyre: (tyreId: number, data: TyrePayload) => Promise<TyreRecord>
        deleteTyre: (tyreId: number) => Promise<{ success: true }>
      }

      tyreSuppliers: {
        getSuppliersByTyreId: (tyreId: number) => Promise<TyreSupplierApiRecord[]>
        getAll: () => Promise<TyreSupplierApiRecord[]>
      }

      batteries: {
        suggest: (field: string, query: string) => Promise<string[]>
        getBatteries: () => Promise<BatteryRecord[]>
        getBatteriesWithAvailableQuantity: () => Promise<BatteryRecord[]>
        searchBatteriesWithAvailableQuantity: (params?: { searchTerm?: string; limit?: number; offset?: number }) => Promise<{ items: BatteryRecord[]; totalCount: number }>
        getLowStockCount: () => Promise<CountRecord>
        getBatteryById: (batteryId: number) => Promise<BatteryRecord>
        getBatteryByIdWithAvailableQuantity: (batteryId: number) => Promise<BatteryRecord>
        createBattery: (data: BatteryPayload) => Promise<BatteryRecord>
        updateBattery: (batteryId: number, data: BatteryPayload) => Promise<BatteryRecord>
        deleteBattery: (batteryId: number) => Promise<{ success: true }>
      }

      batterySuppliers: {
        getSuppliersByBatteryId: (batteryId: number) => Promise<BatterySupplierApiRecord[]>
        createBatterySupplier?: (data: { batteryId: number; supplierId: number; price: number }) => Promise<unknown>
        getAll?: () => Promise<BatterySupplierApiRecord[]>
      }

      so: {
        getSOs: (category?: string) => Promise<SoDetailedRecord[]>
        getSOsPaged: (params?: SoPagedParams) => Promise<SoPagedResult>
        getTodaySalesSummary: (date: string) => Promise<SoTodaySalesSummary>
        getSalesTrendSummary: (fromDate: string, toDate: string) => Promise<SalesTrendPoint[]>
        getSOById: (soId: number) => Promise<SoDetailedRecord>
        getTyresBySoId: (soId: number) => Promise<SoTyreRecord[]>
        getBatteriesBySoId: (soId: number) => Promise<any[]>
        getWarehouseDispatch: (soId: number) => Promise<SoWarehouseDispatch>
        getDeliveryWarehouseDispatch: (soId: number, deliveryId: number) => Promise<SoWarehouseDispatch>
        getDeliveryProgress: (soId: number) => Promise<SoDeliveryProgress>
        getDeliveryProgressBatch: (soIds: number[]) => Promise<Record<number, SoDeliveryProgress | null>>
        getDeliveries: (soId: number) => Promise<SoDeliveryRecord[]>
        getDeliveryById: (deliveryId: number) => Promise<SoDeliveryRecord | null>
        getGatePasses: () => Promise<SOGatePassRecord[]>
        getPendingGatePasses: () => Promise<SOGatePassRecord[]>
        recordDelivery: (soId: number, payload: RecordSoDeliveryPayload) => Promise<SoDeliveryRecord>
        issueDeliveryGatePass: (
          soId: number,
          deliveryId: number,
          options?: {
            overridePaymentIncomplete?: boolean
            creditOverride?: CreditOverridePayload | null
          },
        ) => Promise<SoDeliveryRecord>
        createSO: (data: SoPayload) => Promise<SoRecord>
        createSOWithAutoPO: (data: CreateSalesOrderPayload) => Promise<CreateSalesOrderWithAutoPOResult>
        updateSO: (soId: number, data: SoPayload) => Promise<SoRecord>
        deleteSO: (soId: number) => Promise<{ success: true }>
        makeAPaymentForSo(
          soId: number,
          paymentPayload: SalesOrderPaymentPayload
        ): Promise<{ success: boolean; soId: number; isPaymentCompleted: 0 | 1 }>;
        completeChequePayment(
          soId: number,
          paymentId: number
        ): Promise<SOCompleteChequePaymentResult>;
        completeSO: (soId: number) => Promise<CompleteSalesOrderResult>;
        createReturn: (soId: number, data: SoReturnTyresPayload) => Promise<SoTyreRecord>
        getReturnsBySoId: (soId: number) => Promise<any[]>
        getAllocationsBySoTyreId: (soTyreId: number) => Promise<SoTyreStorageAllocationRecord[]>
        getAllocationsBySoBatteryId: (soBatteryId: number) => Promise<any[]>
      }

      paymentReceipt: {
        choose: () => Promise<(CashReceiptMetadata & { previewDataUrl: string }) | null>
        chooseMultiple: () => Promise<(CashReceiptMetadata & { previewDataUrl: string })[]>
        saveFromPath: (sourcePath: string) => Promise<
          CashReceiptMetadata & { previewDataUrl: string }
        >
        read: (meta: CashReceiptMetadata) => Promise<{ dataUrl: string }>
        open: (meta: CashReceiptMetadata) => Promise<{ success: boolean; filePath: string }>
        delete: (meta: CashReceiptMetadata) => Promise<{ success: boolean }>
        attach: (payload: {
          PaymentID: number
          PaymentTypeCode: string
          receipts: CashReceiptMetadata[]
        }) => Promise<{ attached: number }>
        remove: (payload: {
          PaymentID: number
          PaymentTypeCode: string
          receiptId: number
        }) => Promise<{ changes: number }>
      }

      getPathForFile: (file: File) => string

      soCustomers: {
        getSoCustomers: () => Promise<SoCustomerRecord[]>
        getSoCustomerByPair: (soId: number, customerId: number) => Promise<SoCustomerRecord>
        createSoCustomer: (data: SoCustomerPayload) => Promise<SoCustomerRecord>
        updateSoCustomer: (
          currentSoId: number,
          currentCustomerId: number,
          data: SoCustomerPayload
        ) => Promise<SoCustomerRecord>
        deleteSoCustomer: (soId: number, customerId: number) => Promise<{ success: true }>
      }

      soTyres: {
        getSoTyres: () => Promise<SoTyreRecord[]>
        getSoTyreByPair: (soId: number, tyreId: number) => Promise<SoTyreRecord>
        createSoTyre: (data: SoTyrePayload) => Promise<SoTyreRecord>
        updateSoTyre: (soId: number, tyreId: number, data: SoTyrePayload) => Promise<SoTyreRecord>
        deleteSoTyre: (soId: number, tyreId: number) => Promise<{ success: true }>
      }

      po: {
        getPOs: (category?: string) => Promise<PoRecord[]>
        getPaged: (filters?: Record<string, any>) => Promise<{ items: PoRecord[]; total: number; page: number; limit: number; totalPages: number }>
        getPendingPOCount: (category?: string) => Promise<PoPendingCount>
        getPOById: (id: number) => Promise<PoRecord>
        createPO: (data: PoPayload) => Promise<PoRecord>
        createStandalonePO: (data: CreatePoPayload | any) => Promise<PoRecord>
        createUnified: (data: any) => Promise<PoRecord>
        updatePO: (id: number, data: PoPayload) => Promise<PoRecord>
        updateStandalonePO: (id: number, data: UpdateStandalonePoPayload | any) => Promise<PoRecord>
        updateUnified: (id: number, data: any) => Promise<PoRecord>
        deletePO: (id: number) => Promise<{ success: true }>
        updateSupplierApproval: (id: number, isApproved: boolean | null) => Promise<any>
        updateItemSupplierApproval: (id: number, isApproved: boolean | null) => Promise<any>
        reassignItemSupplier: (id: number, payload: { SupplierId: number; Qty?: number; UnitCost?: number; ExpectedDeliveryDate?: string | null }) => Promise<PoDetailedRecord>
        updateSupplierDeliveryDate: (id: number, dates: { ExpectedDeliveryDate?: string | null; ActualDeliveryDate?: string | null }) => Promise<any>
        updateItemSupplierDeliveryDates: (id: number, dates: { ExpectedDeliveryDate?: string | null; ActualDeliveryDate?: string | null }) => Promise<any>
        setSupplierExpectedDeliveryDate: (id: number, expectedDeliveryDate: string | null) => Promise<any>
        setSupplierActualDeliveryDate: (id: number, actualDeliveryDate: string | null) => Promise<any>
        updatePOStatus: (id: number, statusCode: string) => Promise<any>
        allocateLocation: (payloads: PoTyreAllocationPayload[]) => Promise<any>
        allocateItemLocations: (payloads: Array<{ POId: number; POItemId: number; LocationId: number }>) => Promise<any>
      }

      poTyres: {
        getPoTyres: () => Promise<PoTyreRecord[]>
        getPoTyreByPair: (poId: number, tyreId: number) => Promise<PoTyreRecord>
        createPoTyre: (data: PoTyrePayload) => Promise<PoTyreRecord>
        updatePoTyre: (poId: number, tyreId: number, data: PoTyrePayload) => Promise<PoTyreRecord>
        updatePoTyreStatus: (poTyresId: number, statusCode: string) => Promise<PoTyreRecord>
        deletePoTyre: (poId: number, tyreId: number) => Promise<{ success: true }>
        getPoTyreBatches: (poTyresId: number) => Promise<PoTyreBatchRecord[]>
        savePoTyreBatches: (poTyresId: number, batches: PoTyreBatchPayload[]) => Promise<PoTyreBatchRecord[]>
        getPoTyreBatchStatusByPoId: (poId: number) => Promise<PoTyreBatchStatusRecord[]>
      }

      goodsReceipts: {
        getByPOId: (poId: number) => Promise<GoodsReceiptLineRecord[]>
        getPending: (filters?: PendingGoodsReceiptFilters) => Promise<PendingGoodsReceiptRecord[]>
        getPendingPaged: (filters?: PendingGoodsReceiptFilters & { page?: number; limit?: number; search?: string }) => Promise<{ items: PendingGoodsReceiptRecord[]; total: number; page: number; limit: number; totalPages: number }>
        post: (payload: GoodsReceiptPayload) => Promise<GoodsReceiptLineRecord>
        getPendingDag: () => Promise<PendingDagGoodsReceiptRecord[]>
        postDag: (payload: DagGoodsReceiptPayload) => Promise<DagGoodsReceiptResult>
      }

      dag: {
        getDAGs: () => Promise<DagRecord[]>
        getDAGById: (id: number) => Promise<DagRecord>
        getDetailedDAGById: (id: number) => Promise<DagDetailedRecord>
        createDAG: (data: DagPayload) => Promise<DagRecord>
        createDAGWithTyres: (data: CreateDagWithTyresPayload) => Promise<CreateDagWithTyresResult>
        processPayments: (id: number, payments: DagPaymentPayload) => Promise<void>
        sellTyres: (id: number, payload: SellDagTyresPayload) => Promise<SellDagTyresResult>
        updateDAG: (id: number, data: DagPayload) => Promise<DagRecord>
        updateDAGTyreSerialCost: (id: number, cost: number | null) => Promise<UpdateDagTyreSerialCostResult>
        deleteDAG: (id: number) => Promise<{ success: true }>
        issueGatePass: (id: number) => Promise<DagRecord>
        updateDAGStatus: (id: number, statusCode: string) => Promise<DagRecord>
        markDAGArrived: (id: number) => Promise<DagRecord>
        markDAGArriving: (id: number, deliveryDate: string) => Promise<DagRecord>
        updateDAGDeliveryDate: (id: number, deliveryDate: string) => Promise<DagRecord>
        assignContractor: (
          id: number,
          payload: DagContractorAssignmentPayload
        ) => Promise<DagContractorApprovalRecord>
        updateContractorApproval: (
          approvalId: number,
          approvalStatus: DagContractorApprovalStatus
        ) => Promise<DagContractorApprovalRecord>
        getContractorApprovals: (id: number) => Promise<DagContractorApprovalRecord[]>
        completeChequePayment: (
          id: number,
          paymentId: number
        ) => Promise<CompleteDagChequePaymentResult>
      }

      dagTyres: {
        getDAGTyres: () => Promise<DagTyreRecord[]>
        getDAGTyresByDAGId: (dagId: number) => Promise<DagTyreRecord[]>
        getDAGTyreById: (id: number) => Promise<DagTyreRecord>
        createDAGTyre: (data: DagTyrePayload) => Promise<DagTyreRecord>
        updateDAGTyre: (id: number, data: DagTyrePayload) => Promise<DagTyreRecord>
        deleteDAGTyre: (id: number) => Promise<{ success: true }>
      }

      dagGatePass: {
        getDAGGatePasses: () => Promise<DAGGatePassRecord[]>
        getDAGGatePassById: (id: number) => Promise<DAGGatePassRecord>
        getDAGGatePassByDAGId: (dagId: number) => Promise<DAGGatePassRecord>
        createDAGGatePass: (data: DAGGatePassPayload) => Promise<DAGGatePassRecord>
        updateDAGGatePass: (id: number, data: DAGGatePassPayload) => Promise<DAGGatePassRecord>
        deleteDAGGatePass: (id: number) => Promise<{ success: true }>
      }

      statuses: {
        getStatuses: () => Promise<StatusRecord[]>
        getStatusById: (id: number) => Promise<StatusRecord>
        getStatusByCode: (statusCode: string) => Promise<StatusRecord>
      }

      notificationEvents: {
        onChanged: (
          callback: (payload: NotificationCrudPayload) => void
        ) => (() => void) | void
        inquiryNotification: (
          callback: (
            payload: ReminderNotificationPayload
          ) => void
        ) => (() => void) | void
        removeAllListeners: () => void
      }

      chequePayments: {
        getChequePaymentByPaymentId(
          paymentId: number
        ): Promise<any>;

        createChequePayment(
          payload: any
        ): Promise<any>;

        deleteChequePaymentByPaymentId(
          paymentId: number
        ): Promise<any>;

        getSoIdByChequeReminderId(
          chequeReminderId: number
        ): Promise<number>;

        getDagIdByChequeReminderId(
          chequeReminderId: number
        ): Promise<number>;

        getEntityByChequeReminderId(
          chequeReminderId: number
        ): Promise<{
          entityType: "so" | "dag" | "other_service";
          entityId: number;
          soId?: number;
          dagId?: number;
          osId?: number;
        } | null>;
      };

      printer: {
        getAll: () => Promise<PrinterInfo[]>
        testPrint: (printerName: string) => Promise<{ success: boolean }>
        getSelected: () => Promise<{ ID: number; Name: string } | undefined>
        setSelected: (name: string) => Promise<{ ID: number; Name: string }>
        clearSelected: () => Promise<{ changes: number }>
        printTemplate: (templateName: string, data: Record<string, unknown> | Record<string, unknown>[], deviceName: string) => Promise<{ success: boolean }>
        downloadTemplatePdf: (templateName: string, data: Record<string, unknown> | Record<string, unknown>[], defaultFileName: string) => Promise<{ success: boolean; canceled?: boolean; filePath?: string }>
      }

      salesReturn: {
        createRequest: (data: any) => Promise<any>
        inspectAndApprove: (data: any) => Promise<any>
        receiveToQuarantine: (data: any) => Promise<any>
        transferToSaleable: (data: any) => Promise<any>
        moveToScrapOrSupplier: (data: any) => Promise<any>
        reject: (data: any) => Promise<any>
        linkExchangeSalesOrder: (data: any) => Promise<any>
        list: () => Promise<any[]>
        getById: (salesReturnId: number) => Promise<any>
        getDetails: (salesReturnId: number) => Promise<any>
      }

      quarantine: {
        receiveToQuarantine: (data: any) => Promise<any>
        transferToSaleable: (data: any) => Promise<any>
        moveToScrapOrSupplier: (data: any) => Promise<any>
      }

      creditNote: {
        create: (data: any) => Promise<any>
        generateFromSalesReturn: (salesReturnId: number) => Promise<any>
        approve: (id: number) => Promise<any>
        cancel: (id: number, reason: string) => Promise<any>
        createRefund: (creditNoteId: number, data: any) => Promise<any>
        completeRefund: (refundId: number) => Promise<any>
        failRefund: (refundId: number, reason: string) => Promise<any>
        cancelRefund: (refundId: number, reason: string) => Promise<any>
        issueStoreCredit: (creditNoteId: number) => Promise<any>
        applyCustomerCredit: (customerId: number, invoiceId: number, amount: number) => Promise<any>
        getById: (id: number) => Promise<any>
        getByInvoiceId: (invoiceId: number) => Promise<any>
        getBySalesReturnId: (salesReturnId: number) => Promise<any>
        getCustomerCredit: (customerId: number) => Promise<any>
        getCustomerCreditTransactions: (customerId: number, limit?: number) => Promise<any>
        getRefundsByCreditNoteId: (creditNoteId: number) => Promise<any>
        getRefundsBySalesReturnId: (salesReturnId: number) => Promise<any>
        getPendingRefunds: () => Promise<any>
        getRefundMethods: () => Promise<Array<{ MethodId: number; MethodCode: string; MethodName: string }>>
        getCustomerCredit: (customerId: number) => Promise<any>
      }

      //auth
      auth: {
        login: (data: { username: string; password: string }) => Promise<User>
        getUser: () => Promise<User | null>
        clearUser: () => Promise<void>
        changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean }>
        onUnauthorized: (callback: () => void) => () => void
      }

      // Web edition: admin panel channels (see backend/apps/electron/ipc/admin.ipc.js)
      admin: {
        getCloudinaryConfig: () => Promise<any>
        setCloudinaryConfig: (config: any) => Promise<any>
        getBusinessConfig: () => Promise<any>
        setBusinessConfig: (config: any) => Promise<any>
        listUsers: () => Promise<any[]>
        listRoles: () => Promise<any[]>
        createUser: (payload: any) => Promise<{ id: number }>
        updateUser: (userId: number, payload: any) => Promise<{ success: boolean }>
        resetPassword: (userId: number, newPassword: string) => Promise<{ success: boolean }>
        getSchemaStatus: () => Promise<any>
        getTableCounts: () => Promise<{ name: string; rows: number }[]>
        seedSampleData: (options: { includeStock?: boolean }) => Promise<any>
        wipeAllData: () => Promise<{ success: boolean; tablesWiped: number; message: string }>
      }

      // Sales Targets (salesTarget.ipc.js)
      salesTarget: {
        getAll: (filter?: SalesTargetFilter) => Promise<SalesTargetRecord[]>
        getById: (id: number) => Promise<SalesTargetRecord>
        getMyActiveTargets: () => Promise<ActiveTargetsMap>
        create: (payload: SalesTargetPayload) => Promise<SalesTargetRecord>
        update: (id: number, payload: SalesTargetUpdatePayload) => Promise<SalesTargetRecord>
        delete: (id: number) => Promise<{ success: boolean; message?: string }>
        getSalesReps: () => Promise<SalesRepUser[]>
      }

      // Sales Rep Performance Analytics (salesRepPerformance.ipc.js — Admin & Super Admin only)
      salesRepPerformance: {
        getLeaderboard: (filters?: SalesRepPerformanceFilter) => Promise<SalesRepLeaderboardResult>
        getRepScorecard: (
          repId: number,
          filters?: SalesRepScorecardFilter
        ) => Promise<SalesRepScorecardResult>
        getRepCalendar: (
          repId: number,
          options?: SalesRepCalendarOptions
        ) => Promise<SalesRepCalendarResult>
        getRepDayActivity: (
          repId: number,
          options: SalesRepDayActivityOptions
        ) => Promise<SalesRepDayActivityResult>
        getRepDrilldown: (
          repId: number,
          filters?: SalesRepPerformanceFilter
        ) => Promise<SalesRepDrilldownResult>
        exportLeaderboardCsv: (
          filters?: SalesRepPerformanceFilter
        ) => Promise<ReportExportResult>
        saveLeaderboardCsv: (
          filters?: SalesRepPerformanceFilter
        ) => Promise<SaveCsvResult>
        getMyScorecard: (
          filters?: SalesRepScorecardFilter
        ) => Promise<SalesRepScorecardResult>
        getMyCalendar: (
          options?: SalesRepCalendarOptions
        ) => Promise<SalesRepCalendarResult>
        getMyDayActivity: (
          options: SalesRepDayActivityOptions
        ) => Promise<SalesRepDayActivityResult>
        getMyDrilldown: (
          filters?: SalesRepPerformanceFilter
        ) => Promise<SalesRepDrilldownResult>
      }

      customerCredit: {
        getSnapshot: (customerId: number, asOfDate?: string) => Promise<CustomerCreditSnapshot>
        evaluateOrder: (payload: {
          customerId: number
          orderTotal?: number
          upfrontPayment?: number
          asOfDate?: string
        }) => Promise<CustomerCreditEvaluation | null>
        getStatement: (params: CustomerStatementQueryParams) => Promise<CustomerStatementResult>
        exportStatementCsv: (params: CustomerStatementQueryParams) => Promise<ReportExportResult>
        saveStatementCsv: (params: CustomerStatementQueryParams) => Promise<SaveCsvResult>
      }

      stockTransfer: {
        getAll: (filters?: StockTransferFilters) => Promise<StockTransferRecord[]>
        getById: (id: number) => Promise<StockTransferRecord>
        getSummary: (filters?: StockTransferFilters) => Promise<StockTransferSummary>
        getAvailableLots: (params: {
          category: StockTransferCategory
          locationId: number
        }) => Promise<TransferableLotOption[]>
        create: (payload: CreateStockTransferPayload) => Promise<StockTransferRecord>
        createUnified: (payload: any) => Promise<StockTransferRecord>
        dispatch: (id: number, payload?: DispatchStockTransferPayload) => Promise<StockTransferRecord>
        receive: (id: number, payload?: ReceiveStockTransferPayload) => Promise<StockTransferRecord>
        cancel: (id: number, payload?: CancelStockTransferPayload) => Promise<StockTransferRecord>
        exportCsv: (filters?: StockTransferFilters) => Promise<ReportExportResult>
        saveCsv: (filters?: StockTransferFilters) => Promise<SaveCsvResult>
      }

      stockAdjustment: {
        getAll: (filters?: StockAdjustmentFilters) => Promise<StockAdjustmentRecord[]>
        getById: (id: number) => Promise<StockAdjustmentRecord>
        getSummary: (filters?: StockAdjustmentFilters) => Promise<StockAdjustmentSummary>
        create: (payload: CreateStockAdjustmentPayload) => Promise<StockAdjustmentRecord>
        createUnified: (payload: any) => Promise<StockAdjustmentRecord>
        approve: (id: number, payload?: ReviewStockAdjustmentPayload) => Promise<StockAdjustmentRecord>
        reject: (id: number, payload: ReviewStockAdjustmentPayload) => Promise<StockAdjustmentRecord>
        exportCsv: (filters?: StockAdjustmentFilters) => Promise<ReportExportResult>
        saveCsv: (filters?: StockAdjustmentFilters) => Promise<SaveCsvResult>
      }

      supplierPayables: {
        getBills: (filters?: SupplierBillFilters) => Promise<SupplierBillRecord[]>
        getBillById: (id: number) => Promise<SupplierBillRecord>
        getBillSummary: (filters?: SupplierBillFilters) => Promise<SupplierBillSummary>
        getUnbilledGrns: (filters?: {
          supplierId?: number | null
          poId?: number | null
        }) => Promise<UnbilledGoodsReceiptSummary[]>
        getGrnForBilling: (grnId: number) => Promise<GoodsReceiptForBilling>
        getSupplierTotals: (supplierId: number, asOfDate?: string) => Promise<SupplierPayableTotals>
        createBillFromGrn: (payload: CreateBillFromGrnPayload) => Promise<SupplierBillRecord>
        createDirectBill: (payload: CreateDirectBillPayload) => Promise<SupplierBillRecord>
        createDebitNote: (payload: CreateDebitNotePayload) => Promise<SupplierDebitNoteRecord>
        cancelBill: (id: number, payload: CancelBillPayload) => Promise<SupplierBillRecord>
        exportBillsCsv: (filters?: SupplierBillFilters) => Promise<ReportExportResult>
        saveBillsCsv: (filters?: SupplierBillFilters) => Promise<SaveCsvResult>

        getPayments: (filters?: SupplierPaymentFilters) => Promise<SupplierPaymentRecord[]>
        getPaymentById: (id: number) => Promise<SupplierPaymentRecord>
        recordPayment: (payload: RecordSupplierPaymentPayload) => Promise<SupplierPaymentRecord>
        clearCheque: (id: number, payload?: ClearSupplierChequePayload) => Promise<SupplierPaymentRecord>
        bounceOrCancelPayment: (
          id: number,
          payload: BounceOrCancelPaymentPayload,
        ) => Promise<SupplierPaymentRecord>
        exportPaymentsCsv: (filters?: SupplierPaymentFilters) => Promise<ReportExportResult>
        savePaymentsCsv: (filters?: SupplierPaymentFilters) => Promise<SaveCsvResult>
        getStatement: (params: SupplierStatementQueryParams) => Promise<SupplierStatementResult>
        exportStatementCsv: (params: SupplierStatementQueryParams) => Promise<ReportExportResult>
        saveStatementCsv: (params: SupplierStatementQueryParams) => Promise<SaveCsvResult>
      }

      realtime: {
        getSyncState: () => Promise<{
          inquiry: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
          so: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
          po: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
        }>
        setVisibility: (visible: boolean) => Promise<{ visible: boolean }>
        onEntitiesChanged: (
          callback: (payload: {
            changed: Array<"inquiry" | "so" | "po">
            state: {
              inquiry: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
              so: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
              po: { version: number; lastEntityId: number | null; lastAction: string | null; updatedAt: string | null }
            }
            timestamp: string
          }) => void,
        ) => () => void
      }

      onError: (callback: (info: IpcErrorInfo) => void) => () => void

      profile: {
        getMe: () => Promise<UserProfileRecord>
        updateMe: (payload: UpdateUserProfilePayload) => Promise<UserProfileRecord>
        getByUserId: (userId: number) => Promise<UserProfileRecord>
      }

      featureFlags: {
        getAll: () => Promise<FeatureFlagsState>
        setFlag: (key: string, enabled: boolean) => Promise<FeatureFlagsState>
        setFlags: (updates: Record<string, boolean>) => Promise<FeatureFlagsState>
      }

      expenses: {
        listCategories: (options?: { expenseType?: "ALL" | ExpenseType; activeOnly?: boolean }) => Promise<ExpenseCategoryRecord[]>
        createCategory: (payload: { code: string; name: string; expenseType: ExpenseType; description?: string | null }) => Promise<ExpenseCategoryRecord>
        updateCategory: (id: number, payload: { name: string; description?: string | null }) => Promise<ExpenseCategoryRecord>
        toggleCategory: (id: number, isActive: boolean) => Promise<ExpenseCategoryRecord>
        getPaged: (filters?: ExpenseFilterParams) => Promise<ExpensePagedResult>
        getById: (id: number) => Promise<ExpenseRecord>
        getSummary: (filters?: ExpenseFilterParams) => Promise<ExpenseSummary>
        create: (payload: CreateExpensePayload) => Promise<ExpenseRecord>
        update: (id: number, payload: CreateExpensePayload) => Promise<ExpenseRecord>
        approve: (id: number) => Promise<ExpenseRecord>
        reject: (id: number) => Promise<ExpenseRecord>
        markPaid: (id: number, payload?: MarkExpensePaidPayload) => Promise<ExpenseRecord>
        voidExpense: (id: number) => Promise<ExpenseRecord>
        deleteExpense: (id: number) => Promise<{ success: true }>
        exportCsv: (filters?: ExpenseFilterParams) => Promise<{ filename: string; csvContent: string; mimeType: string }>
        printVoucher: (id: number) => Promise<{ success: boolean }>
      }

      violations: {
        getBySoId: (soId: number) => Promise<any[]>
        getByInquiryId: (inquiryId: number) => Promise<any[]>
        getByPreSaleId: (preSaleId: number) => Promise<any[]>
        getByTyreId: (soTyreId: number) => Promise<any[]>
        getAll: (filters?: any) => Promise<any[]>
        getPending: () => Promise<any[]>
        getById: (violationId: number) => Promise<any>
        approve: (violationId: number, payload: any) => Promise<any>
        reject: (violationId: number, rejectReason: string) => Promise<any>
        create: (data: any) => Promise<any>
        getDOTsByViolationId: (violationId: number) => Promise<any[]>
      }

      reports: {
        getOverview: (params?: ReportQueryParams & { productTypeId?: number | null }) => Promise<SalesReportOverview>
        getTransactions: (params?: ReportQueryParams & { productTypeId?: number | null }) => Promise<SalesTransactionsReportResult>
        getUnifiedStockValuationAndExpiry: (params?: { productTypeId?: number | null; branchId?: number | null; limit?: number }) => Promise<any>
        exportToCsv: (params?: ExportReportParams) => Promise<ReportExportResult>
        saveCsv: (params?: ExportReportParams) => Promise<SaveCsvResult>

        getPoOverview: (params?: PoReportQueryParams) => Promise<PoReportOverview>
        getPoTransactions: (params?: PoReportQueryParams) => Promise<PoTransactionsReportResult>
        exportPoToCsv: (params?: ExportPoReportParams) => Promise<ReportExportResult>
        savePoCsv: (params?: ExportPoReportParams) => Promise<SaveCsvResult>

        getCashFlowOverview: (params?: CashFlowReportQueryParams) => Promise<CashFlowOverview>
        getCashFlowLedger: (params?: CashFlowReportQueryParams) => Promise<CashFlowLedgerResult>
        exportCashFlowToCsv: (params?: ExportCashFlowParams) => Promise<ReportExportResult>
        saveCashFlowCsv: (params?: ExportCashFlowParams) => Promise<SaveCsvResult>

        getBatteryOverview: (params?: BatteryReportQueryParams) => Promise<BatteryReportOverview>
        getBatteryTransactions: (params?: BatteryReportQueryParams) => Promise<BatteryTransactionsReportResult>
        exportBatteryToCsv: (params?: ExportBatteryReportParams) => Promise<ReportExportResult>
        saveBatteryCsv: (params?: ExportBatteryReportParams) => Promise<SaveCsvResult>

        getArAging: (params?: ArAgingQueryParams) => Promise<ArAgingReportResult>
        exportArAgingToCsv: (params?: ExportArAgingParams) => Promise<ReportExportResult>
        saveArAgingCsv: (params?: ExportArAgingParams) => Promise<SaveCsvResult>

        getApAging: (params?: ApAgingQueryParams) => Promise<ApAgingReportResult>
        exportApAgingToCsv: (params?: ExportApAgingParams) => Promise<ReportExportResult>
        saveApAgingCsv: (params?: ExportApAgingParams) => Promise<SaveCsvResult>
      }

      hr: {
        getSummary: () => Promise<import("../features/hr/models/hr").HrSummary>
        listDepartments: (options?: { activeOnly?: boolean }) => Promise<import("../features/hr/models/hr").HrDepartmentRecord[]>
        saveDepartment: (payload: Partial<import("../features/hr/models/hr").HrDepartmentRecord>) => Promise<import("../features/hr/models/hr").HrDepartmentRecord>
        listDesignations: (options?: { activeOnly?: boolean }) => Promise<import("../features/hr/models/hr").HrDesignationRecord[]>
        saveDesignation: (payload: Partial<import("../features/hr/models/hr").HrDesignationRecord>) => Promise<import("../features/hr/models/hr").HrDesignationRecord>
        listUsersForLinking: () => Promise<import("../features/hr/models/hr").HrLinkableUser[]>
        getEmployeesPaged: (filters?: import("../features/hr/models/hr").HrEmployeeFilterParams) => Promise<import("../features/hr/models/hr").HrEmployeePagedResult>
        getEmployeeById: (id: number) => Promise<import("../features/hr/models/hr").HrEmployeeRecord>
        getMyEmployee: () => Promise<import("../features/hr/models/hr").HrEmployeeRecord | null>
        createEmployee: (payload: import("../features/hr/models/hr").HrEmployeePayload) => Promise<import("../features/hr/models/hr").HrEmployeeRecord>
        updateEmployee: (id: number, payload: Partial<import("../features/hr/models/hr").HrEmployeePayload>) => Promise<import("../features/hr/models/hr").HrEmployeeRecord>
        listEmployeeEvents: (employeeId: number) => Promise<import("../features/hr/models/hr").HrEmployeeEventRecord[]>
        addEmployeeEvent: (payload: { EmployeeId: number; EventType: string; EventDate: string; Title: string; Details?: string }) => Promise<import("../features/hr/models/hr").HrEmployeeEventRecord>
        exportEmployeesCsv: (filters?: import("../features/hr/models/hr").HrEmployeeFilterParams) => Promise<string>
        getDailyAttendance: (params: { attendanceDate: string; branchId?: number | null }) => Promise<import("../features/hr/models/hr").HrDailyAttendanceRow[]>
        markBulkAttendance: (payload: { attendanceDate: string; branchId?: number | null; entries: Array<{ EmployeeId: number; BranchId?: number | null; Status: string; CheckInTime?: string | null; CheckOutTime?: string | null; Notes?: string | null }> }) => Promise<import("../features/hr/models/hr").HrDailyAttendanceRow[]>
        getEmployeeAttendanceHistory: (employeeId: number) => Promise<import("../features/hr/models/hr").HrAttendanceHistoryRow[]>
        getMonthlyAttendanceSummary: (params: { yearMonth: string; branchId?: number | null }) => Promise<import("../features/hr/models/hr").HrMonthlyAttendanceSummaryRow[]>
        getLeaveTypes: (options?: { activeOnly?: boolean }) => Promise<import("../features/hr/models/hr").HrLeaveTypeRecord[]>
        saveLeaveType: (payload: Partial<import("../features/hr/models/hr").HrLeaveTypeRecord>) => Promise<import("../features/hr/models/hr").HrLeaveTypeRecord>
        getLeaveBalances: (params: { employeeId: number; year?: number }) => Promise<import("../features/hr/models/hr").HrLeaveBalanceRecord[]>
        setLeaveBalance: (payload: { EmployeeId: number; LeaveTypeId: number; Year?: number; AllocatedDays: number }) => Promise<import("../features/hr/models/hr").HrLeaveBalanceRecord[]>
        getLeaveRequestsPaged: (filters?: import("../features/hr/models/hr").HrLeaveFilterParams) => Promise<import("../features/hr/models/hr").HrLeaveRequestPagedResult>
        createLeaveRequest: (payload: import("../features/hr/models/hr").HrLeaveRequestPayload) => Promise<import("../features/hr/models/hr").HrLeaveRequestRecord>
        reviewLeaveRequest: (id: number, payload: { decision: "APPROVED" | "REJECTED"; reviewNote?: string }) => Promise<import("../features/hr/models/hr").HrLeaveRequestRecord>
        cancelLeaveRequest: (id: number) => Promise<import("../features/hr/models/hr").HrLeaveRequestRecord>
        listDocuments: (employeeId: number) => Promise<import("../features/hr/models/hr").HrDocumentRecord[]>
        pickFile: () => Promise<{ sourcePath: string; fileName: string; size: number } | null>
        uploadDocument: (payload: { EmployeeId: number; DocType: string; Title: string; ExpiryDate?: string | null; sourcePath: string }) => Promise<import("../features/hr/models/hr").HrDocumentRecord>
        readDocument: (id: number) => Promise<{ dataUrl: string; mime: string; originalFileName: string }>
        openDocument: (id: number) => Promise<{ success: boolean; filePath: string }>
        deleteDocument: (id: number) => Promise<{ success: boolean }>
      }
      pos: {
        getCatalog: (options?: Record<string, unknown>) => Promise<import("../features/pos/models/pos").PosCatalogResponse>
        lookupBarcode: (barcode: string, locationId?: number | null) => Promise<import("../features/pos/models/pos").PosCatalogProduct>
        setFavorite: (productId: number, isFavorite: boolean) => Promise<{ Id: number; IsFavorite: number }>
        setBarcode: (productId: number, barcode: string | null) => Promise<{ Id: number; Code: string; Barcode: string | null }>
        generateMissingBarcodes: (productIds?: number[]) => Promise<{ updatedCount: number; items: Array<{ Id: number; Code: string; Barcode: string }> }>
        listHeldCarts: (options?: Record<string, unknown>) => Promise<import("../features/pos/models/pos").PosHeldCartRecord[]>
        saveHeldCart: (payload: Record<string, unknown>) => Promise<import("../features/pos/models/pos").PosHeldCartRecord>
        deleteHeldCart: (id: number) => Promise<{ deleted: boolean }>
        checkout: (payload: Record<string, unknown>) => Promise<import("../features/pos/models/pos").PosCheckoutResult>
        getReceiptTemplate: () => Promise<import("../features/pos/models/pos").PosReceiptTemplate>
        saveReceiptTemplate: (payload: Partial<import("../features/pos/models/pos").PosReceiptTemplate>) => Promise<import("../features/pos/models/pos").PosReceiptTemplate>
        getSaleReceipt: (soId: number) => Promise<import("../features/pos/models/pos").PosCheckoutResult>
      }
    }
  }
}
