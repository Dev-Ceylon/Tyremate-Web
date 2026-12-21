const productTypeRepo = require("../repositories/productTypeRepository")
const { validateProductTypePayload } = require("../validation/productValidation")
const { ConflictError, NotFoundError, ValidationError } = require("../errors/appErrors")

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

exports.create = (payload) => {
  const data = validateProductTypePayload(payload, { isUpdate: false })
  const existing = productTypeRepo.getByCode(data.Code)
  if (existing) {
    throw new ConflictError(`Product type code "${data.Code}" already exists`)
  }
  return productTypeRepo.create(data)
}

exports.update = (id, payload) => {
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
  return productTypeRepo.update(id, data)
}

exports.setActive = (id, isActive) => {
  const existing = productTypeRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product type not found")
  }
  if (existing.IsSystem && !isActive) {
    throw new ValidationError(`System product type "${existing.Code}" cannot be deactivated`)
  }
  return productTypeRepo.setActive(id, Boolean(isActive))
}
