const productSupplierRepo = require("../repositories/productSupplierRepository")
const productRepo = require("../repositories/productRepository")
const db = require("../database/connection")
const { NotFoundError, ValidationError } = require("../errors/appErrors")

exports.listByProduct = (productId, options = {}) => {
  return productSupplierRepo.listByProductId(productId, options)
}

exports.listBySupplier = (supplierId, options = {}) => {
  return productSupplierRepo.listBySupplierId(supplierId, options)
}

exports.upsert = (payload = {}) => {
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

  return productSupplierRepo.upsert({
    productId,
    supplierId,
    supplierSku: payload.supplierSku ?? payload.SupplierSku ?? null,
    lastCostPrice,
    isPreferred: Boolean(payload.isPreferred ?? payload.IsPreferred),
  })
}

exports.remove = (id) => {
  const existing = productSupplierRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product supplier mapping not found")
  }
  return productSupplierRepo.remove(id)
}
