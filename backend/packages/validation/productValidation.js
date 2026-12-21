const { ValidationError } = require("../errors/appErrors")

const CODE_REGEX = /^[A-Z0-9_]{2,32}$/
const FIELD_KEY_REGEX = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/
const VALID_FIELD_TYPES = new Set(["text", "number", "select", "date", "boolean"])

function normalizeBooleanFlag(value, defaultValue = 0) {
  if (value === undefined || value === null) return defaultValue ? 1 : 0
  return value === true || value === 1 || value === "1" ? 1 : 0
}

function parseAttributeSchema(rawSchema) {
  if (rawSchema === undefined || rawSchema === null || rawSchema === "") {
    return []
  }
  let parsed = rawSchema
  if (typeof rawSchema === "string") {
    try {
      parsed = JSON.parse(rawSchema)
    } catch {
      throw new ValidationError("AttributeSchema must be valid JSON")
    }
  }
  if (!Array.isArray(parsed)) {
    throw new ValidationError("AttributeSchema must be an array of field definitions")
  }
  return parsed
}

function validateAttributeSchema(rawSchema) {
  const schema = parseAttributeSchema(rawSchema)
  const seenKeys = new Set()
  const normalized = []

  for (const field of schema) {
    if (!field || typeof field !== "object") {
      throw new ValidationError("Each attribute field definition must be an object")
    }
    const key = String(field.key || "").trim()
    const label = String(field.label || "").trim()
    const type = String(field.type || "text").trim()

    if (!FIELD_KEY_REGEX.test(key)) {
      throw new ValidationError(
        `Invalid attribute key "${key}". Must start with a letter and contain only letters, digits, or underscores (max 40 chars).`,
      )
    }
    if (seenKeys.has(key)) {
      throw new ValidationError(`Duplicate attribute key "${key}" in schema`)
    }
    seenKeys.add(key)

    if (!label || label.length > 80) {
      throw new ValidationError(`Attribute "${key}" must have a label between 1 and 80 characters`)
    }
    if (!VALID_FIELD_TYPES.has(type)) {
      throw new ValidationError(`Unsupported attribute type "${type}" for "${key}"`)
    }

    let options = []
    if (type === "select") {
      const rawOptions = Array.isArray(field.options)
        ? field.options
        : typeof field.options === "string"
          ? field.options.split(",")
          : []
      options = rawOptions.map((opt) => String(opt).trim()).filter(Boolean)
      if (options.length === 0) {
        throw new ValidationError(`Select attribute "${key}" must define at least one option`)
      }
    }

    normalized.push({
      key,
      label,
      type,
      required: Boolean(field.required),
      searchable: Boolean(field.searchable),
      ...(type === "select" ? { options } : {}),
    })
  }

  return normalized
}

function validateProductTypePayload(payload = {}, { isUpdate = false, existing = null } = {}) {
  if (!payload || typeof payload !== "object") {
    throw new ValidationError("Product type payload is required")
  }

  const rawCode = payload.code !== undefined ? payload.code : payload.Code
  const normalizedCode = rawCode !== undefined ? String(rawCode).trim().toUpperCase() : existing?.Code || ""

  if (!isUpdate || rawCode !== undefined) {
    if (!CODE_REGEX.test(normalizedCode)) {
      throw new ValidationError(
        "Product type code must be 2–32 characters using uppercase letters, digits, or underscores (e.g. ALLOY_WHEEL)",
      )
    }
  }

  if (isUpdate && existing && Number(existing.IsSystem) === 1 && normalizedCode !== existing.Code) {
    throw new ValidationError(`System product type "${existing.Code}" code cannot be changed`)
  }

  const rawName = payload.name !== undefined ? payload.name : payload.Name
  const name = rawName !== undefined ? String(rawName).trim() : existing?.Name || ""
  if (!name || name.length > 100) {
    throw new ValidationError("Product type name is required (max 100 characters)")
  }

  const rawDesc = payload.description !== undefined ? payload.description : payload.Description
  const description =
    rawDesc !== undefined
      ? (String(rawDesc || "").trim() || null)
      : existing?.Description ?? null

  const rawUnit = payload.defaultUnit !== undefined ? payload.defaultUnit : payload.DefaultUnit
  const defaultUnit =
    rawUnit !== undefined
      ? String(rawUnit || "").trim() || "Unit"
      : existing?.DefaultUnit || "Unit"

  const rawSchema =
    payload.attributeSchema !== undefined
      ? payload.attributeSchema
      : payload.AttributeSchema !== undefined
        ? payload.AttributeSchema
        : payload.AttributeSchemaJson !== undefined
          ? payload.AttributeSchemaJson
          : existing?.AttributeSchema ?? existing?.AttributeSchemaJson ?? []

  const attributeSchema = validateAttributeSchema(rawSchema)

  return {
    Code: normalizedCode,
    Name: name,
    Description: description,
    TrackStock: normalizeBooleanFlag(payload.trackStock ?? payload.TrackStock, existing?.TrackStock ?? 1),
    TrackBatch: normalizeBooleanFlag(payload.trackBatch ?? payload.TrackBatch, existing?.TrackBatch ?? 0),
    TrackExpiry: normalizeBooleanFlag(payload.trackExpiry ?? payload.TrackExpiry, existing?.TrackExpiry ?? 0),
    TrackWarranty: normalizeBooleanFlag(payload.trackWarranty ?? payload.TrackWarranty, existing?.TrackWarranty ?? 0),
    TrackRecharge: normalizeBooleanFlag(payload.trackRecharge ?? payload.TrackRecharge, existing?.TrackRecharge ?? 0),
    SupportsDag: normalizeBooleanFlag(payload.supportsDag ?? payload.SupportsDag, existing?.SupportsDag ?? 0),
    AllowDiscount: normalizeBooleanFlag(payload.allowDiscount ?? payload.AllowDiscount, existing?.AllowDiscount ?? 1),
    DefaultUnit: defaultUnit,
    AttributeSchema: attributeSchema,
    AttributeSchemaJson: JSON.stringify(attributeSchema),
    IsActive: normalizeBooleanFlag(payload.isActive ?? payload.IsActive, existing?.IsActive ?? 1),
  }
}

function parseNonNegativeNumber(value, fieldLabel, defaultValue = 0) {
  if (value === undefined || value === null || value === "") return defaultValue
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) {
    throw new ValidationError(`${fieldLabel} must be a non-negative number`)
  }
  return num
}

function validateAndNormalizeAttributes(rawAttributes, schema = []) {
  let attrs = rawAttributes
  if (attrs === undefined || attrs === null || attrs === "") {
    attrs = {}
  } else if (typeof attrs === "string") {
    try {
      attrs = JSON.parse(attrs)
    } catch {
      throw new ValidationError("Attributes must be valid JSON")
    }
  }

  if (typeof attrs !== "object" || Array.isArray(attrs)) {
    throw new ValidationError("Attributes must be an object")
  }

  const normalized = {}
  for (const field of schema) {
    const rawVal = attrs[field.key]
    const isEmpty = rawVal === undefined || rawVal === null || String(rawVal).trim() === ""

    if (field.required && isEmpty && field.type !== "boolean") {
      throw new ValidationError(`Attribute "${field.label}" (${field.key}) is required`)
    }

    if (isEmpty) {
      normalized[field.key] = field.type === "boolean" ? false : ""
      continue
    }

    if (field.type === "number") {
      const num = Number(rawVal)
      if (!Number.isFinite(num)) {
        throw new ValidationError(`Attribute "${field.label}" must be a valid number`)
      }
      normalized[field.key] = num
    } else if (field.type === "boolean") {
      normalized[field.key] = rawVal === true || rawVal === 1 || rawVal === "1" || rawVal === "true"
    } else if (field.type === "select") {
      const strVal = String(rawVal).trim()
      if (Array.isArray(field.options) && field.options.length > 0 && !field.options.includes(strVal)) {
        throw new ValidationError(`Attribute "${field.label}" must be one of: ${field.options.join(", ")}`)
      }
      normalized[field.key] = strVal
    } else {
      normalized[field.key] = String(rawVal).trim()
    }
  }

  // Preserve any extra keys cleanly if present
  for (const [k, v] of Object.entries(attrs)) {
    if (!(k in normalized) && v !== undefined) {
      normalized[k] = v
    }
  }

  return normalized
}

function buildProductSearchText(product, attributeSchema = []) {
  const searchableAttrs = (attributeSchema || [])
    .filter((f) => f.searchable)
    .map((f) => product.Attributes?.[f.key])

  const parts = [
    product.Code,
    product.Name,
    product.Brand,
    product.Model,
    product.ProductTypeCode,
    product.ProductTypeName,
    ...searchableAttrs,
  ]

  return parts
    .filter((v) => v !== null && v !== undefined && String(v).trim() !== "")
    .map((v) => String(v).trim().toLowerCase())
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
}

function validateProductPayload(payload = {}, productType, { isUpdate = false, existing = null } = {}) {
  if (!payload || typeof payload !== "object") {
    throw new ValidationError("Product payload is required")
  }
  if (!productType) {
    throw new ValidationError("Valid ProductTypeId is required")
  }

  const rawCode = payload.code !== undefined ? payload.code : payload.Code
  const code = rawCode !== undefined ? String(rawCode).trim().toUpperCase() : existing?.Code || ""
  if (!code || code.length > 64) {
    throw new ValidationError("Product code is required (max 64 characters)")
  }

  const rawName = payload.name !== undefined ? payload.name : payload.Name
  const name = rawName !== undefined ? String(rawName).trim() : existing?.Name || ""
  if (!name || name.length > 200) {
    throw new ValidationError("Product name is required (max 200 characters)")
  }

  const brand =
    (payload.brand !== undefined ? payload.brand : payload.Brand) !== undefined
      ? String((payload.brand !== undefined ? payload.brand : payload.Brand) || "").trim() || null
      : existing?.Brand ?? null

  const model =
    (payload.model !== undefined ? payload.model : payload.Model) !== undefined
      ? String((payload.model !== undefined ? payload.model : payload.Model) || "").trim() || null
      : existing?.Model ?? null

  const rawUnit = payload.unit !== undefined ? payload.unit : payload.Unit
  const unit =
    rawUnit !== undefined
      ? String(rawUnit || "").trim() || productType.DefaultUnit || "Unit"
      : existing?.Unit || productType.DefaultUnit || "Unit"

  const unitPrice = parseNonNegativeNumber(
    payload.unitPrice ?? payload.UnitPrice ?? existing?.UnitPrice,
    "UnitPrice",
    0,
  )
  const costPrice = parseNonNegativeNumber(
    payload.costPrice ?? payload.CostPrice ?? existing?.CostPrice,
    "CostPrice",
    0,
  )
  const mrpWithoutVat = parseNonNegativeNumber(
    payload.mrpWithoutVat ?? payload.MrpWithoutVat ?? existing?.MrpWithoutVat,
    "MrpWithoutVat",
    0,
  )
  const mrpWithVat = parseNonNegativeNumber(
    payload.mrpWithVat ?? payload.MrpWithVat ?? existing?.MrpWithVat,
    "MrpWithVat",
    0,
  )
  const maxDiscountPercent = parseNonNegativeNumber(
    payload.maxDiscountPercent ?? payload.MaxDiscountPercent ?? existing?.MaxDiscountPercent,
    "MaxDiscountPercent",
    0,
  )
  if (maxDiscountPercent > 100) {
    throw new ValidationError("MaxDiscountPercent cannot exceed 100")
  }

  const reorderLevel = Math.floor(
    parseNonNegativeNumber(
      payload.reorderLevel ?? payload.ReorderLevel ?? existing?.ReorderLevel,
      "ReorderLevel",
      0,
    ),
  )
  const warrantyMonths = Math.floor(
    parseNonNegativeNumber(
      payload.warrantyMonths ?? payload.WarrantyMonths ?? existing?.WarrantyMonths,
      "WarrantyMonths",
      0,
    ),
  )

  const schema = Array.isArray(productType.AttributeSchema)
    ? productType.AttributeSchema
    : parseAttributeSchema(productType.AttributeSchemaJson)

  const rawAttrs =
    payload.attributes !== undefined
      ? payload.attributes
      : payload.Attributes !== undefined
        ? payload.Attributes
        : payload.AttributesJson !== undefined
          ? payload.AttributesJson
          : existing?.Attributes ?? existing?.AttributesJson ?? {}

  const attributes = validateAndNormalizeAttributes(rawAttrs, schema)
  const isActive = normalizeBooleanFlag(payload.isActive ?? payload.IsActive, existing?.IsActive ?? 1)

  const normalized = {
    ProductTypeId: productType.Id,
    Code: code,
    Name: name,
    Brand: brand,
    Model: model,
    Unit: unit,
    UnitPrice: unitPrice,
    CostPrice: costPrice,
    MrpWithoutVat: mrpWithoutVat,
    MrpWithVat: mrpWithVat,
    MaxDiscountPercent: maxDiscountPercent,
    ReorderLevel: reorderLevel,
    WarrantyMonths: warrantyMonths,
    Attributes: attributes,
    AttributesJson: JSON.stringify(attributes),
    IsActive: isActive,
  }

  normalized.SearchText = buildProductSearchText(
    {
      ...normalized,
      ProductTypeCode: productType.Code,
      ProductTypeName: productType.Name,
    },
    schema,
  )

  return normalized
}

module.exports = {
  parseAttributeSchema,
  validateAttributeSchema,
  validateProductTypePayload,
  validateAndNormalizeAttributes,
  buildProductSearchText,
  validateProductPayload,
}
