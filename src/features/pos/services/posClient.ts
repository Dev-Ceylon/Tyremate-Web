import type {
  PosCatalogProduct,
  PosCatalogResponse,
  PosCheckoutResult,
  PosHeldCartRecord,
  PosReceiptTemplate,
  PosTenderInput,
} from "../models/pos"

export const posClient = {
  getCatalog(params?: {
    page?: number
    limit?: number
    productTypeId?: number | null
    search?: string
    favoritesOnly?: boolean
    locationId?: number | null
  }): Promise<PosCatalogResponse> {
    return window.api.pos.getCatalog(params ?? {})
  },

  lookupBarcode(barcode: string, locationId?: number | null): Promise<PosCatalogProduct> {
    return window.api.pos.lookupBarcode(barcode, locationId ?? null)
  },

  setFavorite(productId: number, isFavorite: boolean) {
    return window.api.pos.setFavorite(productId, isFavorite)
  },

  setBarcode(productId: number, barcode: string | null) {
    return window.api.pos.setBarcode(productId, barcode)
  },

  generateMissingBarcodes(productIds?: number[]) {
    return window.api.pos.generateMissingBarcodes(productIds ?? [])
  },

  listHeldCarts(params?: { branchId?: number | null; limit?: number }): Promise<PosHeldCartRecord[]> {
    return window.api.pos.listHeldCarts(params ?? {})
  },

  saveHeldCart(payload: {
    id?: number | null
    branchId?: number | null
    locationId?: number | null
    customerId?: number | null
    label?: string
    items: unknown[]
    orderDiscountPercent?: number
    notes?: string
  }): Promise<PosHeldCartRecord> {
    return window.api.pos.saveHeldCart(payload)
  },

  deleteHeldCart(id: number): Promise<{ deleted: boolean }> {
    return window.api.pos.deleteHeldCart(id)
  },

  checkout(payload: {
    items: Array<{
      productId: number
      quantity: number
      unitPrice: number
      discountPercent: number
    }>
    tenders: PosTenderInput[]
    customerId?: number | null
    branchId?: number | null
    locationId?: number | null
    orderDiscountPercent?: number
    heldCartId?: number | null
    notes?: string
    date?: string
  }): Promise<PosCheckoutResult> {
    return window.api.pos.checkout(payload)
  },

  getReceiptTemplate(): Promise<PosReceiptTemplate> {
    return window.api.pos.getReceiptTemplate()
  },

  saveReceiptTemplate(payload: Partial<PosReceiptTemplate>): Promise<PosReceiptTemplate> {
    return window.api.pos.saveReceiptTemplate(payload)
  },

  getSaleReceipt(soId: number) {
    return window.api.pos.getSaleReceipt(soId)
  },
}
