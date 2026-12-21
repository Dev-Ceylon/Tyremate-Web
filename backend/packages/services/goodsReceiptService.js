const db = require("../database/connection")
const goodsReceiptRepo = require("../repositories/goodsReceiptRepository")
const pendingGoodsReceiptRepo = require("../repositories/pendingGoodsReceiptRepository")
const poRepo = require("../repositories/poRepository")
const poTyresRepo = require("../repositories/poTyresRepository")
const soTyresRepo = require("../repositories/soTyresRepository")
const poTyresSuppliersRepo = require("../repositories/poTyresSuppliersRepository")
const poBatterySuppliersRepo = require("../repositories/poBatterySuppliersRepository")
const poTyreAllocationsRepo = require("../repositories/poTyreAllocationsRepository")
const poBatteryAllocationsRepo = require("../repositories/poBatteryAllocationsRepository")
const poBatteriesRepo = require("../repositories/poBatteriesRepository")
const poItemsRepo = require("../repositories/poItemsRepository")
const poItemSuppliersRepo = require("../repositories/poItemSuppliersRepository")
const poItemAllocationsRepo = require("../repositories/poItemAllocationsRepository")
const productSupplierRepo = require("../repositories/productSupplierRepository")
const productStorageService = require("./productStorageService")
const storageManagerService = require("./storageManagerService")
const batteryStorageManagerService = require("./batteryStorageManagerService")
const poTyresService = require("./poTyresService")
const poService = require("./poService")
const poAuditLogService = require("./poAuditLogService")
const { STATUS_CODES, getStatusIdByCode } = require("../constants/statusConstants")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")

const normalizeId = (value, name) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${name} must be a valid positive integer`)
  return parsed
}

const normalizeQty = (value, name, allowZero = true) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < (allowZero ? 0 : 1)) {
    throw new Error(`${name} must be a valid ${allowZero ? "non-negative" : "positive"} integer`)
  }
  return parsed
}

const localToday = () => {
  const now = new Date()
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-")
}

const normalizeReceiptDate = (value) => {
  const date = String(value ?? "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Receipt date must be in YYYY-MM-DD format")
  }

  const [year, month, day] = date.split("-").map(Number)
  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    throw new Error("Receipt date must be a valid calendar date")
  }

  return date
}

const normalizeBatches = (batches, isBattery = false) => {
  if (!Array.isArray(batches) || batches.length === 0) {
    throw new Error(`Enter at least one ${isBattery ? "batch" : "DOT batch"} for this receipt`)
  }

  return batches.map((batch, index) => {
    const receivedQty = normalizeQty(batch.ReceivedQty, `Batches[${index}].ReceivedQty`, false)
    const acceptedQty = normalizeQty(batch.AcceptedQty, `Batches[${index}].AcceptedQty`)
    const rawDot = batch.DOT ?? batch.BatchCode
    const dot = rawDot === undefined || rawDot === null ? null : String(rawDot).trim() || null
    if (acceptedQty > receivedQty) {
      throw new Error(`Batches[${index}].AcceptedQty cannot exceed its received quantity`)
    }
    if (!isBattery && dot && (!/^\d{4}$/.test(dot) || Number(dot.slice(0, 2)) < 1 || Number(dot.slice(0, 2)) > 53)) {
      throw new Error(`Batches[${index}].DOT must be a valid WWYY code`)
    }
    return {
      DOT: dot,
      BatchCode: batch.BatchCode ? String(batch.BatchCode).trim() : dot,
      ReceivedQty: receivedQty,
      AcceptedQty: acceptedQty,
    }
  })
}

const resolveCreatedBy = (ctx) => {
  const { user, changedBy } = ctx ?? {}
  return user?.displayName || user?.username || changedBy || null
}

exports.getGoodsReceiptsByPoId = (poId) => {
  const normalizedPoId = normalizeId(poId, "POID")
  if (!poRepo.getPOById(normalizedPoId)) throw new Error("PO not found")

  const lines = goodsReceiptRepo.getGoodsReceiptsByPoId(normalizedPoId)
  const lineIds = lines.map((line) => line.GoodsReceiptLineID)
  const allBatches = goodsReceiptRepo.getGoodsReceiptBatchesByLineIds(lineIds)
  const batchesByLineId = new Map()
  for (const batch of allBatches) {
    const list = batchesByLineId.get(batch.GoodsReceiptLineID) || []
    list.push(batch)
    batchesByLineId.set(batch.GoodsReceiptLineID, list)
  }

  return lines.map((line) => ({
    ...line,
    Batches: batchesByLineId.get(line.GoodsReceiptLineID) || [],
  }))
}

exports.getPendingGoodsReceipts = (filters = {}) => {
  const normalized = {}

  if (filters.POID != null) normalized.POID = normalizeId(filters.POID, "POID")
  if (filters.SupplierID != null) normalized.SupplierID = normalizeId(filters.SupplierID, "SupplierID")
  if (filters.PoTyresID != null) normalized.PoTyresID = normalizeId(filters.PoTyresID, "PoTyresID")
  if (filters.PoBatteriesID != null) normalized.PoBatteriesID = normalizeId(filters.PoBatteriesID, "PoBatteriesID")
  if (filters.POItemId != null) normalized.POItemId = normalizeId(filters.POItemId, "POItemId")
  if (filters.ProductTypeId != null && filters.ProductTypeId !== "") {
    normalized.ProductTypeId = normalizeId(filters.ProductTypeId, "ProductTypeId")
  }
  if (filters.Category != null) normalized.Category = String(filters.Category).trim().toLowerCase()

  if (filters.ExpectedFrom != null) normalized.ExpectedFrom = normalizeReceiptDate(filters.ExpectedFrom)
  if (filters.ExpectedTo != null) normalized.ExpectedTo = normalizeReceiptDate(filters.ExpectedTo)

  if (
    normalized.ExpectedFrom &&
    normalized.ExpectedTo &&
    normalized.ExpectedFrom > normalized.ExpectedTo
  ) {
    throw new Error("ExpectedFrom cannot be after ExpectedTo")
  }

  normalized.OverdueOnly = Boolean(filters.OverdueOnly)
  if (normalized.OverdueOnly) normalized.TodayDate = localToday()

  return pendingGoodsReceiptRepo.getPendingGoodsReceipts(normalized)
}

exports.getPendingGoodsReceiptsPaged = (filters = {}) => {
  const normalized = {
    page: filters.page ?? filters.Page ?? 1,
    limit: filters.limit ?? filters.Limit ?? 25,
    search: filters.search ?? filters.Search ?? "",
  }

  if (filters.POID != null && filters.POID !== "") normalized.POID = normalizeId(filters.POID, "POID")
  if (filters.SupplierID != null && filters.SupplierID !== "") normalized.SupplierID = normalizeId(filters.SupplierID, "SupplierID")
  if (filters.POItemId != null && filters.POItemId !== "") normalized.POItemId = normalizeId(filters.POItemId, "POItemId")
  if (filters.ProductTypeId != null && filters.ProductTypeId !== "") {
    normalized.ProductTypeId = normalizeId(filters.ProductTypeId, "ProductTypeId")
  }
  if (filters.Category != null) normalized.Category = String(filters.Category).trim().toLowerCase()
  if (filters.ExpectedFrom != null && filters.ExpectedFrom !== "") {
    normalized.ExpectedFrom = normalizeReceiptDate(filters.ExpectedFrom)
  }
  if (filters.ExpectedTo != null && filters.ExpectedTo !== "") {
    normalized.ExpectedTo = normalizeReceiptDate(filters.ExpectedTo)
  }
  normalized.OverdueOnly = Boolean(filters.OverdueOnly)
  if (normalized.OverdueOnly) normalized.TodayDate = localToday()

  return pendingGoodsReceiptRepo.getPendingGoodsReceiptsPaged(normalized)
}

exports.countPendingGoodsReceipts = (filters = {}) => {
  return exports.getPendingGoodsReceipts(filters).length
}

exports.postGoodsReceipt = (payload = {}, ctx) => {
  const poId = normalizeId(payload.POID, "POID")
  const receiptDate = normalizeReceiptDate(payload.ReceiptDate)
  const dispatchedQty = normalizeQty(payload.DispatchedQty ?? 0, "DispatchedQty")
  const damagedQty = normalizeQty(payload.DamagedQty ?? 0, "DamagedQty")

  const po = poRepo.getPOById(poId)
  if (!po || (po.StatusCode !== STATUS_CODES.PENDING && po.StatusCode !== STATUS_CODES.ARRIVING)) {
    throw new Error("Goods can only be received while the PO is Pending or Arriving; completion is automatic after all lines arrive")
  }

  if (po.Category === "unified" || payload.POItemSupplierId != null) {
    const itemSupplierId = normalizeId(payload.POItemSupplierId ?? payload.PoTyresSupplierID, "POItemSupplierId")
    const allocation = poItemSuppliersRepo.getById(itemSupplierId)
    if (!allocation) throw new Error("PO supplier allocation not found")
    if (Number(allocation.IsApproved) !== 1) throw new Error("Only approved supplier allocations can receive goods")

    const poItem = poItemsRepo.getById(allocation.POItemId)
    if (!poItem || Number(poItem.POId) !== poId) throw new Error("Supplier allocation does not belong to this PO")
    if (poItem.StatusCode !== STATUS_CODES.ARRIVING) throw new Error("The PO item line must be Arriving before goods can be received")

    const location = poItemAllocationsRepo.getByPOAndItemId(poId, poItem.Id)
    if (!location) throw new Error("Allocate a storage location to this PO item before posting its GRN")

    const trackBatch = Number(poItem.TrackBatch) === 1
    const trackExpiry = Number(poItem.TrackExpiry) === 1
    const isTyreType = String(poItem.ProductTypeCode || "").toUpperCase() === "TYRE"

    let batches = []
    let receivedQty = 0
    let acceptedQty = 0

    if (Array.isArray(payload.Batches) && payload.Batches.length > 0) {
      batches = payload.Batches.map((batch, index) => {
        const bReceived = normalizeQty(batch.ReceivedQty, `Batches[${index}].ReceivedQty`, false)
        const bAccepted = normalizeQty(batch.AcceptedQty, `Batches[${index}].AcceptedQty`)
        if (bAccepted > bReceived) {
          throw new Error(`Batches[${index}].AcceptedQty cannot exceed its received quantity`)
        }
        const dotOrSerial = batch.DotOrSerial ?? batch.DOT ?? batch.BatchCode ?? null
        const trimmedDotOrSerial = dotOrSerial !== null && dotOrSerial !== undefined ? String(dotOrSerial).trim() || null : null
        if (isTyreType && trimmedDotOrSerial && (!/^\d{4}$/.test(trimmedDotOrSerial) || Number(trimmedDotOrSerial.slice(0, 2)) < 1 || Number(trimmedDotOrSerial.slice(0, 2)) > 53)) {
          throw new Error(`Batches[${index}].DotOrSerial must be a valid WWYY code for tyres`)
        }
        const manufactureDate = batch.ManufactureDate ? normalizeReceiptDate(batch.ManufactureDate) : null
        const expiryDate = batch.ExpiryDate ? normalizeReceiptDate(batch.ExpiryDate) : null
        return {
          BatchCode: batch.BatchCode ? String(batch.BatchCode).trim() : trimmedDotOrSerial,
          DotOrSerial: trimmedDotOrSerial,
          DOT: trimmedDotOrSerial,
          ManufactureDate: manufactureDate,
          ExpiryDate: expiryDate,
          ReceivedQty: bReceived,
          AcceptedQty: bAccepted,
        }
      })
      receivedQty = batches.reduce((sum, b) => sum + b.ReceivedQty, 0)
      acceptedQty = batches.reduce((sum, b) => sum + b.AcceptedQty, 0)
    } else if (trackBatch) {
      throw new Error("Enter at least one batch row for batch-tracked products")
    } else {
      receivedQty = normalizeQty(payload.ReceivedQty ?? payload.DispatchedQty ?? 0, "ReceivedQty", false)
      acceptedQty = payload.AcceptedQty != null ? normalizeQty(payload.AcceptedQty, "AcceptedQty") : receivedQty
      if (acceptedQty > receivedQty) throw new Error("AcceptedQty cannot exceed ReceivedQty")
    }

    const rejectedQty = receivedQty - acceptedQty
    if (receivedQty <= 0) throw new Error("Received quantity must be greater than zero")
    if (damagedQty > rejectedQty) throw new Error("Damaged quantity cannot exceed the rejected quantity")

    const shortageQty = Math.max(dispatchedQty - receivedQty, 0)
    const overReceiptQty = Math.max(receivedQty - dispatchedQty, 0)
    const discrepancyReason = String(payload.DiscrepancyReason ?? "").trim() || null
    if ((shortageQty > 0 || overReceiptQty > 0 || damagedQty > 0) && !discrepancyReason) {
      throw new Error("Add a discrepancy reason for shortages, over-receipts, or damaged goods")
    }

    const allocationReceivedToDate = goodsReceiptRepo.getPostedReceivedQtyByPOItemSupplierId(itemSupplierId)
    const acceptedForLineBeforeReceipt = goodsReceiptRepo.getPostedAcceptedQtyByPOItemId(poItem.Id)
    const effectiveUnitCost = Number(allocation.UnitCost ?? poItem.UnitPrice ?? 0) * (1 - Number(poItem.DiscountPercent || 0) / 100)

    return db.transaction(() => {
      const receipt = goodsReceiptRepo.createGoodsReceipt({
        POID: poId,
        SupplierID: allocation.SupplierId,
        ReceiptDate: receiptDate,
        DeliveryNoteNumber: String(payload.DeliveryNoteNumber ?? "").trim() || null,
        CreatedBy: resolveCreatedBy(ctx),
      })

      const lineId = goodsReceiptRepo.createGoodsReceiptLine({
        GoodsReceiptID: receipt.ID,
        POItemId: poItem.Id,
        POItemSupplierId: itemSupplierId,
        ProductId: poItem.ProductId,
        LocationID: location.LocationId,
        DispatchedQty: dispatchedQty,
        ReceivedQty: receivedQty,
        AcceptedQty: acceptedQty,
        DamagedQty: damagedQty,
        ShortageQty: shortageQty,
        OverReceiptQty: overReceiptQty,
        DiscrepancyReason: discrepancyReason,
      })

      for (const batch of batches) {
        goodsReceiptRepo.createGoodsReceiptBatch({
          GoodsReceiptLineID: lineId,
          DOT: batch.DOT,
          BatchCode: batch.BatchCode,
          DotOrSerial: batch.DotOrSerial,
          ManufactureDate: batch.ManufactureDate,
          ExpiryDate: batch.ExpiryDate,
          ReceivedQty: batch.ReceivedQty,
          AcceptedQty: batch.AcceptedQty,
        })
      }

      if (acceptedQty > 0) {
        if (batches.length > 0) {
          for (const batch of batches) {
            if (batch.AcceptedQty <= 0) continue
            productStorageService.stockIn({
              productId: poItem.ProductId,
              locationId: location.LocationId,
              quantity: batch.AcceptedQty,
              batchCode: batch.BatchCode || `GRN-${String(receipt.ID).padStart(4, "0")}`,
              dotOrSerial: batch.DotOrSerial,
              manufactureDate: trackExpiry ? batch.ManufactureDate : batch.ManufactureDate,
              expiryDate: trackExpiry ? batch.ExpiryDate : batch.ExpiryDate,
              unitCost: effectiveUnitCost,
            })
          }
        } else {
          productStorageService.stockIn({
            productId: poItem.ProductId,
            locationId: location.LocationId,
            quantity: acceptedQty,
            unitCost: effectiveUnitCost,
          })
        }

        productSupplierRepo.upsertLastCostPrice(poItem.ProductId, allocation.SupplierId, effectiveUnitCost)

        if (po.SoID) {
          poService.allocateArrivedUnifiedStockToSo(po.SoID, poId, poItem.ProductId)
        }
      }

      const receivedForAllocation = allocationReceivedToDate + receivedQty
      if (receivedForAllocation >= Number(allocation.Qty) && !allocation.ActualDeliveryDate) {
        poItemSuppliersRepo.setActualDeliveryDate(itemSupplierId, localToday())
      }

      const acceptedForLine = acceptedForLineBeforeReceipt + acceptedQty
      if (acceptedForLine >= Number(poItem.Qty)) {
        const arrivedStatusId = getStatusIdByCode(STATUS_CODES.ARRIVED)
        if (arrivedStatusId) {
          poItemsRepo.updateStatus(poItem.Id, arrivedStatusId)
        }
      }

      poService.completePOWhenAllTyreLinesArrived(poId, ctx)
      poAuditLogService.recordPOAction({
        action: AUDIT_ACTIONS.CREATE,
        poId,
        eventData: {
          goodsReceiptId: receipt.ID,
          grnNumber: receipt.GRNNumber,
          poItemId: poItem.Id,
          poItemSupplierId: itemSupplierId,
          productId: poItem.ProductId,
          receivedQty,
          acceptedQty,
          damagedQty,
          shortageQty,
          overReceiptQty,
        },
        before: null,
        after: { ...receipt, GoodsReceiptLineID: lineId },
        ctx,
      })

      return { ...receipt, GoodsReceiptLineID: lineId, ReceivedQty: receivedQty, AcceptedQty: acceptedQty }
    })()
  }

  const allocationId = normalizeId(payload.PoBatterySupplierID || payload.PoTyresSupplierID, "Supplier Allocation ID")

  const isBattery = po.Category === "battery"
  let receivedQty = 0
  let acceptedQty = 0
  let batches = []

  if (isBattery) {
    if (Array.isArray(payload.Batches) && payload.Batches.length > 0) {
      batches = normalizeBatches(payload.Batches, true)
    }
    if (payload.ReceivedQty != null) {
      receivedQty = normalizeQty(payload.ReceivedQty, "ReceivedQty")
    } else if (batches.length > 0) {
      receivedQty = batches.reduce((sum, batch) => sum + batch.ReceivedQty, 0)
    } else {
      receivedQty = normalizeQty(payload.DispatchedQty ?? 0, "ReceivedQty")
    }

    if (payload.AcceptedQty != null) {
      acceptedQty = normalizeQty(payload.AcceptedQty, "AcceptedQty")
    } else if (batches.length > 0) {
      acceptedQty = batches.reduce((sum, batch) => sum + batch.AcceptedQty, 0)
    } else {
      acceptedQty = receivedQty
    }
  } else {
    batches = normalizeBatches(payload.Batches, false)
    receivedQty = batches.reduce((sum, batch) => sum + batch.ReceivedQty, 0)
    acceptedQty = batches.reduce((sum, batch) => sum + batch.AcceptedQty, 0)
  }
  const rejectedQty = receivedQty - acceptedQty

  if (receivedQty <= 0) throw new Error("Received quantity must be greater than zero")
  if (damagedQty > rejectedQty) throw new Error("Damaged quantity cannot exceed the rejected quantity")

  const shortageQty = Math.max(dispatchedQty - receivedQty, 0)
  const overReceiptQty = Math.max(receivedQty - dispatchedQty, 0)
  const discrepancyReason = String(payload.DiscrepancyReason ?? "").trim() || null

  if ((shortageQty > 0 || overReceiptQty > 0 || damagedQty > 0) && !discrepancyReason) {
    throw new Error(`Add a discrepancy reason for shortages, over-receipts, or damaged ${isBattery ? "batteries" : "tyres"}`)
  }

  if (isBattery) {
    const allocation = poBatterySuppliersRepo.getPoBatterySupplierById(allocationId)
    if (!allocation) throw new Error("PO supplier allocation not found")
    if (Number(allocation.IsApproved) !== 1) throw new Error("Only approved supplier allocations can receive goods")

    const poBattery = poBatteriesRepo.getPoBatteryById(allocation.PoBatteriesID)
    if (!poBattery || Number(poBattery.POID) !== poId) throw new Error("Supplier allocation does not belong to this PO")
    if (poBattery.StatusCode !== STATUS_CODES.ARRIVING) throw new Error("The PO battery line must be Arriving before goods can be received")

    const location = poBatteryAllocationsRepo.getAllocationForPOAndBatteryID(poId, poBattery.ID)
    if (!location) throw new Error("Allocate a storage location to this battery line before posting its GRN")

    const allocationReceivedToDate = goodsReceiptRepo.getGoodsReceiptsByPoId(poId)
      .filter((receiptLine) => Number(receiptLine.PoBatterySupplierID || receiptLine.PoTyresSupplierID) === allocationId)
      .reduce((total, receiptLine) => total + Number(receiptLine.ReceivedQty), 0)
    const acceptedForLineBeforeReceipt = goodsReceiptRepo.getPostedAcceptedQtyByPoBatteriesId(poBattery.ID)

    return db.transaction(() => {
      const receipt = goodsReceiptRepo.createGoodsReceipt({
        POID: poId,
        SupplierID: allocation.SupplierID,
        ReceiptDate: receiptDate,
        DeliveryNoteNumber: String(payload.DeliveryNoteNumber ?? "").trim() || null,
        CreatedBy: resolveCreatedBy(ctx),
      })
      const lineId = goodsReceiptRepo.createGoodsReceiptLine({
        GoodsReceiptID: receipt.ID,
        PoBatteriesID: poBattery.ID,
        PoBatterySupplierID: allocationId,
        LocationID: location.LocationId,
        DispatchedQty: dispatchedQty,
        ReceivedQty: receivedQty,
        AcceptedQty: acceptedQty,
        DamagedQty: damagedQty,
        ShortageQty: shortageQty,
        OverReceiptQty: overReceiptQty,
        DiscrepancyReason: discrepancyReason,
      })

      for (const batch of batches) {
        goodsReceiptRepo.createGoodsReceiptBatch({
          GoodsReceiptLineID: lineId,
          DOT: batch.DOT || batch.BatchCode || null,
          BatchCode: batch.BatchCode || batch.DOT || null,
          ReceivedQty: batch.ReceivedQty,
          AcceptedQty: batch.AcceptedQty,
        })
      }

      const acceptedBatches = batches
        .filter((batch) => batch.AcceptedQty > 0)
        .map((batch) => ({
          BatchCode: batch.BatchCode || batch.DOT || `BAT-LOT-${String(receipt.ID).padStart(4, "0")}`,
          Qty: batch.AcceptedQty,
        }))

      if (acceptedQty > 0) {
        batteryStorageManagerService.addArrivedPOToStorage(poBattery.BatteryID, location.LocationId, acceptedQty, {
          orderId: poId,
          batches: acceptedBatches,
          ctx,
        })
      }

      const receivedForAllocation = allocationReceivedToDate + receivedQty
      if (receivedForAllocation >= Number(allocation.Qty) && !allocation.ActualDeliveryDate) {
        const localNow = new Date()
        const actualDate = [localNow.getFullYear(), String(localNow.getMonth() + 1).padStart(2, "0"), String(localNow.getDate()).padStart(2, "0")].join("-")
        poBatterySuppliersRepo.updateActualDeliveryDate(allocationId, actualDate)
      }

      const acceptedForLine = acceptedForLineBeforeReceipt + acceptedQty
      const currentPoBattery = poBatteriesRepo.getPoBatteryById(poBattery.ID)
      if (acceptedForLine >= Number(poBattery.Qty) && currentPoBattery?.StatusCode === STATUS_CODES.ARRIVING) {
        const arrivedStatusId = getStatusIdByCode(STATUS_CODES.ARRIVED)
        if (arrivedStatusId) {
          poBatteriesRepo.updateStatus(poBattery.ID, arrivedStatusId)
        }
      }

      poService.completePOWhenAllTyreLinesArrived(poId, ctx)
      poAuditLogService.recordPOAction({
        action: AUDIT_ACTIONS.CREATE,
        poId,
        eventData: {
          goodsReceiptId: receipt.ID,
          grnNumber: receipt.GRNNumber,
          poBatteriesId: poBattery.ID,
          supplierAllocationId: allocationId,
          receivedQty,
          acceptedQty,
          damagedQty,
          shortageQty,
          overReceiptQty,
        },
        before: null,
        after: { ...receipt, GoodsReceiptLineID: lineId },
        ctx,
      })

      return { ...receipt, GoodsReceiptLineID: lineId, ReceivedQty: receivedQty, AcceptedQty: acceptedQty }
    })()
  }

  // Tyre PO logic
  const allocation = poTyresSuppliersRepo.getPoTyresSupplierById(allocationId)
  if (!allocation) throw new Error("PO supplier allocation not found")
  if (Number(allocation.IsApproved) !== 1) throw new Error("Only approved supplier allocations can receive goods")

  const poTyre = poTyresRepo.getPoTyreById(allocation.PoTyresID)
  if (!poTyre || Number(poTyre.POID) !== poId) throw new Error("Supplier allocation does not belong to this PO")
  if (poTyre.StatusCode !== STATUS_CODES.ARRIVING) throw new Error("The PO tyre line must be Arriving before goods can be received")

  const location = poTyreAllocationsRepo.getAllocationForPOAndTyreID(poId, poTyre.ID)
  if (!location) throw new Error("Allocate a storage location to this tyre line before posting its GRN")

  const allocationReceivedToDate = goodsReceiptRepo.getGoodsReceiptsByPoId(poId)
    .filter((receiptLine) => Number(receiptLine.PoTyresSupplierID) === allocationId)
    .reduce((total, receiptLine) => total + Number(receiptLine.ReceivedQty), 0)
  const acceptedForLineBeforeReceipt = goodsReceiptRepo.getPostedAcceptedQtyByPoTyresId(poTyre.ID)

  return db.transaction(() => {
    const receipt = goodsReceiptRepo.createGoodsReceipt({
      POID: poId,
      SupplierID: allocation.SupplierID,
      ReceiptDate: receiptDate,
      DeliveryNoteNumber: String(payload.DeliveryNoteNumber ?? "").trim() || null,
      CreatedBy: resolveCreatedBy(ctx),
    })
    const lineId = goodsReceiptRepo.createGoodsReceiptLine({
      GoodsReceiptID: receipt.ID,
      PoTyresID: poTyre.ID,
      PoTyresSupplierID: allocationId,
      LocationID: location.LocationId,
      DispatchedQty: dispatchedQty,
      ReceivedQty: receivedQty,
      AcceptedQty: acceptedQty,
      DamagedQty: damagedQty,
      ShortageQty: shortageQty,
      OverReceiptQty: overReceiptQty,
      DiscrepancyReason: discrepancyReason,
    })

    for (const batch of batches) {
      goodsReceiptRepo.createGoodsReceiptBatch({ GoodsReceiptLineID: lineId, ...batch })
    }

    const acceptedBatches = batches
      .filter((batch) => batch.AcceptedQty > 0)
      .map((batch) => ({ DOT: batch.DOT, Qty: batch.AcceptedQty }))

    if (acceptedQty > 0) {
      storageManagerService.addArrivedPOToStorage(poTyre.TyreID, location.LocationId, acceptedQty, {
        orderId: poId,
        batches: acceptedBatches,
        ctx,
      })

      // If this PO was created for a Sales Order, immediately reserve the arrived stock
      // for the order so it is ready for customer collection, and reduce the remaining "to order" need.
      if (po.SoID) {
        poService.allocateArrivedStockToSo(po.SoID, poId, poTyre.TyreID)
      }
    }

    const receivedForAllocation = allocationReceivedToDate + receivedQty
    if (receivedForAllocation >= Number(allocation.Qty) && !allocation.ActualDeliveryDate) {
      const localNow = new Date()
      const actualDate = [localNow.getFullYear(), String(localNow.getMonth() + 1).padStart(2, "0"), String(localNow.getDate()).padStart(2, "0")].join("-")
      poTyresSuppliersRepo.setActualDeliveryDateById(allocationId, actualDate)
    }

    const acceptedForLine = acceptedForLineBeforeReceipt + acceptedQty
    const currentPoTyre = poTyresRepo.getPoTyreById(poTyre.ID)
    if (acceptedForLine >= Number(poTyre.Qty) && currentPoTyre?.StatusCode === STATUS_CODES.ARRIVING) {
      poTyresService.updatePoTyreStatus(poTyre.ID, STATUS_CODES.ARRIVED)
    }

    poService.completePOWhenAllTyreLinesArrived(poId, ctx)
    poAuditLogService.recordPOAction({
      action: AUDIT_ACTIONS.CREATE,
      poId,
      eventData: {
        goodsReceiptId: receipt.ID,
        grnNumber: receipt.GRNNumber,
        poTyresId: poTyre.ID,
        supplierAllocationId: allocationId,
        receivedQty,
        acceptedQty,
        damagedQty,
        shortageQty,
        overReceiptQty,
      },
      before: null,
      after: { ...receipt, GoodsReceiptLineID: lineId },
      ctx,
    })

    return { ...receipt, GoodsReceiptLineID: lineId, ReceivedQty: receivedQty, AcceptedQty: acceptedQty }
  })()
}