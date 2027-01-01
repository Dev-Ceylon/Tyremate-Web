const db = require("../database/connection")
const supplierRepo = require("../repositories/supplierRepository")
const supplierPayablesRepo = require("../repositories/supplierPayablesRepository")
const tyreRepo = require("../repositories/tyreRepository")
const tyreSupplierRepo = require("../repositories/tyreSupplierRepository")
const batteryRepo = require("../repositories/batteryRepository")
const batterySupplierRepo = require("../repositories/batterySupplierRepository")
const productTypeRepo = require("../repositories/productTypeRepository")
const productRepo = require("../repositories/productRepository")
const productSupplierRepo = require("../repositories/productSupplierRepository")
const masterDataAuditLogService = require("./masterDataAuditLogService")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")
const { PRODUCT_TYPE_CODES } = require("../constants/productTypeConstants")
const { SUPPLIER_TYPE_CODES, getSupplierTypeIdByCode } = require("../constants/supplierTypeConstants")
const {
  normalizeText,
  normalizeRequiredText,
  normalizeBooleanFlag,
  validatePhoneNumber,
  validateEmail,
} = require("../validation")

const ENTITY_TYPE = "Supplier"

const normalizeContacts = (contacts) => {
  if (!Array.isArray(contacts)) return []
  return contacts.map((c, i) => ({
    PhoneNumber: validatePhoneNumber(c.PhoneNumber, `Phone number on contact ${i + 1}`),
    IsPrimary: normalizeBooleanFlag(c.IsPrimary, `IsPrimary on contact ${i + 1}`)
  }))
}

const normalizeEmails = (emails) => {
  if (!Array.isArray(emails)) return []
  return emails.map((e, i) => ({
    EmailAddress: validateEmail(e.EmailAddress, `Email address on email ${i + 1}`),
    IsPrimary: normalizeBooleanFlag(e.IsPrimary, `IsPrimary on email ${i + 1}`)
  }))
}

const normalizeAddresses = (addresses) => {
  if (!Array.isArray(addresses)) return []
  return addresses.map((a, i) => ({
    AddressType: normalizeText(a.AddressType),
    AddressLine1: normalizeText(a.AddressLine1),
    AddressLine2: normalizeText(a.AddressLine2),
    City: normalizeText(a.City),
    State: normalizeText(a.State),
    PostalCode: normalizeText(a.PostalCode),
    IsPrimary: normalizeBooleanFlag(a.IsPrimary, `IsPrimary on address ${i + 1}`)
  }))
}

const normalizeCreditProfile = (payload = {}) => {
  const hasAny =
    payload.CreditTermDays !== undefined ||
    payload.CreditLimit !== undefined ||
    payload.OpeningBalance !== undefined ||
    payload.OpeningBalanceDate !== undefined ||
    payload.CreditNotes !== undefined

  if (!hasAny) return null

  let creditTermDays
  if (payload.CreditTermDays !== undefined && payload.CreditTermDays !== null && payload.CreditTermDays !== "") {
    const parsed = Number(payload.CreditTermDays)
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw new Error("CreditTermDays must be a valid non-negative whole number")
    }
    creditTermDays = parsed
  }

  let creditLimit = undefined
  if (payload.CreditLimit !== undefined) {
    if (payload.CreditLimit === null || payload.CreditLimit === "") {
      creditLimit = null
    } else {
      const parsed = Number(payload.CreditLimit)
      if (!Number.isFinite(parsed) || parsed < 0) {
        throw new Error("CreditLimit must be a valid non-negative number")
      }
      creditLimit = Math.round(parsed * 100) / 100
    }
  }

  let openingBalance = undefined
  if (payload.OpeningBalance !== undefined && payload.OpeningBalance !== null && payload.OpeningBalance !== "") {
    const parsed = Number(payload.OpeningBalance)
    if (!Number.isFinite(parsed)) {
      throw new Error("OpeningBalance must be a valid number")
    }
    openingBalance = Math.round(parsed * 100) / 100
  }

  let openingBalanceDate = undefined
  if (payload.OpeningBalanceDate !== undefined) {
    const raw = normalizeText(payload.OpeningBalanceDate)
    if (raw && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      throw new Error("OpeningBalanceDate must be in YYYY-MM-DD format")
    }
    openingBalanceDate = raw
  }

  return {
    CreditTermDays: creditTermDays,
    CreditLimit: creditLimit,
    OpeningBalance: openingBalance,
    OpeningBalanceDate: openingBalanceDate,
    Notes: payload.CreditNotes !== undefined ? normalizeText(payload.CreditNotes) : undefined,
  }
}

const resolveSupplierAndProductType = (payload = {}, existingSupplier = null) => {
  let supplierTypeId = null
  let productTypeId = null

  const hasExplicitProductTypeId =
    payload.ProductTypeId !== undefined &&
    payload.ProductTypeId !== null &&
    payload.ProductTypeId !== ""

  const legacyTypeChanged =
    existingSupplier &&
    ((payload.SupplierTypeCode && payload.SupplierTypeCode !== existingSupplier.SupplierTypeCode) ||
      (payload.SupplierTypeID !== undefined &&
        payload.SupplierTypeID !== null &&
        payload.SupplierTypeID !== "" &&
        Number(payload.SupplierTypeID) !== existingSupplier.SupplierTypeID)) &&
    (!hasExplicitProductTypeId || Number(payload.ProductTypeId) === existingSupplier.ProductTypeId)

  if (hasExplicitProductTypeId && !legacyTypeChanged) {
    const parsedPtId = Number(payload.ProductTypeId)
    if (!Number.isInteger(parsedPtId) || parsedPtId <= 0) {
      throw new Error("Valid ProductTypeId is required")
    }
    const productType = productTypeRepo.getById(parsedPtId)
    if (!productType) {
      throw new Error(`Product type not found with ID: ${parsedPtId}`)
    }
    productTypeId = productType.Id
    const ptCode = String(productType.Code || "").toUpperCase()
    if (ptCode === PRODUCT_TYPE_CODES.TYRE) {
      supplierTypeId = getSupplierTypeIdByCode(SUPPLIER_TYPE_CODES.TYRES)
    } else if (ptCode === PRODUCT_TYPE_CODES.BATTERY) {
      supplierTypeId = getSupplierTypeIdByCode(SUPPLIER_TYPE_CODES.BATTERIES)
    } else {
      supplierTypeId = getSupplierTypeIdByCode(SUPPLIER_TYPE_CODES.GENERAL)
    }
  } else {
    if (payload.SupplierTypeCode) {
      supplierTypeId = getSupplierTypeIdByCode(payload.SupplierTypeCode)
    }

    if (
      !supplierTypeId &&
      payload.SupplierTypeID !== undefined &&
      payload.SupplierTypeID !== null &&
      payload.SupplierTypeID !== ""
    ) {
      const parsed = Number(payload.SupplierTypeID)
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("Valid SupplierTypeID is required")
      }
      supplierTypeId = parsed
    }

    const tyrId = getSupplierTypeIdByCode(SUPPLIER_TYPE_CODES.TYRES)
    const batId = getSupplierTypeIdByCode(SUPPLIER_TYPE_CODES.BATTERIES)
    if (supplierTypeId && supplierTypeId === tyrId) {
      productTypeId = productTypeRepo.getByCode(PRODUCT_TYPE_CODES.TYRE)?.Id ?? null
    } else if (supplierTypeId && supplierTypeId === batId) {
      productTypeId = productTypeRepo.getByCode(PRODUCT_TYPE_CODES.BATTERY)?.Id ?? null
    }
  }

  return { supplierTypeId, productTypeId }
}

const toSupplierPayload = (payload = {}, existingSupplier = null) => {
  const { supplierTypeId, productTypeId } = resolveSupplierAndProductType(payload, existingSupplier)

  return {
    SupplierCode: normalizeText(payload.SupplierCode),
    Name: normalizeRequiredText(payload.Name, "Supplier name"),
    TinNo: normalizeText(payload.TinNo),
    VatNo: normalizeText(payload.VatNo),
    SupplierTypeID: supplierTypeId,
    ProductTypeId: productTypeId,
    CreditProfile: normalizeCreditProfile(payload),
    Contacts: normalizeContacts(payload.Contacts),
    Emails: normalizeEmails(payload.Emails),
    Addresses: normalizeAddresses(payload.Addresses)
  }
}

const normalizeTyreAssociations = (value) => {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((item, index) => {
    const row = index + 1
    const tyreIdRaw = item?.TyreID ?? item?.tyreId
    const priceRaw = item?.Price ?? item?.price
    const tyreId = Number(tyreIdRaw)
    const price =
      priceRaw === "" || priceRaw === null || priceRaw === undefined
        ? Number.NaN
        : Number(priceRaw)

    if (!Number.isInteger(tyreId) || tyreId <= 0) {
      throw new Error(`Valid TyreID is required on line ${row}`)
    }

    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`Valid positive Price is required on line ${row}`)
    }

    return { TyreID: tyreId, Price: price }
  })
}

const normalizeBatteryAssociations = (value) => {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((item, index) => {
    const row = index + 1
    const batteryIdRaw = item?.BatteryID ?? item?.batteryId ?? item?.BatteryId
    const priceRaw = item?.Price ?? item?.price
    const batteryId = Number(batteryIdRaw)
    const price =
      priceRaw === "" || priceRaw === null || priceRaw === undefined
        ? Number.NaN
        : Number(priceRaw)

    if (!Number.isInteger(batteryId) || batteryId <= 0) {
      throw new Error(`Valid BatteryID is required on line ${row}`)
    }

    if (!Number.isFinite(price) || price <= 0) {
      throw new Error(`Valid positive Price is required on line ${row}`)
    }

    return { BatteryID: batteryId, Price: price }
  })
}

const normalizeSupplierId = (supplierId) => {
  const parsedId = Number(supplierId)

  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    throw new Error("Valid supplier id is required")
  }

  return parsedId
}

const normalizeProductAssociations = (value, productTypeId) => {
  if (!Array.isArray(value)) {
    return []
  }

  const normalized = value.map((item, index) => {
    const row = index + 1
    const productId = Number(item?.ProductId ?? item?.productId)
    const costRaw = item?.LastCostPrice ?? item?.lastCostPrice ?? item?.Price ?? 0
    const lastCostPrice = costRaw === "" || costRaw === null || costRaw === undefined ? 0 : Number(costRaw)

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new Error(`Valid ProductId is required on product line ${row}`)
    }
    if (!Number.isFinite(lastCostPrice) || lastCostPrice < 0) {
      throw new Error(`Valid non-negative LastCostPrice is required on product line ${row}`)
    }

    return {
      ProductId: productId,
      LastCostPrice: Math.round(lastCostPrice * 100) / 100,
      SupplierSku: normalizeText(item?.SupplierSku ?? item?.supplierSku),
      IsPreferred: Boolean(item?.IsPreferred ?? item?.isPreferred),
    }
  })

  if (normalized.length > 0) {
    const uniqueIds = [...new Set(normalized.map((item) => item.ProductId))]
    const foundProducts = []
    for (let i = 0; i < uniqueIds.length; i += 200) {
      foundProducts.push(...productRepo.getByIds(uniqueIds.slice(i, i + 200)))
    }
    const productMap = new Map(foundProducts.map((p) => [Number(p.Id), p]))
    for (const item of normalized) {
      const product = productMap.get(item.ProductId)
      if (!product) {
        throw new Error(`Product not found with ID: ${item.ProductId}`)
      }
      if (productTypeId && Number(product.ProductTypeId) !== Number(productTypeId)) {
        throw new Error(`Product "${product.Name}" does not match supplier product type`)
      }
    }
  }

  return normalized
}

const toSupplierWithAssociationsPayload = (payload = {}, existingSupplier = null) => {
  const supplier = toSupplierPayload(payload, existingSupplier)
  const tyres = normalizeTyreAssociations(payload.Tyres)
  const batteries = normalizeBatteryAssociations(payload.Batteries)
  const hasProducts = payload.Products !== undefined
  const products = hasProducts ? normalizeProductAssociations(payload.Products, supplier.ProductTypeId) : undefined

  tyres.forEach((t) => {
    const tyre = tyreRepo.getTyreById(t.TyreID)
    if (!tyre) {
      throw new Error(`Tyre not found with ID: ${t.TyreID}`)
    }
  })

  batteries.forEach((b) => {
    const battery = batteryRepo.getBatteryById(b.BatteryID)
    if (!battery) {
      throw new Error(`Battery not found with ID: ${b.BatteryID}`)
    }
  })

  return { ...supplier, Tyres: tyres, Batteries: batteries, Products: products }
}

const toSupplierWithTyresPayload = toSupplierWithAssociationsPayload

exports.getSuppliers = () => {
  return supplierRepo.getAllSuppliers()
}

exports.getSupplierById = (supplierId) => {
  const normalizedId = normalizeSupplierId(supplierId)
  const supplier = supplierRepo.getSupplierById(normalizedId)

  if (!supplier) {
    throw new Error("Supplier not found")
  }

  return withSupplierDetails(supplier)
}

const getSupplierSnapshot = (supplierId) => {
  const supplier = supplierRepo.getSupplierById(supplierId)

  if (!supplier) {
    return null
  }

  return withSupplierDetails(supplier)
}

exports.createSupplier = (payload, ctx) => {
  const data = toSupplierWithTyresPayload(payload)
  data.SupplierCode = supplierRepo.getNextSupplierCode()

  const createTransaction = db.transaction(() => {
    const supplier = supplierRepo.createSupplier({
      SupplierCode: data.SupplierCode,
      Name: data.Name,
      TinNo: data.TinNo,
      VatNo: data.VatNo,
      SupplierTypeID: data.SupplierTypeID,
      ProductTypeId: data.ProductTypeId,
    })

    data.Contacts.forEach(c => supplierRepo.createSupplierContact({ ...c, SupplierID: supplier.SupplierID }))
    data.Emails.forEach(e => supplierRepo.createSupplierEmail({ ...e, SupplierID: supplier.SupplierID }))
    data.Addresses.forEach(a => supplierRepo.createSupplierAddress({ ...a, SupplierID: supplier.SupplierID }))

    if (data.CreditProfile) {
      supplierPayablesRepo.upsertSupplierCreditProfile(supplier.SupplierID, data.CreditProfile)
    }

    tyreSupplierRepo.syncSupplierTyres(supplier.SupplierID, data.Tyres)
    batterySupplierRepo.syncSupplierBatteries(supplier.SupplierID, data.Batteries)
    if (data.Products !== undefined) {
      productSupplierRepo.replaceForSupplier(supplier.SupplierID, data.Products)
    }

    return supplierRepo.getSupplierById(supplier.SupplierID)
  })

  const createdSupplier = withSupplierDetails(createTransaction(), {
    Contacts: data.Contacts,
    Emails: data.Emails,
    Addresses: data.Addresses,
  })

  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.CREATE,
    entityType: ENTITY_TYPE,
    entityName: masterDataAuditLogService.describeEntity(ENTITY_TYPE, createdSupplier),
    after: createdSupplier,
    ctx,
  })

  return createdSupplier
}

exports.updateSupplier = (supplierId, payload, ctx) => {
  const normalizedId = normalizeSupplierId(supplierId)
  const before = getSupplierSnapshot(normalizedId)
  const data = toSupplierWithTyresPayload(payload, before)
  const existingSupplier = supplierRepo.getSupplierByCode(data.SupplierCode)

  if (
    existingSupplier &&
    existingSupplier.SupplierID !== normalizedId
  ) {
    throw new Error("Supplier code already exists")
  }

  const updateTransaction = db.transaction(() => {
    const updatedSupplier = supplierRepo.updateSupplier(normalizedId, data)

    if (!updatedSupplier) {
      throw new Error("Supplier not found")
    }

    supplierRepo.deleteSupplierContactsBySupplierId(normalizedId)
    supplierRepo.deleteSupplierEmailsBySupplierId(normalizedId)
    supplierRepo.deleteSupplierAddressesBySupplierId(normalizedId)

    data.Contacts.forEach(c => supplierRepo.createSupplierContact({ ...c, SupplierID: normalizedId }))
    data.Emails.forEach(e => supplierRepo.createSupplierEmail({ ...e, SupplierID: normalizedId }))
    data.Addresses.forEach(a => supplierRepo.createSupplierAddress({ ...a, SupplierID: normalizedId }))

    if (data.CreditProfile) {
      const currentProfile = supplierPayablesRepo.getSupplierCreditProfile(normalizedId)
      supplierPayablesRepo.upsertSupplierCreditProfile(normalizedId, {
        CreditTermDays:
          data.CreditProfile.CreditTermDays !== undefined
            ? data.CreditProfile.CreditTermDays
            : currentProfile.CreditTermDays,
        CreditLimit:
          data.CreditProfile.CreditLimit !== undefined
            ? data.CreditProfile.CreditLimit
            : currentProfile.CreditLimit,
        OpeningBalance:
          data.CreditProfile.OpeningBalance !== undefined
            ? data.CreditProfile.OpeningBalance
            : currentProfile.OpeningBalance,
        OpeningBalanceDate:
          data.CreditProfile.OpeningBalanceDate !== undefined
            ? data.CreditProfile.OpeningBalanceDate
            : currentProfile.OpeningBalanceDate,
        Notes:
          data.CreditProfile.Notes !== undefined
            ? data.CreditProfile.Notes
            : currentProfile.Notes,
      })
    }

    tyreSupplierRepo.syncSupplierTyres(normalizedId, data.Tyres)
    batterySupplierRepo.syncSupplierBatteries(normalizedId, data.Batteries)
    if (data.Products !== undefined) {
      productSupplierRepo.replaceForSupplier(normalizedId, data.Products)
    }

    return supplierRepo.getSupplierById(normalizedId)
  })

  const updatedSupplier = withSupplierDetails(updateTransaction(), {
    Contacts: data.Contacts,
    Emails: data.Emails,
    Addresses: data.Addresses,
  })

  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.UPDATE,
    entityType: ENTITY_TYPE,
    entityName: masterDataAuditLogService.describeEntity(ENTITY_TYPE, updatedSupplier),
    before,
    after: updatedSupplier,
    ctx,
  })

  return updatedSupplier
}

exports.deleteSupplier = (supplierId, ctx) => {
  const normalizedId = normalizeSupplierId(supplierId)
  const before = getSupplierSnapshot(normalizedId)
  const result = supplierRepo.deleteSupplier(normalizedId)

  if (result.changes === 0) {
    throw new Error("Supplier not found")
  }

  masterDataAuditLogService.recordAction({
    action: AUDIT_ACTIONS.DELETE,
    entityType: ENTITY_TYPE,
    entityName: masterDataAuditLogService.describeEntity(ENTITY_TYPE, before),
    before,
    ctx,
  })

  return { success: true }
}

exports.getSupplierTypes = () => {
  return supplierRepo.getAllSupplierTypes()
}

exports.getSuppliersByProductType = (productTypeId) => {
  const parsed = Number(productTypeId)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error("Valid ProductTypeId is required")
  }
  return supplierRepo.getSuppliersByProductTypeId(parsed)
}

const withSupplierDetails = (supplier, extras = {}) => ({
  ...supplier,
  Contacts: extras.Contacts ?? supplierRepo.getSupplierContactsBySupplierId(supplier.SupplierID),
  Emails: extras.Emails ?? supplierRepo.getSupplierEmailsBySupplierId(supplier.SupplierID),
  Addresses: extras.Addresses ?? supplierRepo.getSupplierAddressesBySupplierId(supplier.SupplierID),
  Tyres: tyreSupplierRepo.getTyresBySupplierId(supplier.SupplierID),
  Batteries: batterySupplierRepo.getBatteriesBySupplierId(supplier.SupplierID),
  Products: extras.Products ?? productSupplierRepo.listAllBySupplierId(supplier.SupplierID),
})
