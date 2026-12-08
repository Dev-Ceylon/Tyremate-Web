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
} from "../models/supplierPayables"
import type {
  SupplierStatementQueryParams,
  SupplierStatementResult,
} from "../models/supplierStatement"

export const supplierPayablesService = {
  getBills(filters?: SupplierBillFilters): Promise<SupplierBillRecord[]> {
    return window.api.supplierPayables.getBills(filters)
  },

  getBillById(id: number): Promise<SupplierBillRecord> {
    return window.api.supplierPayables.getBillById(id)
  },

  getBillSummary(filters?: SupplierBillFilters): Promise<SupplierBillSummary> {
    return window.api.supplierPayables.getBillSummary(filters)
  },

  getUnbilledGrns(filters?: {
    supplierId?: number | null
    poId?: number | null
  }): Promise<UnbilledGoodsReceiptSummary[]> {
    return window.api.supplierPayables.getUnbilledGrns(filters)
  },

  getGrnForBilling(grnId: number): Promise<GoodsReceiptForBilling> {
    return window.api.supplierPayables.getGrnForBilling(grnId)
  },

  getSupplierTotals(supplierId: number, asOfDate?: string): Promise<SupplierPayableTotals> {
    return window.api.supplierPayables.getSupplierTotals(supplierId, asOfDate)
  },

  createBillFromGrn(payload: CreateBillFromGrnPayload): Promise<SupplierBillRecord> {
    return window.api.supplierPayables.createBillFromGrn(payload)
  },

  createDirectBill(payload: CreateDirectBillPayload): Promise<SupplierBillRecord> {
    return window.api.supplierPayables.createDirectBill(payload)
  },

  createDebitNote(payload: CreateDebitNotePayload): Promise<SupplierDebitNoteRecord> {
    return window.api.supplierPayables.createDebitNote(payload)
  },

  cancelBill(id: number, payload: CancelBillPayload): Promise<SupplierBillRecord> {
    return window.api.supplierPayables.cancelBill(id, payload)
  },

  exportBillsCsv(filters?: SupplierBillFilters) {
    return window.api.supplierPayables.exportBillsCsv(filters)
  },

  saveBillsCsv(filters?: SupplierBillFilters) {
    return window.api.supplierPayables.saveBillsCsv(filters)
  },

  getPayments(filters?: SupplierPaymentFilters): Promise<SupplierPaymentRecord[]> {
    return window.api.supplierPayables.getPayments(filters)
  },

  getPaymentById(id: number): Promise<SupplierPaymentRecord> {
    return window.api.supplierPayables.getPaymentById(id)
  },

  recordPayment(payload: RecordSupplierPaymentPayload): Promise<SupplierPaymentRecord> {
    return window.api.supplierPayables.recordPayment(payload)
  },

  clearCheque(id: number, payload?: ClearSupplierChequePayload): Promise<SupplierPaymentRecord> {
    return window.api.supplierPayables.clearCheque(id, payload)
  },

  bounceOrCancelPayment(
    id: number,
    payload: BounceOrCancelPaymentPayload,
  ): Promise<SupplierPaymentRecord> {
    return window.api.supplierPayables.bounceOrCancelPayment(id, payload)
  },

  exportPaymentsCsv(filters?: SupplierPaymentFilters) {
    return window.api.supplierPayables.exportPaymentsCsv(filters)
  },

  savePaymentsCsv(filters?: SupplierPaymentFilters) {
    return window.api.supplierPayables.savePaymentsCsv(filters)
  },

  getStatement(params: SupplierStatementQueryParams): Promise<SupplierStatementResult> {
    return window.api.supplierPayables.getStatement(params)
  },

  exportStatementCsv(params: SupplierStatementQueryParams) {
    return window.api.supplierPayables.exportStatementCsv(params)
  },

  saveStatementCsv(params: SupplierStatementQueryParams) {
    return window.api.supplierPayables.saveStatementCsv(params)
  },
}
