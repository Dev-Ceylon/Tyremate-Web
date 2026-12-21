const productSupplierRepo = require("../repositories/productSupplierRepository")
const productRepo = require("../repositories/productRepository")
const masterDataAuditLogService = require("./masterDataAuditLogService")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")
const db = require("../database/connection")
const { NotFoundError, ValidationError } = require("../errors/appErrors")

const ENTITY_TYPE = "Product Supplier"

exports.listByProduct = (productId, options = {}) => {
  return productSupplierRepo.listByProductId(productId, options)
}

exports.listBySupplier = (supplierId, options = {}) => {
  return productSupplierRepo.listBySupplierId(supplierId, options)
}

exports.upsert = (payload = {}, ctx = null) => {
  const productId = Number(payload.productId ?? payload.ProductId)
  const supplierId = Number(payload.supplierId ?? payload.SupplierId)

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new ValidationError("Valid ProductId is required")
  }
  if (!Number.isInteger(supplierId) || supplierId <= 0) {
    throw new ValidationError("Valid SupplierId is required")
  }

  const product = productRepo.getById(productId)
  if (!product) {
    throw new NotFoundError("Product not found")
  }

  const supplier = db.prepare("SELECT SupplierID FROM SupplierM WHERE SupplierID = ?").get(supplierId)
  if (!supplier) {
    throw new NotFoundError("Supplier not found")
  }

  const lastCostPrice = Number(payload.lastCostPrice ?? payload.LastCostPrice ?? 0)
  if (!Number.isFinite(lastCostPrice) || lastCostPrice < 0) {
    throw new ValidationError("LastCostPrice must be a non-negative number")
  }

  const saved = productSupplierRepo.upsert({
    productId,
    supplierId,
    supplierSku: payload.supplierSku ?? payload.SupplierSku ?? null,
    lastCostPrice,
    isPreferred: Boolean(payload.isPreferred ?? payload.IsPreferred),
  })
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.UPDATE,
    entityType: ENTITY_TYPE,
    after: saved,
    ctx,
  })
  return saved
}

exports.remove = (id, ctx = null) => {
  const existing = productSupplierRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product supplier mapping not found")
  }
  const result = productSupplierRepo.remove(id)
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.DELETE,
    entityType: ENTITY_TYPE,
    before: existing,
    ctx,
  })
  return result
}
