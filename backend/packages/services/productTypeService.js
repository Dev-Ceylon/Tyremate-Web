const productTypeRepo = require("../repositories/productTypeRepository")
const masterDataAuditLogService = require("./masterDataAuditLogService")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")
const { validateProductTypePayload } = require("../validation/productValidation")
const { ConflictError, NotFoundError, ValidationError } = require("../errors/appErrors")

const ENTITY_TYPE = "Product Type"

exports.list = (options = {}) => {
  return productTypeRepo.list(options)
}

exports.getById = (id) => {
  const record = productTypeRepo.getById(id)
  if (!record) {
    throw new NotFoundError("Product type not found")
  }
  return record
}

exports.create = (payload, ctx = null) => {
  const data = validateProductTypePayload(payload, { isUpdate: false })
  const existing = productTypeRepo.getByCode(data.Code)
  if (existing) {
    throw new ConflictError(`Product type code "${data.Code}" already exists`)
  }
  const created = productTypeRepo.create(data)
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.CREATE,
    entityType: ENTITY_TYPE,
    after: created,
    ctx,
  })
  return created
}

exports.update = (id, payload, ctx = null) => {
  const existing = productTypeRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product type not found")
  }

  const data = validateProductTypePayload(payload, { isUpdate: true, existing })
  if (data.Code !== existing.Code) {
    const duplicate = productTypeRepo.getByCode(data.Code)
    if (duplicate && duplicate.Id !== existing.Id) {
      throw new ConflictError(`Product type code "${data.Code}" already exists`)
    }
  }
  const updated = productTypeRepo.update(id, data)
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
  const existing = productTypeRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product type not found")
  }
  if (existing.IsSystem && !isActive) {
    throw new ValidationError(`System product type "${existing.Code}" cannot be deactivated`)
  }
  const updated = productTypeRepo.setActive(id, Boolean(isActive))
  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.UPDATE,
    entityType: ENTITY_TYPE,
    before: existing,
    after: updated,
    ctx,
  })
  return updated
}
