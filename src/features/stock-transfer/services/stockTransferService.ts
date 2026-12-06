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
} from "../models/stockTransfer"

export const stockTransferService = {
  getAll(filters?: StockTransferFilters): Promise<StockTransferRecord[]> {
    return window.api.stockTransfer.getAll(filters)
  },

  getById(id: number): Promise<StockTransferRecord> {
    return window.api.stockTransfer.getById(id)
  },

  getSummary(filters?: StockTransferFilters): Promise<StockTransferSummary> {
    return window.api.stockTransfer.getSummary(filters)
  },

  getAvailableLots(params: {
    category: StockTransferCategory
    locationId: number
  }): Promise<TransferableLotOption[]> {
    return window.api.stockTransfer.getAvailableLots(params)
  },

  create(payload: CreateStockTransferPayload): Promise<StockTransferRecord> {
    return window.api.stockTransfer.create(payload)
  },

  dispatch(id: number, payload?: DispatchStockTransferPayload): Promise<StockTransferRecord> {
    return window.api.stockTransfer.dispatch(id, payload)
  },

  receive(id: number, payload?: ReceiveStockTransferPayload): Promise<StockTransferRecord> {
    return window.api.stockTransfer.receive(id, payload)
  },

  cancel(id: number, payload?: CancelStockTransferPayload): Promise<StockTransferRecord> {
    return window.api.stockTransfer.cancel(id, payload)
  },

  exportCsv(filters?: StockTransferFilters) {
    return window.api.stockTransfer.exportCsv(filters)
  },

  saveCsv(filters?: StockTransferFilters) {
    return window.api.stockTransfer.saveCsv(filters)
  },
}
