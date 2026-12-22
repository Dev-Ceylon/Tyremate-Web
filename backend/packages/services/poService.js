const db = require("../database/connection")
const poRepo = require("../repositories/poRepository")
const poTyresRepo = require("../repositories/poTyresRepository")
const poBatteriesRepo = require("../repositories/poBatteriesRepository")
const soTyresRepo = require("../repositories/soTyresRepository")
const storageManagerRepo = require("../repositories/storageManagerRepository")
const storageManagerBatchRepo = require("../repositories/storageManagerBatchRepository")
const soAllocationRepo = require("../repositories/soTyreStorageAllocationRepository")
const poTyresSuppliersRepo = require("../repositories/poTyresSuppliersRepository")
const poBatterySuppliersRepo = require("../repositories/poBatterySuppliersRepository")
const poTyreBatchesRepo = require("../repositories/poTyreBatchesRepository")
const poBatteryBatchesRepo = require("../repositories/poBatteryBatchesRepository")
const poTyreAllocationsRepo = require("../repositories/poTyreAllocationsRepository")
const poBatteryAllocationsRepo = require("../repositories/poBatteryAllocationsRepository")
const poItemsRepo = require("../repositories/poItemsRepository")
const poItemSuppliersRepo = require("../repositories/poItemSuppliersRepository")
const poItemAllocationsRepo = require("../repositories/poItemAllocationsRepository")
const poItemBatchesRepo = require("../repositories/poItemBatchesRepository")
const supplierRepo = require("../repositories/supplierRepository")
const productRepo = require("../repositories/productRepository")
const storageLocationRepo = require("../repositories/storageLocationRepository")
const soItemsRepo = require("../repositories/soItemsRepository")
const soItemAllocationRepo = require("../repositories/soItemAllocationRepository")
const productStorageRepo = require("../repositories/productStorageRepository")
const productStorageService = require("./productStorageService")
const poTyreAllocationsService = require("./poTyreAllocationsService")
const storageManagerService = require("./storageManagerService")
const batteryStorageManagerService = require("./batteryStorageManagerService")
const batteryStorageManagerRepo = require("../repositories/batteryStorageManagerRepository")
const soReminderService = require("./soReminderService")
const reminderService = require("./reminderService")
const poAuditLogService = require("./poAuditLogService")
const inquiryPoService = require("./inquiryPoService")
const { STATUS_CODES, getStatusId, getStatusIdByCode } = require("../constants/statusConstants")
const { getPoNextStatus, isPoStatusTransitionAllowed, isPoStatusDeletable } = require("../constants/poStatusConstants")
const { PO_CATEGORIES } = require("../constants/poCategoryConstants")
const { getReminderTypeId } = require("../constants/reminderTypeConstants")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")

const normalizeId = (value, fieldName) => {
  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} must be a valid positive integer`)
  }

  return parsed
}

const normalizeInteger = (value, fieldName) => {
  if (value === undefined || value === null || value === "") {
    return 0
  }

  const parsed = Number(value)

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${fieldName} must be a valid non-negative integer`)
  }

  return parsed
}

const normalizeNumber = (value, fieldName) => {
  if (value === undefined || value === null || value === "") {
    return 0
  }

  const parsed = Number(value)

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${fieldName} must be a valid non-negative number`)
  }

  return parsed
}

const normalizeBooleanFlag = (value, fieldName, defaultValue = 0) => {
  if (value === undefined || value === null || value === "") {
    return defaultValue
  }

  if (value === true || value === "true") {
    return 1
  }

  if (value === false || value === "false") {
    return 0
  }

  const parsed = Number(value)

  if (!Number.isInteger(parsed) || (parsed !== 0 && parsed !== 1)) {
    throw new Error(`${fieldName} must be 0 or 1`)
  }

  return parsed
}

const normalizeDate = (value) => {
  if (value === undefined || value === null || value === "") {
    return new Date().toISOString().slice(0, 10)
  }

  const normalized = String(value).trim()

  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    throw new Error("Date must be in YYYY-MM-DD format")
  }

  return normalized
}

const normalizeCategory = (value) => {
  if (!value) return "tyre"
  const normalized = String(value).trim().toLowerCase()
  return normalized === "battery" ? "battery" : "tyre"
}

const toPOPayload = (payload = {}) => {
  return {
    SoID: normalizeId(payload.SoID, "SoID"),
    Category: normalizeCategory(payload.Category),
    IsAdminApproved: normalizeBooleanFlag(payload.IsAdminApproved, "IsAdminApproved"),
    IsSupplierApproved: normalizeBooleanFlag(payload.IsSupplierApproved, "IsSupplierApproved"),
    Date: normalizeDate(payload.Date),
  }
}

const toStandalonePOPayload = (payload = {}) => {
  return {
    Category: normalizeCategory(payload.Category),
    IsAdminApproved: normalizeBooleanFlag(payload.IsAdminApproved, "IsAdminApproved"),
    IsSupplierApproved: normalizeBooleanFlag(payload.IsSupplierApproved, "IsSupplierApproved"),
    Date: normalizeDate(payload.Date),
  }
}

const resolveLineStatusId = (line, fallbackStatusId = null) => {
  if (line.StatusID !== undefined && line.StatusID !== null && line.StatusID !== "") {
    return Number(line.StatusID)
  }

  if (line.StatusCode) {
    const statusId = getStatusIdByCode(String(line.StatusCode).trim())
    if (statusId) {
      return statusId
    }
  }

  return fallbackStatusId
}

const syncPoTyreStatusesWithParentStatus = (poId, statusCode) => {
  const statusId = getStatusIdByCode(statusCode)
  if (!statusId) {
    return
  }

  const tyres = poTyresRepo.getPoTyresByPoId(poId)
  tyres.forEach((tyre) => {
    const tyreId = tyre.ID || tyre.Id
    if (!tyreId) {
      return
    }

    poTyresRepo.updateStatus(tyreId, statusId)
  })
}

const syncPoBatteryStatusesWithParentStatus = (poId, statusCode) => {
  const statusId = getStatusIdByCode(statusCode)
  if (!statusId) {
    return
  }

  const batteries = poBatteriesRepo.getPoBatteriesByPoId(poId)
  batteries.forEach((battery) => {
    const batteryId = battery.ID || battery.Id
    if (!batteryId) {
      return
    }

    poBatteriesRepo.updateStatus(batteryId, statusId)
  })
}

exports.getPOs = (category) => {
  return poRepo.getAllPOs(category)
}

exports.getPOsPaged = (filters = {}) => {
  const result = poRepo.getPaged(filters)
  const unifiedIds = result.items
    .filter((po) => po.Category === "unified")
    .map((po) => po.ID)
  if (unifiedIds.length === 0) {
    return result
  }

  const itemsByPo = new Map()
  for (const item of poItemsRepo.getByPOIds(unifiedIds)) {
    const list = itemsByPo.get(item.POId) || []
    list.push(item)
    itemsByPo.set(item.POId, list)
  }

  return {
    ...result,
    items: result.items.map((po) =>
      po.Category === "unified"
        ? { ...po, Items: itemsByPo.get(po.ID) || [] }
        : po,
    ),
  }
}

exports.getPendingPOCount = (category) => {
  return poRepo.getPendingPOCount(category)
}

exports.getPOById = (id) => {
  const normalizedId = normalizeId(id, "ID")
  const po = poRepo.getPOById(normalizedId)

  if (!po) {
    throw new Error("PO not found")
  }

  const category = po.Category || "tyre"

  if (category === "unified") {
    const items = poItemsRepo.getByPOId(normalizedId)
    const itemIds = items.map((item) => item.Id)
    const allSuppliers = poItemSuppliersRepo.getByPOItemIds(itemIds)
    const allBatches = poItemBatchesRepo.getByPOItemIds(itemIds)
    const allocations = poItemAllocationsRepo.getByPOId(normalizedId)

    const suppliersByItem = new Map()
    for (const s of allSuppliers) {
      const list = suppliersByItem.get(s.POItemId) || []
      list.push(s)
      suppliersByItem.set(s.POItemId, list)
    }

    const batchesByItem = new Map()
    for (const b of allBatches) {
      const list = batchesByItem.get(b.POItemId) || []
      list.push(b)
      batchesByItem.set(b.POItemId, list)
    }

    const itemsWithDetails = items.map((item) => {
      const suppliers = suppliersByItem.get(item.Id) || []
      const batches = batchesByItem.get(item.Id) || []
      return {
        ...item,
        Suppliers: suppliers,
        Batches: batches,
        IsBatchManaged: batches.length > 0,
      }
    })

    const allSuppliersHaveFeedback = itemsWithDetails.every((item) =>
      item.Suppliers.every((s) => s.IsApproved !== null && s.IsApproved !== undefined),
    )

    const isStoragesAllocated =
      items.length > 0 &&
      items.every((item) => allocations.some((a) => Number(a.POItemId) === Number(item.Id)))

    const linkedInquiries = inquiryPoService.getLinkedInquiriesByPoId(normalizedId)

    return {
      ...po,
      Category: "unified",
      Items: itemsWithDetails,
      Lines: itemsWithDetails,
      Allocations: allocations,
      SupplierFeedback: allSuppliersHaveFeedback,
      isStoragesAllocated,
      LinkedInquiries: linkedInquiries,
    }
  }

  if (category === "battery") {
    const batteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
    const allocations = poBatteryAllocationsRepo.getAllocationsByPoId(normalizedId)

    const batteriesWithSuppliers = batteries.map((battery) => {
      const batteryLineId = battery.ID || battery.Id
      const suppliers = poBatterySuppliersRepo.getPoBatterySuppliersByPoBatteriesId(batteryLineId)
      const batches = poBatteryBatchesRepo.getBatchesByPoBatteriesId(batteryLineId)

      return {
        ...battery,
        Suppliers: suppliers,
        Batches: batches,
        IsBatchManaged: batches.length > 0,
      }
    })

    let allSuppliersHaveFeedback = true
    for (const battery of batteriesWithSuppliers) {
      for (const supplier of battery.Suppliers) {
        if (supplier.IsApproved === null) {
          allSuppliersHaveFeedback = false
          break
        }
      }
    }

    const isStoragesAllocated =
      batteries.length > 0 &&
      batteries.every((battery) => {
        const lineId = battery.ID || battery.Id
        return allocations.some((a) => a.PoBatteriesID === lineId)
      })

    const linkedInquiries = inquiryPoService.getLinkedInquiriesByPoId(normalizedId)

    return {
      ...po,
      Category: "battery",
      Batteries: batteriesWithSuppliers,
      Lines: batteriesWithSuppliers,
      SupplierFeedback: allSuppliersHaveFeedback,
      isStoragesAllocated,
      LinkedInquiries: linkedInquiries,
    }
  }

  // Aggregate lines with tyre details
  const tyres = poTyresRepo.getPoTyresByPoId(normalizedId)

  // Aggregate allocations to check storage status
  const allocations = poTyreAllocationsRepo.getAllocationsByPoId(normalizedId)

  // Aggregate supplier allocations for each line
  const tyresWithSuppliers = tyres.map((tyre) => {
    const tyreId = tyre.ID || tyre.Id
    const suppliers = poTyresSuppliersRepo.getPoTyresSuppliersByPoTyresId(tyreId)
    const batches = poTyreBatchesRepo.getBatchesByPoTyresId(tyreId)

    return {
      ...tyre,
      Suppliers: suppliers,
      Batches: batches,
      IsBatchManaged: batches.length > 0,
    }
  })

  // Determine SupplierFeedback status
  let allSuppliersHaveFeedback = true
  for (const tyre of tyresWithSuppliers) {
    for (const supplier of tyre.Suppliers) {
      if (supplier.IsApproved === null) {
        allSuppliersHaveFeedback = false
        break
      }
    }
  }

  // Determine isStoragesAllocated status
  const isStoragesAllocated =
    tyres.length > 0 &&
    tyres.every((tyre) => {
      const tyreLineId = tyre.ID || tyre.Id
      return allocations.some((a) => a.PoTyresID === tyreLineId)
    })

  const linkedInquiries = inquiryPoService.getLinkedInquiriesByPoId(normalizedId)

  return {
    ...po,
    Category: "tyre",
    Tyres: tyresWithSuppliers,
    Lines: tyresWithSuppliers,
    SupplierFeedback: allSuppliersHaveFeedback,
    isStoragesAllocated,
    LinkedInquiries: linkedInquiries,
  }
}

// A PO may reference one inquiry (InquiryID) or several (InquiryIDs).
const collectInquiryIds = (payload = {}) => {
  const raw = []

  if (Array.isArray(payload.InquiryIDs)) {
    raw.push(...payload.InquiryIDs)
  } else if (payload.InquiryIDs !== undefined && payload.InquiryIDs !== null) {
    raw.push(payload.InquiryIDs)
  }

  if (payload.InquiryID !== undefined && payload.InquiryID !== null && payload.InquiryID !== "") {
    raw.push(payload.InquiryID)
  }

  return raw.filter((value) => value !== null && value !== undefined && value !== "")
}

exports.createPO = (payload, ctx) => {
  const po = toPOPayload(payload)
  const existing = poRepo.getPOBySoId(po.SoID)

  if (existing) {
    throw new Error("PO already exists for this SO")
  }

  const linesInput = Array.isArray(payload.Lines) ? payload.Lines : []
  const hasSuppliers = linesInput.some(line => {
    const supplierInput = line.Suppliers || line.Supplliers || []
    return Array.isArray(supplierInput) && supplierInput.length > 0
  })

  const statusId = hasSuppliers ? getStatusId('PENDING') : getStatusId('DRAFT')

  const created = poRepo.createPO({ ...po, StatusID: statusId })

  if (po.Category === "battery") {
    const processedLines = validateAndProcessPoBatteryLines(created.ID, linesInput, statusId)
    persistPoBatteryLinesWithSuppliers(processedLines)
  } else {
    const processedLines = validateAndProcessPoLines(created.ID, linesInput, statusId)
    persistPoLinesWithSuppliers(processedLines)
  }

  // A PO raised from an inquiry keeps a link so the inquiry can show it.
  const inquiryIds = collectInquiryIds(payload)
  if (inquiryIds.length > 0) {
    inquiryPoService.linkPoToInquiries(created.ID, inquiryIds, ctx)
  }

  poAuditLogService.recordPOAction({
    action: AUDIT_ACTIONS.CREATE,
    poId: created.ID,
    before: null,
    after: exports.getPOById(created.ID),
    ctx,
  })

  return created
}

const validateAndProcessPoLines = (poId, linesInput, defaultStatusId = null) => {
  const lines = Array.isArray(linesInput) ? linesInput : []

  return lines.map((line, index) => {
    const row = index + 1

    const tyre = {
      POID: poId,
      TyreID: normalizeId(line.TyreID, `TyreID on line ${row}`),
      Price: normalizeNumber(line.Price, `Price on line ${row}`),
      Discount: normalizeNumber(line.Discount, `Discount on line ${row}`),
      Qty: normalizeInteger(line.Qty, `Qty on line ${row}`),
      IsAdminApproved: normalizeBooleanFlag(line.IsAdminApproved, `IsAdminApproved on line ${row}`),
      StatusID: resolveLineStatusId(line, defaultStatusId),
    }

    // Support both spellings for backward compatibility during transition
    const supplierInput = line.Suppliers || line.Supplliers || []
    const suppliers = (Array.isArray(supplierInput) ? supplierInput : []).map((s, sIdx) => {
      const sRow = `Supplier ${sIdx + 1} on line ${row}`
      return {
        SupplierID: normalizeId(s.SupplierID, `SupplierID for ${sRow}`),
        Qty: normalizeInteger(s.Qty, `Qty for ${sRow}`),
        IsApproved: normalizeBooleanFlag(s.IsApproved, `IsApproved for ${sRow}`, null),
      }
    })

    return { tyre, suppliers }
  })
}

const persistPoLinesWithSuppliers = (processedLines) => {
  processedLines.forEach((item) => {
    const createdPoTyre = poTyresRepo.createPoTyre(item.tyre)
    const poTyreId = createdPoTyre.ID || createdPoTyre.Id

    if (item.suppliers && item.suppliers.length > 0) {
      item.suppliers.forEach((s) => {
        poTyresSuppliersRepo.createPoTyresSupplier({
          PoTyresID: poTyreId,
          SupplierID: s.SupplierID,
          Qty: s.Qty,
          IsApproved: s.IsApproved,
        })
      })
    }
  })
}

const validateAndProcessPoBatteryLines = (poId, linesInput, defaultStatusId = null) => {
  const lines = Array.isArray(linesInput) ? linesInput : []

  return lines.map((line, index) => {
    const row = index + 1

    const battery = {
      POID: poId,
      BatteryID: normalizeId(line.BatteryID || line.TyreID, `BatteryID on line ${row}`),
      Price: normalizeNumber(line.Price, `Price on line ${row}`),
      Discount: normalizeNumber(line.Discount, `Discount on line ${row}`),
      Qty: normalizeInteger(line.Qty, `Qty on line ${row}`),
      IsAdminApproved: normalizeBooleanFlag(line.IsAdminApproved, `IsAdminApproved on line ${row}`),
      StatusID: resolveLineStatusId(line, defaultStatusId),
    }

    const supplierInput = line.Suppliers || line.Supplliers || []
    const suppliers = (Array.isArray(supplierInput) ? supplierInput : []).map((s, sIdx) => {
      const sRow = `Supplier ${sIdx + 1} on line ${row}`
      return {
        SupplierID: normalizeId(s.SupplierID, `SupplierID for ${sRow}`),
        Qty: normalizeInteger(s.Qty, `Qty for ${sRow}`),
        IsApproved: normalizeBooleanFlag(s.IsApproved, `IsApproved for ${sRow}`, null),
      }
    })

    return { battery, suppliers }
  })
}

const persistPoBatteryLinesWithSuppliers = (processedLines) => {
  processedLines.forEach((item) => {
    const createdPoBattery = poBatteriesRepo.createPoBattery(item.battery)
    const poBatteryId = createdPoBattery.ID || createdPoBattery.Id

    if (item.suppliers && item.suppliers.length > 0) {
      item.suppliers.forEach((s) => {
        poBatterySuppliersRepo.createPoBatterySupplier({
          PoBatteriesID: poBatteryId,
          SupplierID: s.SupplierID,
          Qty: s.Qty,
          IsApproved: s.IsApproved,
        })
      })
    }
  })
}

exports.createStandalonePO = (payload, ctx) => {
  const createTransaction = db.transaction(() => {
    const linesInput = Array.isArray(payload.Lines) ? payload.Lines : []
    const hasSuppliers = linesInput.some(line => {
      const supplierInput = line.Suppliers || line.Supplliers || []
      return Array.isArray(supplierInput) && supplierInput.length > 0
    })

    const statusId = hasSuppliers ? getStatusId('PENDING') : getStatusId('DRAFT')

    const po = {
      ...toStandalonePOPayload(payload),
      StatusID: statusId
    }
    const created = poRepo.createStandalonePO(po)

    if (po.Category === "battery") {
      const processedLines = validateAndProcessPoBatteryLines(created.ID, linesInput, statusId)
      persistPoBatteryLinesWithSuppliers(processedLines)
    } else {
      const processedLines = validateAndProcessPoLines(created.ID, linesInput, statusId)
      persistPoLinesWithSuppliers(processedLines)
    }

    // A PO raised from an inquiry keeps a link so the inquiry can show it.
    const inquiryIds = collectInquiryIds(payload)
    if (inquiryIds.length > 0) {
      inquiryPoService.linkPoToInquiries(created.ID, inquiryIds, ctx)
    }

    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.CREATE,
      poId: created.ID,
      before: null,
      after: exports.getPOById(created.ID),
      ctx,
    })

    return created
  })

  return createTransaction()
}

exports.updatePO = (id, payload, ctx) => {
  const normalizedId = normalizeId(id, "ID")

  const updateTransaction = db.transaction(() => {
    const current = poRepo.getPOById(normalizedId)
    if (!current) {
      throw new Error("PO not found")
    }

    const before = exports.getPOById(normalizedId)

    // Merge existing SoID if not in payload to satisfy toPOPayload validation
    const po = toPOPayload({
      ...payload,
      SoID: payload.SoID !== undefined ? payload.SoID : current.SoID
    })

    if (po.SoID !== current.SoID) {
      const existingTarget = poRepo.getPOBySoId(po.SoID)
      if (existingTarget && existingTarget.ID !== normalizedId) {
        throw new Error("PO already exists for this SO")
      }
    }

    const linesInput = Array.isArray(payload.Lines) ? payload.Lines : []
    const hasSuppliers = linesInput.some(line => {
      const supplierInput = line.Suppliers || line.Supplliers || []
      return Array.isArray(supplierInput) && supplierInput.length > 0
    })
    const statusId = hasSuppliers ? getStatusId('PENDING') : getStatusId('DRAFT')

    const updated = poRepo.updatePO(normalizedId, { ...po, StatusID: statusId })

    // Replace lines and suppliers to match UI state
    if (current.Category === "battery" || po.Category === "battery") {
      const existingBatteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
      existingBatteries.forEach(b => poBatterySuppliersRepo.deletePoBatterySuppliersByPoBatteriesId(b.ID || b.Id))
      poBatteryAllocationsRepo.deleteAllocationsByPoId(normalizedId)
      poBatteriesRepo.deletePoBatteriesByPoId(normalizedId)

      const processedLines = validateAndProcessPoBatteryLines(normalizedId, linesInput, statusId)
      persistPoBatteryLinesWithSuppliers(processedLines)
    } else {
      const existingTyres = poTyresRepo.getPoTyresByPoId(normalizedId)
      existingTyres.forEach(t => poTyresSuppliersRepo.deletePoTyresSuppliersByPoTyresId(t.ID || t.Id))
      poTyresRepo.deletePoTyresByPoId(normalizedId)
      poTyreAllocationsRepo.deleteAllocationsByPoId(normalizedId)

      const processedLines = validateAndProcessPoLines(normalizedId, linesInput, statusId)
      persistPoLinesWithSuppliers(processedLines)
    }

    const after = exports.getPOById(normalizedId)

    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.UPDATE,
      poId: normalizedId,
      before,
      after,
      ctx,
    })

    return updated
  })

  return updateTransaction()
}

exports.updateStandalonePO = (id, payload, ctx) => {
  const normalizedId = normalizeId(id, "ID")

  const updateTransaction = db.transaction(() => {
    const po = toStandalonePOPayload(payload)
    const current = poRepo.getPOById(normalizedId)

    if (!current) {
      throw new Error("PO not found")
    }

    const before = exports.getPOById(normalizedId)

    const linesInput = Array.isArray(payload.Lines) ? payload.Lines : []
    const hasSuppliers = linesInput.some(line => {
      const supplierInput = line.Suppliers || line.Supplliers || []
      return Array.isArray(supplierInput) && supplierInput.length > 0
    })
    const statusId = hasSuppliers ? getStatusId('PENDING') : getStatusId('DRAFT')

    const updated = poRepo.updateStandalonePO(normalizedId, { ...po, StatusID: statusId })

    // Replace existing lines
    if (current.Category === "battery" || po.Category === "battery") {
      const existingBatteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
      existingBatteries.forEach(b => poBatterySuppliersRepo.deletePoBatterySuppliersByPoBatteriesId(b.ID || b.Id))
      poBatteryAllocationsRepo.deleteAllocationsByPoId(normalizedId)
      poBatteriesRepo.deletePoBatteriesByPoId(normalizedId)

      const processedLines = validateAndProcessPoBatteryLines(normalizedId, linesInput, statusId)
      persistPoBatteryLinesWithSuppliers(processedLines)
    } else {
      const existingTyres = poTyresRepo.getPoTyresByPoId(normalizedId)
      existingTyres.forEach(t => poTyresSuppliersRepo.deletePoTyresSuppliersByPoTyresId(t.ID || t.Id))
      poTyreAllocationsRepo.deleteAllocationsByPoId(normalizedId)
      poTyresRepo.deletePoTyresByPoId(normalizedId)

      // Lines inherit the parent status when the client omits one (see updatePO).
      const processedLines = validateAndProcessPoLines(normalizedId, linesInput, statusId)
      persistPoLinesWithSuppliers(processedLines)
    }

    const after = exports.getPOById(normalizedId)

    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.UPDATE,
      poId: normalizedId,
      before,
      after,
      ctx,
    })

    return updated
  })

  return updateTransaction()
}

exports.deletePO = (id, ctx) => {
  const normalizedId = normalizeId(id, "ID")

  const deleteTransaction = db.transaction(() => {
    const before = exports.getPOById(normalizedId)

    if (!isPoStatusDeletable(before.StatusCode)) {
      throw new Error(
        `PO #${normalizedId} is in status "${before.StatusCode}" and can no longer be deleted. Only draft or pending purchase orders can be removed.`
      )
    }

    // 1. Clean up line items, supplier allocations, batches, and storage allocations
    if (before.Category === "battery") {
      const batteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
      batteries.forEach((b) => {
        poBatterySuppliersRepo.deletePoBatterySuppliersByPoBatteriesId(b.ID || b.Id)
        poBatteryBatchesRepo.deleteBatchesByPoBatteriesId(b.ID || b.Id)
      })
      poBatteryAllocationsRepo.deleteAllocationsByPoId(normalizedId)
      poBatteriesRepo.deletePoBatteriesByPoId(normalizedId)
    } else {
      const tyres = poTyresRepo.getPoTyresByPoId(normalizedId)
      tyres.forEach((t) => {
        poTyresSuppliersRepo.deletePoTyresSuppliersByPoTyresId(t.ID || t.Id)
      })
      poTyreAllocationsRepo.deleteAllocationsByPoId(normalizedId)
      poTyresRepo.deletePoTyresByPoId(normalizedId)
    }

    // 2. Delete the parent PO record
    const result = poRepo.deletePO(normalizedId)

    if (result.changes === 0) {
      throw new Error("PO not found")
    }

    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.DELETE,
      poId: normalizedId,
      before,
      after: null,
      ctx,
    })

    return { success: true }
  })

  return deleteTransaction()
}

exports.updatePOStatus = (id, statusCode, ctx) => {
  const normalizedId = normalizeId(id, "ID")
  const current = poRepo.getPOById(normalizedId)
  if (!current) {
    throw new Error("PO not found")
  }

  if (current.Category !== "battery" && [STATUS_CODES.ARRIVING, STATUS_CODES.ARRIVED, STATUS_CODES.COMPLETED].includes(statusCode)) {
    throw new Error("PO receipt status is updated automatically after all tyre lines are received through GRNs")
  }

  const statusId = getStatusIdByCode(statusCode)
  if (!statusId) {
    throw new Error(`Invalid status code: ${statusCode}`)
  }

  const updateTransaction = db.transaction(() => {
    const before = exports.getPOById(normalizedId)

    // Idempotency: re-setting the current status is a no-op.
    if (current.StatusCode === statusCode) {
      return current
    }

    // Enforce a strictly sequential lifecycle (defined in statusConstants).
    if (!isPoStatusTransitionAllowed(current.StatusCode, statusCode)) {
      throw new Error(
        `Cannot move PO from "${current.StatusCode}" to "${statusCode}". Expected next status: "${getPoNextStatus(current.StatusCode)}".`
      )
    }

    if (statusCode === STATUS_CODES.ARRIVED) {
      if (current.Category === "battery") {
        const batteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
        const unbatchedLines = batteries.filter(
          (battery) => poBatteryBatchesRepo.getBatchesByPoBatteriesId(battery.ID || battery.Id).length === 0
        )

        if (unbatchedLines.length > 0) {
          throw new Error(
            `${unbatchedLines.length} battery line item${unbatchedLines.length > 1 ? "s have" : " has"} no batch managed. Manage batches before marking the PO as arrived.`
          )
        }
      } else {
        const tyres = poTyresRepo.getPoTyresByPoId(normalizedId)
        const unbatchedLines = tyres.filter(
          (tyre) => poTyreBatchesRepo.getBatchesByPoTyresId(tyre.ID || tyre.Id).length === 0
        )

        if (unbatchedLines.length > 0) {
          throw new Error(
            `${unbatchedLines.length} tyre line item${unbatchedLines.length > 1 ? "s have" : " has"} no batch managed. Manage batches before marking the PO as arrived.`
          )
        }
      }
    }

    const updated = poRepo.updateStatus(normalizedId, statusId)
    if (!updated) {
      throw new Error("Failed to update PO status")
    }

    if (statusCode === STATUS_CODES.PENDING || statusCode === STATUS_CODES.ARRIVING || statusCode === STATUS_CODES.ARRIVED || statusCode === STATUS_CODES.COMPLETED || statusCode === STATUS_CODES.DRAFT) {
      if (current.Category === "battery") {
        syncPoBatteryStatusesWithParentStatus(normalizedId, statusCode)
      } else {
        syncPoTyreStatusesWithParentStatus(normalizedId, statusCode)
      }
    }

    if (statusCode === STATUS_CODES.ARRIVED) {
      if (current.Category === "battery") {
        const batteries = poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
        for (const battery of batteries) {
          if (battery.LocationId) {
            batteryStorageManagerService.addArrivedPOToStorage(battery.BatteryID, battery.LocationId, battery.Qty, {
              orderId: normalizedId,
              batches: poBatteryBatchesRepo.getBatchesByPoBatteriesId(battery.ID || battery.Id),
              ctx,
            })
          }
        }
      } else {
        const tyres = poTyresRepo.getPoTyresByPoId(normalizedId)
        for (const tyre of tyres) {
          if (tyre.LocationId) {
            storageManagerService.addArrivedPOToStorage(tyre.TyreID, tyre.LocationId, tyre.Qty, {
              orderId: normalizedId,
              batches: poTyreBatchesRepo.getBatchesByPoTyresId(tyre.ID || tyre.Id),
              ctx,
            })
          }
        }
      }

      if (current.SoID) {
        createSoFollowUpReminder(current.SoID, normalizedId)
      }
    }

    const after = exports.getPOById(normalizedId)

    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.STATUS,
      poId: normalizedId,
      eventData: { statusCode },
      before,
      after,
      ctx,
    })

    return updated
  })

  return updateTransaction()
}

// Links stock physically received against a purchase order back to the sales
// order line it was ordered for, so the order's warehouse issue note can pick
// it. Mirrors the SO-from-stock drain: the received lot and its batches are
// reduced while SoTyreStorageAllocation rows record what leaves each location.
exports.allocateArrivedStockToSo = (soId, poId, targetTyreId = null) => {
  const poLines = poTyresRepo.getPoTyresByPoId(poId)
  const orderedTyreIds = targetTyreId
    ? [targetTyreId]
    : [...new Set(poLines.map((line) => line.TyreID))]

  orderedTyreIds.forEach((tyreId) => {
    const soTyre = soTyresRepo.getSoTyre(soId, tyreId)
    if (!soTyre) return

    // Calculate how many more tyres this SO line still needs
    const existingAllocations = soAllocationRepo.getAllocationsBySoTyreId(soTyre.ID) || []
    const totalAllocated = existingAllocations.reduce((sum, a) => sum + Number(a.Qty || 0), 0)
    let neededToAllocate = Math.max(0, Number(soTyre.Qty || 0) - totalAllocated)
    let allocatedForLine = 0

    if (neededToAllocate > 0) {
      const lots = storageManagerRepo.getStorageManagersByOrderIdAndTyreId(poId, tyreId)

      for (const lot of lots) {
        if (neededToAllocate <= 0) break
        let lotQty = Number(lot.Qty || 0)
        if (lotQty <= 0) continue

        const batches = storageManagerBatchRepo.getBatchesByStorageManagerIdOrderedByDOT(lot.Id)

        for (const batch of batches) {
          if (neededToAllocate <= 0) break
          const batchQty = Number(batch.Qty || 0)
          if (batchQty <= 0) continue

          const allocQty = Math.min(batchQty, neededToAllocate)

          soAllocationRepo.createAllocation({
            SoTyreID: soTyre.ID,
            StorageManagerID: lot.Id,
            StorageManagerBatchID: batch.Id,
            Qty: allocQty,
          })

          const remainingBatchQty = batchQty - allocQty
          storageManagerBatchRepo.updateStorageManagerBatch(batch.Id, {
            DOT: batch.DOT,
            Qty: remainingBatchQty,
          })

          lotQty -= allocQty
          neededToAllocate -= allocQty
          allocatedForLine += allocQty
        }

        // Legacy lots that never got batch rows still need to be allocated whole.
        if (batches.length === 0 && lotQty > 0 && neededToAllocate > 0) {
          const allocQty = Math.min(lotQty, neededToAllocate)
          soAllocationRepo.createAllocation({
            SoTyreID: soTyre.ID,
            StorageManagerID: lot.Id,
            StorageManagerBatchID: null,
            Qty: allocQty,
          })
          lotQty -= allocQty
          neededToAllocate -= allocQty
          allocatedForLine += allocQty
        }

        storageManagerRepo.updateStorageManager(lot.Id, {
          ...lot,
          Qty: Math.max(0, lotQty),
        })
      }
    }

    // Keep NeedToOrderQty in sync with total allocated stock
    const totalAllocatedAfter = totalAllocated + allocatedForLine
    const correctNeedToOrder = Math.max(0, Number(soTyre.Qty || 0) - totalAllocatedAfter)
    if (Number(soTyre.NeedToOrderQty) !== correctNeedToOrder) {
      soTyresRepo.setNeedToOrderQtyForSoTyre(soId, tyreId, correctNeedToOrder)
    }
  })
}

exports.completePOWhenAllTyreLinesArrived = (id, ctx) => {
  const normalizedId = normalizeId(id, "ID")
  const current = poRepo.getPOById(normalizedId)

  if (!current) throw new Error("PO not found")
  if (current.StatusCode === STATUS_CODES.COMPLETED) return current

  const lines = current.Category === "unified"
    ? poItemsRepo.getByPOId(normalizedId)
    : current.Category === "battery"
      ? poBatteriesRepo.getPoBatteriesByPoId(normalizedId)
      : poTyresRepo.getPoTyresByPoId(normalizedId)

  const uniqueLines = [...new Map(lines.map((line) => [line.ID || line.Id, line])).values()]
  if (uniqueLines.length === 0 || uniqueLines.some((line) => line.StatusCode !== STATUS_CODES.ARRIVED)) {
    return current
  }

  const completedStatusId = getStatusIdByCode(STATUS_CODES.COMPLETED)
  if (!completedStatusId) throw new Error("Completed status is not initialized")

  const before = exports.getPOById(normalizedId)
  const updated = poRepo.updateStatus(normalizedId, completedStatusId)
  if (!updated) throw new Error("Failed to complete PO after all lines arrived")

  // The ordered goods have physically arrived. Ensure all received stock
  // is tied to the order so it can be issued from the warehouse.
  if (current.SoID && current.Category === "unified") {
    exports.allocateArrivedUnifiedStockToSo(current.SoID, normalizedId)
  } else if (current.SoID && current.Category !== "battery") {
    exports.allocateArrivedStockToSo(current.SoID, normalizedId)
  }

  if (current.SoID && current.StatusCode !== STATUS_CODES.ARRIVED) {
    createSoFollowUpReminder(current.SoID, normalizedId)
  }

  const after = exports.getPOById(normalizedId)
  poAuditLogService.recordPOAction({
    action: AUDIT_ACTIONS.STATUS,
    poId: normalizedId,
    eventData: { statusCode: STATUS_CODES.COMPLETED, reason: "all_lines_arrived" },
    before,
    after,
    ctx,
  })

  return updated
}

const createSoFollowUpReminder = (soId, poId) => {
  const soFollowUpTypeId = getReminderTypeId('SO_FOLLOW_UP')
  const today = new Date().toISOString().slice(0, 10)

  const reminder = reminderService.createReminder({
    ReminderTypeID: soFollowUpTypeId,
    Date: today,
    IsCompleted: false
  })

  return soReminderService.createSOReminder({
    SoID: soId,
    ReminderID: reminder.ID,
    ReminderDate: today,
    ReminderNote: `SO follow-up: PO #${poId} has arrived`,
    IsDone: 0
  })
}

exports.AllocatePoTyreLocation = (payloads, ctx) => {
  if (!Array.isArray(payloads)) {
    throw new Error("AllocatePoTyreLocation expects an array of payloads.")
  }

  const createdAllocations = []

  const allocateTransaction = db.transaction(() => {
    for (const payload of payloads) {
      const poId = normalizeId(payload.POID, "POID")
      const po = poRepo.getPOById(poId)

      if (po && (po.Category === "battery" || payload.PoBatteriesID)) {
        const lineId = normalizeId(payload.PoBatteriesID || payload.PoTyresID, "Line ID")
        const locationId = normalizeId(payload.LocationId, "LocationId")

        const line = poBatteriesRepo.getPoBatteriesByPoId(poId).find((b) => (b.ID || b.Id) === lineId)
        if (!line) {
          throw new Error("Purchase Order Battery line item not found")
        }

        const loc = batteryStorageManagerRepo.getStorageLocationByIdForBatteries(locationId)
        if (!loc) {
          throw new Error("Storage Location not found")
        }

        const created = poBatteryAllocationsRepo.createAllocation({
          POID: poId,
          PoBatteriesID: lineId,
          LocationId: locationId,
        })
        createdAllocations.push(created)
      } else {
        const newAllocation = poTyreAllocationsService.createPoTyreAllocation(payload)
        createdAllocations.push(newAllocation)
      }
    }

    payloads.forEach((payload) => {
      const poId = normalizeId(payload.POID, "POID")

      poAuditLogService.recordPOAction({
        action: AUDIT_ACTIONS.ALLOCATE,
        poId,
        eventData: payload,
        before: null,
        after: exports.getPOById(poId),
        ctx,
      })
    })
  })

  allocateTransaction()

  return createdAllocations
}

// ============================================================================
// Unified PO Operations (Phase 5)
// ============================================================================

const normalizeUnifiedPOItems = (items = []) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("At least one product line is required")
  }

  const parsed = items.map((line, idx) => {
    const productId = normalizeId(line.ProductId ?? line.productId, `Items[${idx}].ProductId`)

    const qty = Number(line.Qty ?? line.Quantity ?? 1)
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error(`Items[${idx}].Qty must be a positive integer`)
    }

    const unitPrice = normalizeNumber(line.UnitPrice ?? line.Price ?? 0, `Items[${idx}].UnitPrice`)
    const discountPercent = normalizeNumber(line.DiscountPercent ?? line.Discount ?? 0, `Items[${idx}].DiscountPercent`)
    const lineTotal = Math.round(qty * unitPrice * (1 - discountPercent / 100) * 100) / 100

    const suppliers = Array.isArray(line.Suppliers) ? line.Suppliers : []
    let supplierSum = 0
    const normalizedSuppliers = suppliers.map((s, sIdx) => {
      const supplierId = normalizeId(s.SupplierId ?? s.SupplierID, `Items[${idx}].Suppliers[${sIdx}].SupplierId`)
      const sQty = Number(s.Qty ?? qty)
      if (!Number.isInteger(sQty) || sQty <= 0) {
        throw new Error(`Items[${idx}].Suppliers[${sIdx}].Qty must be a positive integer`)
      }
      supplierSum += sQty
      return {
        SupplierId: supplierId,
        Qty: sQty,
        UnitCost: s.UnitCost !== undefined && s.UnitCost !== null && s.UnitCost !== "" ? normalizeNumber(s.UnitCost, "UnitCost") : null,
        IsApproved: s.IsApproved !== undefined && s.IsApproved !== null ? (s.IsApproved ? 1 : 0) : null,
        ExpectedDeliveryDate: s.ExpectedDeliveryDate || null,
      }
    })

    if (supplierSum > qty) {
      throw new Error(`Items[${idx}] supplier quantities (${supplierSum}) cannot exceed line quantity (${qty})`)
    }

    return {
      ProductId: productId,
      Qty: qty,
      UnitPrice: unitPrice,
      DiscountPercent: discountPercent,
      LineTotal: lineTotal,
      Notes: line.Notes ? String(line.Notes).trim() : null,
      LocationId: line.LocationId ? normalizeId(line.LocationId, `Items[${idx}].LocationId`) : null,
      Suppliers: normalizedSuppliers,
    }
  })

  const productIds = parsed.map((p) => p.ProductId)
  const products = productRepo.getByIds(productIds)
  const productMap = new Map(products.map((p) => [Number(p.Id), p]))

  return parsed.map((line) => {
    const product = productMap.get(line.ProductId)
    if (!product) {
      throw new Error(`Product not found: ${line.ProductId}`)
    }
    return {
      ...line,
      ProductTypeId: Number(product.ProductTypeId),
    }
  })
}

exports.createUnifiedPO = (payload = {}, ctx) => {
  const soId = payload.SoID ? normalizeId(payload.SoID, "SoID") : null
  const date = payload.Date ? String(payload.Date).trim() : new Date().toISOString().slice(0, 10)
  const lines = normalizeUnifiedPOItems(payload.Items || payload.Lines)
  const inquiryIds = collectInquiryIds(payload)

  const pendingStatusId = getStatusIdByCode(STATUS_CODES.PENDING) || getStatusId(payload.StatusCode || STATUS_CODES.PENDING)
  if (!pendingStatusId) {
    throw new Error("Pending status is not initialized")
  }

  const runTx = db.transaction(() => {
    const po = soId
      ? poRepo.createPO({
          SoID: soId,
          StatusID: pendingStatusId,
          Category: PO_CATEGORIES.UNIFIED || "unified",
          IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
          IsSupplierApproved: 0,
          Date: date,
        })
      : poRepo.createStandalonePO({
          StatusID: pendingStatusId,
          Category: PO_CATEGORIES.UNIFIED || "unified",
          IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
          IsSupplierApproved: 0,
          Date: date,
        })

    for (const line of lines) {
      const createdItem = poItemsRepo.create({
        POId: po.ID,
        ProductId: line.ProductId,
        ProductTypeId: line.ProductTypeId,
        Qty: line.Qty,
        UnitPrice: line.UnitPrice,
        DiscountPercent: line.DiscountPercent,
        LineTotal: line.LineTotal,
        IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
        StatusId: pendingStatusId,
        Notes: line.Notes,
      })

      for (const s of line.Suppliers) {
        poItemSuppliersRepo.create({
          POItemId: createdItem.Id,
          SupplierId: s.SupplierId,
          Qty: s.Qty,
          UnitCost: s.UnitCost,
          IsApproved: s.IsApproved,
          ExpectedDeliveryDate: Number(s.IsApproved) === 1 ? (s.ExpectedDeliveryDate ?? null) : null,
        })
      }

      if (line.LocationId) {
        const loc = storageLocationRepo.getStorageLocationById(line.LocationId)
        if (!loc) throw new Error(`Storage location ${line.LocationId} not found`)
        if (loc.AllowedProductTypeId != null && Number(loc.AllowedProductTypeId) !== line.ProductTypeId) {
          throw new Error(`Location "${loc.LocationName}" does not accept this product type`)
        }
        poItemAllocationsRepo.upsert({
          POId: po.ID,
          POItemId: createdItem.Id,
          LocationId: line.LocationId,
        })
      }
    }

    for (const inquiryId of inquiryIds) {
      inquiryPoService.linkInquiryToPo(inquiryId, po.ID)
    }

    const fullPo = exports.getPOById(po.ID)
    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.CREATE,
      poId: po.ID,
      eventData: { category: "unified", itemCount: lines.length, soId },
      before: null,
      after: fullPo,
      ctx,
    })

    return fullPo
  })

  return runTx()
}

exports.updateUnifiedPO = (id, payload = {}, ctx) => {
  const normalizedId = normalizeId(id, "ID")
  const existing = poRepo.getPOById(normalizedId)
  if (!existing) throw new Error("PO not found")
  if (existing.StatusCode !== STATUS_CODES.PENDING) {
    throw new Error("Only Pending POs can be edited")
  }

  const lines = normalizeUnifiedPOItems(payload.Items || payload.Lines)
  const pendingStatusId = getStatusIdByCode(STATUS_CODES.PENDING)
  const date = payload.Date ? String(payload.Date).trim() : existing.Date

  const runTx = db.transaction(() => {
    const before = exports.getPOById(normalizedId)

    poRepo.updateStandalonePO(normalizedId, {
      Category: "unified",
      IsAdminApproved: payload.IsAdminApproved !== undefined ? (payload.IsAdminApproved ? 1 : 0) : existing.IsAdminApproved,
      IsSupplierApproved: existing.IsSupplierApproved,
      Date: date,
      StatusID: existing.StatusID,
    })

    poItemAllocationsRepo.deleteByPOId(normalizedId)
    poItemsRepo.deleteByPOId(normalizedId)

    for (const line of lines) {
      const createdItem = poItemsRepo.create({
        POId: normalizedId,
        ProductId: line.ProductId,
        ProductTypeId: line.ProductTypeId,
        Qty: line.Qty,
        UnitPrice: line.UnitPrice,
        DiscountPercent: line.DiscountPercent,
        LineTotal: line.LineTotal,
        IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
        StatusId: pendingStatusId,
        Notes: line.Notes,
      })

      for (const s of line.Suppliers) {
        poItemSuppliersRepo.create({
          POItemId: createdItem.Id,
          SupplierId: s.SupplierId,
          Qty: s.Qty,
          UnitCost: s.UnitCost,
          IsApproved: s.IsApproved,
          ExpectedDeliveryDate: Number(s.IsApproved) === 1 ? (s.ExpectedDeliveryDate ?? null) : null,
        })
      }

      if (line.LocationId) {
        const loc = storageLocationRepo.getStorageLocationById(line.LocationId)
        if (!loc) throw new Error(`Storage location ${line.LocationId} not found`)
        if (loc.AllowedProductTypeId != null && Number(loc.AllowedProductTypeId) !== line.ProductTypeId) {
          throw new Error(`Location "${loc.LocationName}" does not accept this product type`)
        }
        poItemAllocationsRepo.upsert({
          POId: normalizedId,
          POItemId: createdItem.Id,
          LocationId: line.LocationId,
        })
      }
    }

    const after = exports.getPOById(normalizedId)
    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.UPDATE,
      poId: normalizedId,
      eventData: { category: "unified", itemCount: lines.length },
      before,
      after,
      ctx,
    })
    return after
  })

  return runTx()
}

exports.allocatePOItemLocations = (payloads = [], ctx) => {
  if (!Array.isArray(payloads) || payloads.length === 0) {
    throw new Error("allocatePOItemLocations expects a non-empty array")
  }

  const runTx = db.transaction(() => {
    const results = []
    const touchedPoIds = new Set()

    for (const p of payloads) {
      const poId = normalizeId(p.POId ?? p.POID, "POId")
      const poItemId = normalizeId(p.POItemId, "POItemId")
      const locationId = normalizeId(p.LocationId, "LocationId")

      const item = poItemsRepo.getById(poItemId)
      if (!item || Number(item.POId) !== poId) {
        throw new Error(`PO item ${poItemId} not found on PO ${poId}`)
      }

      const loc = storageLocationRepo.getStorageLocationById(locationId)
      if (!loc) {
        throw new Error(`Storage location ${locationId} not found`)
      }
      if (loc.AllowedProductTypeId != null && Number(loc.AllowedProductTypeId) !== Number(item.ProductTypeId)) {
        throw new Error(`Location "${loc.LocationName}" does not accept product type "${item.ProductTypeName}"`)
      }

      results.push(poItemAllocationsRepo.upsert({ POId: poId, POItemId: poItemId, LocationId: locationId }))
      touchedPoIds.add(poId)
    }

    for (const poId of touchedPoIds) {
      poAuditLogService.recordPOAction({
        action: AUDIT_ACTIONS.UPDATE,
        poId,
        eventData: { category: "unified", locationAllocationCount: payloads.length },
        before: null,
        after: exports.getPOById(poId),
        ctx,
      })
    }

    return results
  })

  return runTx()
}

exports.updateItemSupplierApproval = (id, isApproved, ctx) => {
  const supplierId = normalizeId(id, "POItemSupplierId")
  const flag = isApproved === null || isApproved === undefined ? null : (isApproved ? 1 : 0)

  const runTx = db.transaction(() => {
    const existing = poItemSuppliersRepo.getById(supplierId)
    if (!existing) throw new Error("PO supplier allocation not found")

    const before = exports.getPOById(existing.POId)
    const updated = poItemSuppliersRepo.updateApproval(supplierId, flag)

    const itemSuppliers = poItemSuppliersRepo.getByPOItemId(existing.POItemId)
    const allItemSuppliersDecided = itemSuppliers.length > 0 && itemSuppliers.every((s) => s.IsApproved !== null)
    const anyItemSupplierApproved = itemSuppliers.some((s) => Number(s.IsApproved) === 1)

    if (allItemSuppliersDecided && anyItemSupplierApproved) {
      const arrivingStatusId = getStatusIdByCode(STATUS_CODES.ARRIVING)
      if (arrivingStatusId) {
        poItemsRepo.updateStatus(existing.POItemId, arrivingStatusId)
      }
    }

    const allItems = poItemsRepo.getByPOId(existing.POId)
    const allPoSuppliers = poItemSuppliersRepo.getByPOItemIds(allItems.map((i) => i.Id))
    const allPoFeedbackDone = allPoSuppliers.length > 0 && allPoSuppliers.every((s) => s.IsApproved !== null)
    const anyPoApproved = allPoSuppliers.some((s) => Number(s.IsApproved) === 1)

    if (allPoFeedbackDone && anyPoApproved) {
      const arrivingStatusId = getStatusIdByCode(STATUS_CODES.ARRIVING)
      const currentPo = poRepo.getPOById(existing.POId)
      if (currentPo && currentPo.StatusCode === STATUS_CODES.PENDING && arrivingStatusId) {
        poRepo.updateStandalonePO(existing.POId, {
          Category: "unified",
          IsAdminApproved: 1,
          IsSupplierApproved: 1,
          Date: currentPo.Date,
          StatusID: arrivingStatusId,
        })
      }
    }

    const after = exports.getPOById(existing.POId)
    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.STATUS,
      poId: existing.POId,
      eventData: { poItemSupplierId: supplierId, isApproved: flag },
      before,
      after,
      ctx,
    })
    return updated
  })

  return runTx()
}

exports.reassignItemSupplier = (id, payload = {}, ctx) => {
  const supplierAllocationId = normalizeId(id, "POItemSupplierId")
  const newSupplierId = normalizeId(payload.SupplierId ?? payload.supplierId, "SupplierId")

  const runTx = db.transaction(() => {
    const existing = poItemSuppliersRepo.getById(supplierAllocationId)
    if (!existing) throw new Error("PO supplier allocation not found")
    if (
      existing.IsApproved === null ||
      existing.IsApproved === undefined ||
      Number(existing.IsApproved) !== 0
    ) {
      throw new Error("Only rejected supplier allocations can be reassigned")
    }

    const po = poRepo.getPOById(existing.POId)
    const poItem = poItemsRepo.getById(existing.POItemId)
    if (!po || !poItem) throw new Error("Purchase order item not found")
    if (po.StatusCode === STATUS_CODES.COMPLETED) {
      throw new Error("Cannot reassign suppliers on a completed purchase order")
    }

    const supplierRow = supplierRepo.getBasicById(newSupplierId)
    if (!supplierRow) throw new Error("Selected supplier not found")

    const qty = Number(payload.Qty ?? payload.qty ?? existing.Qty)
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error("Quantity must be a positive whole number")
    }

    const rawUnitCost = payload.UnitCost ?? payload.unitCost
    const unitCost =
      rawUnitCost !== undefined && rawUnitCost !== null && rawUnitCost !== ""
        ? Number(rawUnitCost)
        : Number(existing.UnitCost ?? poItem.UnitPrice ?? 0)
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error("Unit cost must be a valid non-negative number")
    }

    const itemSuppliers = poItemSuppliersRepo.getByPOItemId(existing.POItemId)
    const activeSuppliers = itemSuppliers.filter(
      (s) => s.IsApproved === null || s.IsApproved === undefined || Number(s.IsApproved) === 1,
    )
    const activeQty = activeSuppliers.reduce((sum, s) => sum + Number(s.Qty || 0), 0)
    if (activeQty + qty > Number(poItem.Qty || 0)) {
      throw new Error(
        `Assigned quantity (${activeQty + qty}) exceeds the line item quantity (${poItem.Qty}).`,
      )
    }

    const before = exports.getPOById(existing.POId)

    const created = poItemSuppliersRepo.create({
      POItemId: existing.POItemId,
      SupplierId: newSupplierId,
      Qty: qty,
      UnitCost: unitCost,
      IsApproved: null,
      ExpectedDeliveryDate: null,
    })

    if (activeSuppliers.length === 0 && unitCost !== Number(poItem.UnitPrice || 0)) {
      const discount = Number(poItem.DiscountPercent || 0)
      const lineTotal = unitCost * Number(poItem.Qty || 0) * (1 - discount / 100)
      poItemsRepo.update(poItem.Id, { UnitPrice: unitCost, LineTotal: lineTotal })
    }

    const hasApproved = activeSuppliers.some((s) => Number(s.IsApproved) === 1)
    if (!hasApproved) {
      const pendingStatusId = getStatusIdByCode(STATUS_CODES.PENDING)
      if (pendingStatusId && poItem.StatusCode !== STATUS_CODES.PENDING) {
        poItemsRepo.updateStatus(poItem.Id, pendingStatusId)
      }
    }

    const after = exports.getPOById(existing.POId)
    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.UPDATE,
      poId: existing.POId,
      eventData: {
        previousSupplierAllocationId: supplierAllocationId,
        newSupplierAllocationId: created.Id,
        previousSupplierId: existing.SupplierId,
        newSupplierId,
        qty,
        unitCost,
      },
      before,
      after,
      ctx,
    })

    return after
  })

  return runTx()
}

exports.updateItemSupplierDeliveryDates = (id, dates = {}, ctx) => {
  const supplierId = normalizeId(id, "POItemSupplierId")
  const existing = poItemSuppliersRepo.getById(supplierId)
  if (!existing) throw new Error("PO supplier allocation not found")

  if (
    existing.IsApproved === null ||
    existing.IsApproved === undefined ||
    Number(existing.IsApproved) !== 1
  ) {
    throw new Error("Delivery date can only be set after the supplier has approved the order")
  }

  const normalizeDateInput = (val, fieldName) => {
    if (val === undefined) return undefined
    if (val === null || String(val).trim() === "") return null
    const trimmed = String(val).trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      throw new Error(`${fieldName} must be in YYYY-MM-DD format`)
    }
    return trimmed
  }

  const updated = poItemSuppliersRepo.updateDeliveryDates(supplierId, {
    ExpectedDeliveryDate: normalizeDateInput(dates.ExpectedDeliveryDate, "ExpectedDeliveryDate"),
    ActualDeliveryDate: normalizeDateInput(dates.ActualDeliveryDate, "ActualDeliveryDate"),
  })
  poAuditLogService.recordPOAction({
    action: AUDIT_ACTIONS.UPDATE,
    poId: existing.POId,
    eventData: { poItemSupplierId: supplierId, ...dates },
    before: existing,
    after: updated,
    ctx,
  })
  return updated
}

exports.allocateArrivedUnifiedStockToSo = (soId, poId, targetProductId = null) => {
  const normalizedSoId = normalizeId(soId, "SoID")
  const normalizedPoId = normalizeId(poId, "POId")

  const soItems = soItemsRepo.getBySoId(normalizedSoId)
  if (soItems.length === 0) return

  const existingAllocs = soItemAllocationRepo.getBySoItemIds(soItems.map((i) => i.Id))
  const allocatedBySoItem = new Map()
  for (const a of existingAllocs) {
    allocatedBySoItem.set(a.SOItemId, (allocatedBySoItem.get(a.SOItemId) || 0) + Number(a.AllocatedQty || 0))
  }

  const poAllocations = poItemAllocationsRepo.getByPOId(normalizedPoId)
  const poItems = poItemsRepo.getByPOId(normalizedPoId)
  const preferredLocationByProduct = new Map()
  for (const pi of poItems) {
    const alloc = poAllocations.find((a) => Number(a.POItemId) === Number(pi.Id))
    if (alloc) {
      preferredLocationByProduct.set(Number(pi.ProductId), Number(alloc.LocationId))
    }
  }

  const matchingSoItems = soItems.filter((item) =>
    targetProductId ? Number(item.ProductId) === Number(targetProductId) : true,
  )
  if (matchingSoItems.length === 0) return

  const productIds = matchingSoItems.map((i) => Number(i.ProductId))
  const storageSummaries = productStorageRepo.getStockByProductIds(productIds)
  const storages = storageSummaries.flatMap((entry) => entry.Locations || [])

  for (const soItem of matchingSoItems) {
    const alreadyAllocated = allocatedBySoItem.get(soItem.Id) || 0
    let needed = Math.max(0, Number(soItem.Quantity || 0) - alreadyAllocated)
    if (needed <= 0) continue

    const preferredLocId = preferredLocationByProduct.get(Number(soItem.ProductId))
    const candidateStorages = storages
      .filter((s) => Number(s.ProductId) === Number(soItem.ProductId) && Number(s.AvailableQuantity || 0) > 0)
      .sort((a, b) => {
        if (preferredLocId) {
          if (Number(a.LocationId) === preferredLocId && Number(b.LocationId) !== preferredLocId) return -1
          if (Number(b.LocationId) === preferredLocId && Number(a.LocationId) !== preferredLocId) return 1
        }
        return Number(b.AvailableQuantity) - Number(a.AvailableQuantity)
      })

    for (const storage of candidateStorages) {
      if (needed <= 0) break
      const available = Number(storage.Quantity || 0) - Number(storage.ReservedQuantity || 0)
      if (available <= 0) continue
      const take = Math.min(available, needed)

      productStorageService.reserveStock({
        productId: Number(soItem.ProductId),
        locationId: Number(storage.LocationId),
        quantity: take,
      })

      soItemAllocationRepo.createAllocation({
        SOItemId: soItem.Id,
        ProductStorageId: storage.Id,
        BatchId: null,
        AllocatedQty: take,
      })

      storage.ReservedQuantity = Number(storage.ReservedQuantity || 0) + take
      storage.AvailableQuantity = Number(storage.Quantity || 0) - storage.ReservedQuantity
      needed -= take
    }
  }
}
