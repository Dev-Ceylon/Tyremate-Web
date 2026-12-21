const productRepo = require("../repositories/productRepository")
const productTypeRepo = require("../repositories/productTypeRepository")
const masterDataAuditLogService = require("./masterDataAuditLogService")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")
const { validateProductPayload } = require("../validation/productValidation")
const { ConflictError, NotFoundError, ValidationError } = require("../errors/appErrors")

const ENTITY_TYPE = "Product"

exports.getPaged = (options = {}) => {
  return productRepo.getPaged(options)
}

exports.search = (options = {}) => {
  return productRepo.search(options)
}

exports.getById = (id) => {
  const product = productRepo.getById(id)
  if (!product) {
    throw new NotFoundError("Product not found")
  }
  return product
}

exports.getByIds = (ids = []) => {
  return productRepo.getByIds(ids)
}

exports.create = (payload = {}, ctx = null) => {
  const productTypeId = Number(payload.productTypeId ?? payload.ProductTypeId)
  if (!Number.isInteger(productTypeId) || productTypeId <= 0) {
    throw new ValidationError("Valid ProductTypeId is required")
  }
  const productType = productTypeRepo.getById(productTypeId)
  if (!productType) {
    throw new NotFoundError("Selected product type does not exist")
  }
  if (!productType.IsActive) {
    throw new ValidationError(`Product type "${productType.Name}" is inactive`)
  }

  const data = validateProductPayload(payload, productType, { isUpdate: false })
  const existing = productRepo.getByCode(data.Code)
  if (existing) {
    throw new ConflictError(`Product code "${data.Code}" already exists`)
  }

  const created = productRepo.create(data)
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.CREATE,
    entityType: ENTITY_TYPE,
    after: created,
    ctx,
  })
  return created
}

exports.update = (id, payload = {}, ctx = null) => {
  const existing = productRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product not found")
  }

  const targetTypeId = Number(payload.productTypeId ?? payload.ProductTypeId ?? existing.ProductTypeId)
  const productType = productTypeRepo.getById(targetTypeId)
  if (!productType) {
    throw new NotFoundError("Selected product type does not exist")
  }

  const data = validateProductPayload(payload, productType, { isUpdate: true, existing })
  if (data.Code !== existing.Code) {
    const duplicate = productRepo.getByCode(data.Code)
    if (duplicate && duplicate.Id !== existing.Id) {
      throw new ConflictError(`Product code "${data.Code}" already exists`)
    }
  }

  const updated = productRepo.update(id, data)
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.UPDATE,
    entityType: ENTITY_TYPE,
    before: existing,
    after: updated,
    ctx,
  })
  return updated
}

exports.setActive = (id, isActive, ctx = null) => {
  const existing = productRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product not found")
  }
  const updated = productRepo.setActive(id, Boolean(isActive))
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.UPDATE,
    entityType: ENTITY_TYPE,
    before: existing,
    after: updated,
    ctx,
  })
  return updated
}
