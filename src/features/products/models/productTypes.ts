export type ProductAttributeFieldType = "text" | "number" | "select" | "date" | "boolean"

export interface ProductAttributeField {
  key: string
  label: string
  type: ProductAttributeFieldType
  required: boolean
  searchable?: boolean
  options?: string[]
}

export interface ProductTypeRecord {
  Id: number
  Code: string
  Name: string
  Description: string | null
  IsSystem: boolean
  TrackStock: boolean
  TrackBatch: boolean
  TrackExpiry: boolean
  TrackWarranty: boolean
  TrackRecharge: boolean
  SupportsDag: boolean
  AllowDiscount: boolean
  DefaultUnit: string
  AttributeSchemaJson: string
  AttributeSchema: ProductAttributeField[]
  IsActive: boolean
  ProductCount?: number
  CreatedAt: string
  UpdatedAt: string
}

export interface ProductTypePayload {
  code?: string
  name: string
  description?: string | null
  trackStock?: boolean
  trackBatch?: boolean
  trackExpiry?: boolean
  trackWarranty?: boolean
  trackRecharge?: boolean
  supportsDag?: boolean
  allowDiscount?: boolean
  defaultUnit?: string
  attributeSchema?: ProductAttributeField[]
  isActive?: boolean
}

export interface ProductTypePagedResult {
  items: ProductTypeRecord[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ProductRecord {
  Id: number
  ProductTypeId: number
  ProductTypeCode?: string
  ProductTypeName?: string
  Code: string
  Name: string
  Brand: string | null
  Model: string | null
  Unit: string
  UnitPrice: number
  CostPrice: number
  MrpWithoutVat: number
  MrpWithVat: number
  MaxDiscountPercent: number
  ReorderLevel: number
  WarrantyMonths: number
  AttributesJson?: string
  Attributes: Record<string, string | number | boolean>
  IsActive: boolean
  CreatedAt?: string
  UpdatedAt?: string
}

export interface ProductPayload {
  productTypeId: number
  code: string
  name: string
  brand?: string | null
  model?: string | null
  unit?: string
  unitPrice?: number
  costPrice?: number
  mrpWithoutVat?: number
  mrpWithVat?: number
  maxDiscountPercent?: number
  reorderLevel?: number
  warrantyMonths?: number
  attributes?: Record<string, string | number | boolean>
  isActive?: boolean
}

export interface ProductGetPagedOptions {
  page?: number
  limit?: number
  productTypeId?: number | null
  search?: string
  activeOnly?: boolean
  sortBy?: "Name" | "Code" | "Brand" | "UnitPrice" | "CostPrice" | "CreatedAt" | "UpdatedAt"
  sortDir?: "ASC" | "DESC"
}

export interface ProductPagedResult {
  items: ProductRecord[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ProductSearchOptions {
  query?: string
  productTypeId?: number | null
  activeOnly?: boolean
  limit?: number
}

export interface ProductSupplierRecord {
  Id: number
  ProductId: number
  SupplierId: number
  SupplierCode?: string
  SupplierName?: string
  ProductCode?: string
  ProductName?: string
  SupplierSku: string | null
  LastCostPrice: number
  IsPreferred: boolean
  CreatedAt: string
  UpdatedAt: string
}

export interface ProductSupplierUpsertPayload {
  productId: number
  supplierId: number
  supplierSku?: string | null
  lastCostPrice?: number
  isPreferred?: boolean
}

export interface ProductSupplierPagedResult {
  items: ProductSupplierRecord[]
  total: number
  page: number
  limit: number
  totalPages: number
}
