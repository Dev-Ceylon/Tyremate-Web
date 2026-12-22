import type { CreatePoPayload, PoDetailedRecord, PoRecord, UpdateStandalonePoPayload, PoTyreAllocationPayload, PoPendingCount, PoTyreBatchPayload, PoTyreBatchRecord, PoTyreBatchStatusRecord } from "../models/purchaseOrder"
import type { StorageLocationRecord } from "../../master-data/storage-locations/models/storageLocation"

/**
 * Client for interacting with Purchase Order (PO) APIs via the Electron preload bridge.
 * This layer directly calls the IPC methods exposed by the main process.
 */
export const poClient = {
  /**
   * Fetches all purchase orders, optionally filtered by category ('tyre' | 'battery').
   */
  getPOs(category?: string): Promise<PoDetailedRecord[]> {
    return window.api.po.getPOs(category)
  },

  getPaged(filters?: Record<string, any>): Promise<{ items: PoRecord[]; total: number; page: number; limit: number; totalPages: number }> {
    return window.api.po.getPaged(filters)
  },

  createUnifiedPO(data: any): Promise<PoRecord> {
    return window.api.po.createUnified(data)
  },

  updateUnifiedPO(poId: number, data: any): Promise<PoRecord> {
    return window.api.po.updateUnified(poId, data)
  },

  updateItemSupplierApproval(id: number, isApproved: boolean | null): Promise<any> {
    return window.api.po.updateItemSupplierApproval(id, isApproved)
  },

  reassignItemSupplier(
    id: number,
    payload: { SupplierId: number; Qty?: number; UnitCost?: number; ExpectedDeliveryDate?: string | null },
  ): Promise<PoDetailedRecord> {
    return window.api.po.reassignItemSupplier(id, payload)
  },

  updateItemSupplierDeliveryDates(id: number, dates: { ExpectedDeliveryDate?: string | null; ActualDeliveryDate?: string | null }): Promise<any> {
    return window.api.po.updateItemSupplierDeliveryDates(id, dates)
  },

  allocateItemLocations(payloads: Array<{ POId: number; POItemId: number; LocationId: number }>): Promise<any> {
    return window.api.po.allocateItemLocations(payloads)
  },

  /**
   * Fetches the count of pending (open) purchase orders, optionally filtered by category.
   */
  getPendingPOCount(category?: string): Promise<PoPendingCount> {
    return window.api.po.getPendingPOCount(category)
  },

  /**
   * Fetches a single purchase order by its ID.
   */
  getPOById(poId: number): Promise<PoDetailedRecord> {
    return window.api.po.getPOById(poId)
  },

  createPO(data: CreatePoPayload): Promise<PoRecord> {
    return window.api.po.createStandalonePO(data)
  },

  updatePO(poId: number, data: Partial<CreatePoPayload>): Promise<PoRecord> {
    return window.api.po.updateStandalonePO(poId, data)
  },

  updateStandalonePO(poId: number, data: UpdateStandalonePoPayload): Promise<PoRecord> {
    return window.api.po.updateStandalonePO(poId, data)
  },

  deletePO(poId: number): Promise<{ success: boolean }> {
    return window.api.po.deletePO(poId)
  },

  updateSupplierApproval(id: number, isApproved: boolean | null): Promise<any> {
    return window.api.po.updateSupplierApproval(id, isApproved)
  },

  updateSupplierDeliveryDate(
    id: number,
    dates: { ExpectedDeliveryDate?: string | null; ActualDeliveryDate?: string | null }
  ): Promise<any> {
    return window.api.po.updateSupplierDeliveryDate(id, dates)
  },

  updatePOStatus(poId: number, statusCode: string): Promise<any> {
    return window.api.po.updatePOStatus(poId, statusCode)
  },

  updatePoTyreStatus(poTyresId: number, statusCode: string): Promise<any> {
    return window.api.poTyres.updatePoTyreStatus(poTyresId, statusCode)
  },

  getPoTyreBatches(poTyresId: number): Promise<PoTyreBatchRecord[]> {
    return window.api.poTyres.getPoTyreBatches(poTyresId)
  },

  savePoTyreBatches(poTyresId: number, batches: PoTyreBatchPayload[]): Promise<PoTyreBatchRecord[]> {
    return window.api.poTyres.savePoTyreBatches(poTyresId, batches)
  },

  getPoTyreBatchStatusByPoId(poId: number): Promise<PoTyreBatchStatusRecord[]> {
    return window.api.poTyres.getPoTyreBatchStatusByPoId(poId)
  },

  allocateLocation(payloads: PoTyreAllocationPayload[]): Promise<any> {
    return window.api.po.allocateLocation(payloads)
  },

  getStorageLocationsByLocationType(locationTypeId: number): Promise<StorageLocationRecord[]> {
    return window.api.storageLocations.getStorageLocationsByLocationType(locationTypeId)
  },
}
