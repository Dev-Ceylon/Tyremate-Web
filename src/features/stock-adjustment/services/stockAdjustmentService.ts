import type {
  CreateStockAdjustmentPayload,
  ReviewStockAdjustmentPayload,
  StockAdjustmentFilters,
  StockAdjustmentRecord,
  StockAdjustmentSummary,
} from "../models/stockAdjustment"

export const stockAdjustmentService = {
  getAll(filters?: StockAdjustmentFilters): Promise<StockAdjustmentRecord[]> {
    return window.api.stockAdjustment.getAll(filters)
  },

  getById(id: number): Promise<StockAdjustmentRecord> {
    return window.api.stockAdjustment.getById(id)
  },

  getSummary(filters?: StockAdjustmentFilters): Promise<StockAdjustmentSummary> {
    return window.api.stockAdjustment.getSummary(filters)
  },

  create(payload: CreateStockAdjustmentPayload): Promise<StockAdjustmentRecord> {
    return window.api.stockAdjustment.create(payload)
  },

  approve(id: number, payload?: ReviewStockAdjustmentPayload): Promise<StockAdjustmentRecord> {
    return window.api.stockAdjustment.approve(id, payload)
  },

  reject(id: number, payload: ReviewStockAdjustmentPayload): Promise<StockAdjustmentRecord> {
    return window.api.stockAdjustment.reject(id, payload)
  },

  exportCsv(filters?: StockAdjustmentFilters) {
    return window.api.stockAdjustment.exportCsv(filters)
  },

  saveCsv(filters?: StockAdjustmentFilters) {
    return window.api.stockAdjustment.saveCsv(filters)
  },
}
