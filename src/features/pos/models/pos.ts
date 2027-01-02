export type PosTenderCode = "csh" | "card" | "btr" | "wlt" | "chq"

export interface PosCatalogProduct {
  Id: number
  ProductTypeId: number
  ProductTypeCode: string
  ProductTypeName: string
  TrackStock: boolean
  TrackBatch: boolean
  Code: string
  Barcode: string | null
  Name: string
  Brand: string | null
  Model: string | null
  Unit: string | null
  UnitPrice: number
  CostPrice: number
  MaxDiscountPercent: number
  ReorderLevel: number
  IsFavorite: boolean
  OnHandQuantity: number
  ReservedQuantity: number
  AvailableQuantity: number
  TotalAvailableQuantity: number
}

export interface PosCatalogResponse {
  items: PosCatalogProduct[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface PosCartItem {
  productId: number
  code: string
  barcode: string | null
  name: string
  unit: string | null
  unitPrice: number
  maxDiscountPercent: number
  quantity: number
  discountPercent: number
  availableQuantity: number
}

export interface PosHeldCartRecord {
  Id: number
  BranchId: number | null
  LocationId: number | null
  CashierUserId: number | null
  CustomerId: number | null
  Label: string | null
  CreatedAt: string
  UpdatedAt: string
  Cart: {
    items: PosCartItem[]
    orderDiscountPercent?: number
    notes?: string
  }
}

export interface PosTenderInput {
  paymentTypeCode: PosTenderCode
  amountTendered: number
  reference?: string
  bankDetailsId?: number | null
  chequeNumber?: string
  chequeDate?: string
  bankName?: string
}

export interface PosSaleTenderRecord {
  PaymentTypeCode: PosTenderCode
  Amount: number
  AmountTendered: number
  ChangeGiven: number
  Reference: string | null
}

export interface PosReceiptTemplate {
  Id: number
  PaperWidthMm: 80 | 58
  HeaderTitle: string
  SubHeader: string
  FooterText: string
  ShowLogo: boolean
  ShowTaxBreakdown: boolean
  ShowBarcode: boolean
  ShowCashier: boolean
  ShowCustomer: boolean
  UpdatedAt: string | null
  UpdatedBy: string | null
}

export interface PosCheckoutResult {
  so: {
    SoID: number
    SoNumber: string
    Date: string
    CustomerName?: string
    items?: Array<{
      Id: number
      ProductId: number
      ProductCode?: string
      ProductName?: string
      Quantity: number
      UnitPrice: number
      DiscountPercent: number
      LineTotal: number
    }>
  }
  tenders: PosSaleTenderRecord[]
  changeDue: number
  netTotal: number
  template: PosReceiptTemplate
}
