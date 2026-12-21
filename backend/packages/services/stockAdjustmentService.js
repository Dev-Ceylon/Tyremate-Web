const db = require("../database/connection")
const adjRepo = require("../repositories/stockAdjustmentRepository")
const counterRepo = require("../repositories/stockDocumentCounterRepository")
const storageLocationRepo = require("../repositories/storageLocationRepository")
const batteryLocationRepo = require("../repositories/batteryLocationRepository")
const storageManagerRepo = require("../repositories/storageManagerRepository")
const storageManagerBatchRepo = require("../repositories/storageManagerBatchRepository")
const batteryStorageManagerRepo = require("../repositories/batteryStorageManagerRepository")
const batteryStorageManagerBatchRepo = require("../repositories/batteryStorageManagerBatchRepository")
const tyreRepo = require("../repositories/tyreRepository")
const batteryRepo = require("../repositories/batteryRepository")
const productRepo = require("../repositories/productRepository")
const productStorageRepo = require("../repositories/productStorageRepository")
const productStorageService = require("./productStorageService")
const { getStorageSourceId } = require("../constants/storageSourceConstants")
const {
  STOCK_ADJUSTMENT_CATEGORIES,
  STOCK_ADJUSTMENT_STATUSES,
  STOCK_ADJUSTMENT_REASON_LABELS,
  STOCK_ADJUSTMENT_DOC_PREFIX,
  isValidAdjustmentCategory,
  isValidAdjustmentReason,
} = require("../constants/stockAdjustmentConstants")

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

const localToday = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

const localNowIso = () => {
  const now = new Date()
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
  const time = [
    String(now.getHours()).padStart(2, "0"),
    String(now.getMinutes()).padStart(2, "0"),
    String(now.getSeconds()).padStart(2, "0"),
  ].join(":")
  return `${date} ${time}`
}

const actorLabel = (ctx) =>
  ctx?.user?.username || ctx?.user?.displayName || (ctx?.changedBy ? String(ctx.changedBy) : "system")

const canApproveAdjustment = (ctx) => {
  const user = ctx?.user
  if (!user) return false
  const perms = Array.isArray(user.permissions) ? user.permissions : []
  if (perms.includes("god") || perms.includes("violations.approve")) {
    return true
  }
  const roles = Array.isArray(user.roles) ? user.roles : []
  return roles.some((r) => [0, 1, 2].includes(Number(r.roleId)))
}

const normalizePositiveInt = (value, label) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a valid positive integer`)
  }
  return parsed
}

const normalizeNonNegativeInt = (value, label) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${label} must be a valid non-negative integer`)
  }
  return parsed
}

const normalizeSignedNonZeroInt = (value, label) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed === 0) {
    throw new Error(`${label} must be a non-zero whole number`)
  }
  return parsed
}

const normalizeOptionalText = (value) => {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  return trimmed.length > 0 ? trimmed : null
}

const normalizeDate = (value, fallback) => {
  if (value && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  return fallback
}

const resolveLocation = (category, locationId) => {
  const id = normalizePositiveInt(locationId, "LocationID")
  const loc =
    category === STOCK_ADJUSTMENT_CATEGORIES.BATTERY
      ? batteryLocationRepo.getBatteryLocationById(id)
      : storageLocationRepo.getStorageLocationById(id)

  if (!loc) {
    throw new Error(`Storage location not found for category ${category}`)
  }
  if (!loc.BranchId) {
    throw new Error("Storage location is not assigned to a branch")
  }
  return loc
}

const escapeCsv = (value) => {
  const str = value === null || value === undefined ? "" : String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Resolves and validates one adjustment line against live stock at `locationId`.
 * Supports:
 *  - Existing lot/batch adjustment (via BatchID or StorageManagerID) with either AdjustmentQty (+/-) or CountedQty
 *  - Positive new-lot adjustment (via TyreID or BatteryID) when adding unrecorded/found stock into a location
 */
const resolveAdjustmentLine = ({ category, locationId, line, index }) => {
  const rowLabel = `Line ${index + 1}`
  const hasExistingTarget = Boolean(line.BatchID || line.StorageManagerID)

  if (category === STOCK_ADJUSTMENT_CATEGORIES.BATTERY) {
    if (hasExistingTarget) {
      let batch = null
      let sm = null

      if (line.BatchID) {
        batch = batteryStorageManagerBatchRepo.getBatchById(
          normalizePositiveInt(line.BatchID, `${rowLabel} BatchID`),
        )
        if (!batch) throw new Error(`${rowLabel}: Battery batch not found`)
        sm = batteryStorageManagerRepo.getBatteryStorageManagerById(batch.BatteryStorageManagerID)
      } else {
        sm = batteryStorageManagerRepo.getBatteryStorageManagerById(
          normalizePositiveInt(line.StorageManagerID, `${rowLabel} StorageManagerID`),
        )
      }

      if (!sm) throw new Error(`${rowLabel}: Battery storage lot not found`)
      if (Number(sm.LocationID) !== Number(locationId)) {
        throw new Error(`${rowLabel}: Battery lot does not belong to the selected location`)
      }

      const systemBefore = batch ? Number(batch.Qty) : Number(sm.Qty)
      const adjustmentQty =
        line.CountedQty !== undefined && line.CountedQty !== null && line.CountedQty !== ""
          ? normalizeNonNegativeInt(line.CountedQty, `${rowLabel} CountedQty`) - systemBefore
          : normalizeSignedNonZeroInt(line.AdjustmentQty, `${rowLabel} AdjustmentQty`)

      if (adjustmentQty === 0) {
        throw new Error(`${rowLabel}: Counted quantity matches system quantity (no variance to adjust)`)
      }

      const systemAfter = systemBefore + adjustmentQty
      if (systemAfter < 0) {
        throw new Error(
          `${rowLabel}: Adjustment (${adjustmentQty}) would reduce stock below zero (available: ${systemBefore})`,
        )
      }

      const battery = batteryRepo.getBatteryById(sm.BatteryId)
      const unitCost = round2(battery?.PurchasedPrice ?? 0)

      return {
        TyreID: null,
        BatteryID: Number(sm.BatteryId),
        StorageManagerID: Number(sm.Id),
        BatchID: batch ? Number(batch.Id) : null,
        DOT: null,
        BatchCode: batch?.BatchCode ?? null,
        MfgDate: batch?.MfgDate ?? null,
        ExpiryDate: batch?.ExpiryDate ?? null,
        SystemQtyBefore: systemBefore,
        AdjustmentQty: adjustmentQty,
        SystemQtyAfter: systemAfter,
        UnitCost: unitCost,
        LineValueImpact: round2(adjustmentQty * unitCost),
        LineNote: normalizeOptionalText(line.LineNote),
      }
    }

    // New positive battery lot (e.g., FOUND / STOCK_TAKE surplus)
    const batteryId = normalizePositiveInt(line.BatteryID, `${rowLabel} BatteryID`)
    const battery = batteryRepo.getBatteryById(batteryId)
    if (!battery) throw new Error(`${rowLabel}: Battery not found`)

    const adjustmentQty =
      line.CountedQty !== undefined && line.CountedQty !== null && line.CountedQty !== ""
        ? normalizePositiveInt(line.CountedQty, `${rowLabel} CountedQty`)
        : normalizePositiveInt(line.AdjustmentQty, `${rowLabel} AdjustmentQty`)

    const unitCost = round2(battery.PurchasedPrice ?? 0)
    return {
      TyreID: null,
      BatteryID: batteryId,
      StorageManagerID: null,
      BatchID: null,
      DOT: null,
      BatchCode: normalizeOptionalText(line.BatchCode),
      MfgDate: normalizeOptionalText(line.MfgDate),
      ExpiryDate: normalizeOptionalText(line.ExpiryDate),
      SystemQtyBefore: 0,
      AdjustmentQty: adjustmentQty,
      SystemQtyAfter: adjustmentQty,
      UnitCost: unitCost,
      LineValueImpact: round2(adjustmentQty * unitCost),
      LineNote: normalizeOptionalText(line.LineNote),
    }
  }

  // Tyre
  if (hasExistingTarget) {
    let batch = null
    let sm = null

    if (line.BatchID) {
      batch = storageManagerBatchRepo.getBatchById(
        normalizePositiveInt(line.BatchID, `${rowLabel} BatchID`),
      )
      if (!batch) throw new Error(`${rowLabel}: Tyre batch not found`)
      sm = storageManagerRepo.getStorageManagerById(batch.StorageManagerID)
    } else {
      sm = storageManagerRepo.getStorageManagerById(
        normalizePositiveInt(line.StorageManagerID, `${rowLabel} StorageManagerID`),
      )
    }

    if (!sm) throw new Error(`${rowLabel}: Tyre storage lot not found`)
    if (Number(sm.LocationID) !== Number(locationId)) {
      throw new Error(`${rowLabel}: Tyre lot does not belong to the selected location`)
    }

    const systemBefore = batch ? Number(batch.Qty) : Number(sm.Qty)
    const adjustmentQty =
      line.CountedQty !== undefined && line.CountedQty !== null && line.CountedQty !== ""
        ? normalizeNonNegativeInt(line.CountedQty, `${rowLabel} CountedQty`) - systemBefore
        : normalizeSignedNonZeroInt(line.AdjustmentQty, `${rowLabel} AdjustmentQty`)

    if (adjustmentQty === 0) {
      throw new Error(`${rowLabel}: Counted quantity matches system quantity (no variance to adjust)`)
    }

    const systemAfter = systemBefore + adjustmentQty
    if (systemAfter < 0) {
      throw new Error(
        `${rowLabel}: Adjustment (${adjustmentQty}) would reduce stock below zero (available: ${systemBefore})`,
      )
    }

    const tyre = tyreRepo.getTyreById(sm.TyreId)
    const unitCost = round2(tyre?.PurchasedPrice ?? 0)

    return {
      TyreID: Number(sm.TyreId),
      BatteryID: null,
      StorageManagerID: Number(sm.Id),
      BatchID: batch ? Number(batch.Id) : null,
      DOT: batch?.DOT ?? null,
      BatchCode: null,
      MfgDate: null,
      ExpiryDate: null,
      SystemQtyBefore: systemBefore,
      AdjustmentQty: adjustmentQty,
      SystemQtyAfter: systemAfter,
      UnitCost: unitCost,
      LineValueImpact: round2(adjustmentQty * unitCost),
      LineNote: normalizeOptionalText(line.LineNote),
    }
  }

  // New positive tyre lot
  const tyreId = normalizePositiveInt(line.TyreID, `${rowLabel} TyreID`)
  const tyre = tyreRepo.getTyreById(tyreId)
  if (!tyre) throw new Error(`${rowLabel}: Tyre not found`)

  const adjustmentQty =
    line.CountedQty !== undefined && line.CountedQty !== null && line.CountedQty !== ""
      ? normalizePositiveInt(line.CountedQty, `${rowLabel} CountedQty`)
      : normalizePositiveInt(line.AdjustmentQty, `${rowLabel} AdjustmentQty`)

  const unitCost = round2(tyre.PurchasedPrice ?? 0)
  return {
    TyreID: tyreId,
    BatteryID: null,
    StorageManagerID: null,
    BatchID: null,
    DOT: normalizeOptionalText(line.DOT),
    BatchCode: null,
    MfgDate: null,
    ExpiryDate: null,
    SystemQtyBefore: 0,
    AdjustmentQty: adjustmentQty,
    SystemQtyAfter: adjustmentQty,
    UnitCost: unitCost,
    LineValueImpact: round2(adjustmentQty * unitCost),
    LineNote: normalizeOptionalText(line.LineNote),
  }
}

/**
 * Applies an approved StockAdjustment's lines atomically against live Tyre/Battery storage.
 * Re-validates live quantities at approval time to prevent negative stock from concurrent sales.
 * Must run inside an active transaction.
 */
const applyAdjustmentLinesInTx = (adjustment, actor) => {
  const adjustmentSourceTypeId = getStorageSourceId("ADJUSTMENT")

  for (const line of adjustment.Lines) {
    const delta = Number(line.AdjustmentQty)

    if (line.ProductId) {
      const existingStorage = productStorageRepo.getByProductAndLocation(line.ProductId, adjustment.LocationID)
      const liveBefore = Number(existingStorage?.Quantity || 0)
      if (delta > 0) {
        const res = productStorageService.stockIn({
          productId: line.ProductId,
          locationId: adjustment.LocationID,
          quantity: delta,
          batchCode: line.BatchCode ?? null,
          dotOrSerial: line.DotOrSerial ?? line.DOT ?? null,
          manufactureDate: line.MfgDate ?? null,
          expiryDate: line.ExpiryDate ?? null,
          unitCost: line.UnitCost ?? 0,
        })
        adjRepo.updateAdjustmentLineApplied(line.ID, {
          productStorageId: res.storage.Id,
          productBatchId: res.batch ? res.batch.Id : null,
          systemQtyBefore: liveBefore,
          systemQtyAfter: res.storage.Quantity,
        })
      } else {
        const res = productStorageService.stockOut({
          productId: line.ProductId,
          locationId: adjustment.LocationID,
          quantity: Math.abs(delta),
          batchId: line.ProductBatchId ?? null,
        })
        adjRepo.updateAdjustmentLineApplied(line.ID, {
          productStorageId: res.storage.Id,
          productBatchId: line.ProductBatchId ?? null,
          systemQtyBefore: liveBefore,
          systemQtyAfter: res.storage.Quantity,
        })
      }
      continue
    }

    if (adjustment.Category === STOCK_ADJUSTMENT_CATEGORIES.BATTERY) {
      if (line.StorageManagerID) {
        const sm = batteryStorageManagerRepo.getBatteryStorageManagerById(line.StorageManagerID)
        if (!sm) {
          throw new Error(`Battery storage lot #${line.StorageManagerID} no longer exists`)
        }

        let liveBefore = Number(sm.Qty)
        if (line.BatchID) {
          const batch = batteryStorageManagerBatchRepo.getBatchById(line.BatchID)
          if (!batch) throw new Error(`Battery batch #${line.BatchID} no longer exists`)
          liveBefore = Number(batch.Qty)
          if (liveBefore + delta < 0) {
            throw new Error(
              `Insufficient live batch stock (${line.BatchCode || `#${line.BatchID}`}): available ${liveBefore}, adjustment ${delta}`,
            )
          }
          batteryStorageManagerBatchRepo.updateBatteryStorageManagerBatch(batch.Id, {
            Qty: liveBefore + delta,
          })
        }

        if (Number(sm.Qty) + delta < 0) {
          throw new Error(
            `Insufficient live lot stock (#${sm.Id}): available ${sm.Qty}, adjustment ${delta}`,
          )
        }
        batteryStorageManagerRepo.updateBatteryStorageManager(sm.Id, {
          BatteryId: sm.BatteryId,
          LocationID: sm.LocationID,
          Qty: Number(sm.Qty) + delta,
        })

        adjRepo.updateAdjustmentLineApplied(line.ID, {
          storageManagerId: sm.Id,
          batchId: line.BatchID ?? null,
          systemQtyBefore: liveBefore,
          systemQtyAfter: liveBefore + delta,
        })
      } else {
        if (delta <= 0) {
          throw new Error(`Cannot apply negative adjustment (${delta}) without an existing battery lot`)
        }
        const createdSm = batteryStorageManagerRepo.createBatteryStorageManager({
          BatteryId: line.BatteryID,
          LocationID: adjustment.LocationID,
          Qty: delta,
          OrderID: null,
          SourceTypeId: adjustmentSourceTypeId,
          SourceId: adjustment.ID,
          CreatedBy: actor,
        })
        let createdBatch = null
        if (line.BatchCode || line.MfgDate || line.ExpiryDate) {
          createdBatch = batteryStorageManagerBatchRepo.createBatteryStorageManagerBatch({
            BatteryStorageManagerID: createdSm.Id,
            BatchCode: line.BatchCode ?? null,
            MfgDate: line.MfgDate ?? null,
            ExpiryDate: line.ExpiryDate ?? null,
            Qty: delta,
            CreatedBy: actor,
          })
        }
        adjRepo.updateAdjustmentLineApplied(line.ID, {
          storageManagerId: createdSm.Id,
          batchId: createdBatch ? createdBatch.Id : null,
          systemQtyBefore: 0,
          systemQtyAfter: delta,
        })
      }
      continue
    }

    // Tyre
    if (line.StorageManagerID) {
      const sm = storageManagerRepo.getStorageManagerById(line.StorageManagerID)
      if (!sm) {
        throw new Error(`Tyre storage lot #${line.StorageManagerID} no longer exists`)
      }

      let liveBefore = Number(sm.Qty)
      if (line.BatchID) {
        const batch = storageManagerBatchRepo.getBatchById(line.BatchID)
        if (!batch) throw new Error(`Tyre batch #${line.BatchID} no longer exists`)
        liveBefore = Number(batch.Qty)
        if (liveBefore + delta < 0) {
          throw new Error(
            `Insufficient live DOT batch stock (${line.DOT || `#${line.BatchID}`}): available ${liveBefore}, adjustment ${delta}`,
          )
        }
        storageManagerBatchRepo.updateStorageManagerBatch(batch.Id, {
          Qty: liveBefore + delta,
        })
      }

      if (Number(sm.Qty) + delta < 0) {
        throw new Error(
          `Insufficient live lot stock (#${sm.Id}): available ${sm.Qty}, adjustment ${delta}`,
        )
      }
      storageManagerRepo.updateStorageManager(sm.Id, {
        TyreId: sm.TyreId,
        LocationID: sm.LocationID,
        Qty: Number(sm.Qty) + delta,
      })

      adjRepo.updateAdjustmentLineApplied(line.ID, {
        storageManagerId: sm.Id,
        batchId: line.BatchID ?? null,
        systemQtyBefore: liveBefore,
        systemQtyAfter: liveBefore + delta,
      })
    } else {
      if (delta <= 0) {
        throw new Error(`Cannot apply negative adjustment (${delta}) without an existing tyre lot`)
      }
      const createdSm = storageManagerRepo.createStorageManager({
        TyreId: line.TyreID,
        LocationID: adjustment.LocationID,
        Qty: delta,
        OrderID: null,
        SourceTypeId: adjustmentSourceTypeId,
        SourceId: adjustment.ID,
        CreatedBy: actor,
      })
      let createdBatch = null
      if (line.DOT) {
        createdBatch = storageManagerBatchRepo.createStorageManagerBatch({
          StorageManagerID: createdSm.Id,
          DOT: line.DOT,
          Qty: delta,
          CreatedBy: actor,
        })
      }
      adjRepo.updateAdjustmentLineApplied(line.ID, {
        storageManagerId: createdSm.Id,
        batchId: createdBatch ? createdBatch.Id : null,
        systemQtyBefore: 0,
        systemQtyAfter: delta,
      })
    }
  }
}

exports.getAdjustments = (filters = {}) => {
  return adjRepo.getAdjustments(filters)
}

exports.getAdjustmentById = (id) => {
  const adjustmentId = normalizePositiveInt(id, "Adjustment ID")
  const adjustment = adjRepo.getAdjustmentById(adjustmentId)
  if (!adjustment) throw new Error("Stock adjustment not found")
  return adjustment
}

exports.getAdjustmentSummary = (filters = {}) => {
  return adjRepo.getAdjustmentSummary(filters)
}

/**
 * Creates a new Stock Adjustment entry in PENDING status (or APPROVED immediately when
 * `autoApprove: true` is passed by an authorized Manager/Admin/Super Admin).
 */
exports.createUnifiedAdjustment = (payload = {}, ctx) => {
  const reasonCode = String(payload.ReasonCode || "").trim().toUpperCase()
  if (!isValidAdjustmentReason(reasonCode)) {
    throw new Error("A valid adjustment reason code is required")
  }
  const notes = normalizeOptionalText(payload.Notes)
  if (!notes || notes.length < 3) {
    throw new Error("Adjustment notes / explanation (at least 3 characters) is required")
  }
  const autoApprove = payload.autoApprove === true
  if (autoApprove && !canApproveAdjustment(ctx)) {
    throw new Error("You do not have permission to auto-approve stock adjustments (violations.approve)")
  }
  const locationId = normalizePositiveInt(payload.LocationID, "LocationID")
  const loc = storageLocationRepo.getStorageLocationById(locationId)
  if (!loc) throw new Error("Storage location not found")

  const rawLines = Array.isArray(payload.Lines) ? payload.Lines : []
  if (rawLines.length === 0) throw new Error("At least one adjustment line is required")

  const productIds = rawLines.map((l) => Number(l.ProductId)).filter((id) => Number.isInteger(id) && id > 0)
  const products = productRepo.getByIds(productIds)
  const productMap = new Map(products.map((p) => [p.Id, p]))

  const adjustmentDate = normalizeDate(payload.AdjustmentDate, localToday())
  const year = Number(adjustmentDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const resolvedLines = rawLines.map((line, index) => {
      const productId = normalizePositiveInt(line.ProductId, `Line ${index + 1} ProductId`)
      const product = productMap.get(productId)
      if (!product) throw new Error(`Line ${index + 1}: Product #${productId} not found`)
      const adjustmentQty = normalizeSignedNonZeroInt(line.AdjustmentQty, `Line ${index + 1} AdjustmentQty`)
      const existingStorage = productStorageRepo.getByProductAndLocation(productId, loc.Id)
      const beforeQty = Number(existingStorage?.Quantity || 0)
      if (beforeQty + adjustmentQty < 0) {
        throw new Error(`Line ${index + 1}: Cannot reduce stock below 0 (on hand: ${beforeQty}, delta: ${adjustmentQty})`)
      }
      const unitCost = round2(line.UnitCost ?? product.CostPrice ?? 0)
      return {
        ProductId: productId,
        ProductStorageId: existingStorage?.Id ?? null,
        ProductBatchId: line.ProductBatchId ? Number(line.ProductBatchId) : null,
        DotOrSerial: normalizeOptionalText(line.DotOrSerial),
        BatchCode: normalizeOptionalText(line.BatchCode),
        MfgDate: normalizeOptionalText(line.MfgDate),
        ExpiryDate: normalizeOptionalText(line.ExpiryDate),
        SystemQtyBefore: beforeQty,
        AdjustmentQty: adjustmentQty,
        SystemQtyAfter: beforeQty + adjustmentQty,
        UnitCost: unitCost,
        LineValueImpact: round2(adjustmentQty * unitCost),
        LineNote: normalizeOptionalText(line.LineNote),
      }
    })

    const totalValueImpact = round2(resolvedLines.reduce((sum, l) => sum + Number(l.LineValueImpact || 0), 0))
    const adjustmentNo = counterRepo.nextDocumentNumber(STOCK_ADJUSTMENT_DOC_PREFIX, year)
    const adjustmentId = adjRepo.createAdjustment({
      AdjustmentNo: adjustmentNo,
      Category: STOCK_ADJUSTMENT_CATEGORIES.TYRE,
      ProductTypeId: payload.ProductTypeId ? Number(payload.ProductTypeId) : null,
      BranchID: loc.BranchId,
      LocationID: loc.Id,
      ReasonCode: reasonCode,
      Status: STOCK_ADJUSTMENT_STATUSES.PENDING,
      AdjustmentDate: adjustmentDate,
      ReferenceNo: normalizeOptionalText(payload.ReferenceNo),
      Notes: notes,
      TotalValueImpact: totalValueImpact,
      RequestedBy: actor,
    })

    for (const line of resolvedLines) {
      adjRepo.createAdjustmentLine({ AdjustmentID: adjustmentId, ...line })
    }

    if (autoApprove) {
      const created = adjRepo.getAdjustmentById(adjustmentId)
      applyAdjustmentLinesInTx(created, actor)
      adjRepo.markAdjustmentApproved(adjustmentId, {
        approvedBy: actor,
        approvedAt: localNowIso(),
        reviewNote: "Auto-approved on creation",
      })
    }

    return adjustmentId
  })

  const id = tx()
  return adjRepo.getAdjustmentById(id)
}

exports.createAdjustment = (payload = {}, ctx) => {
  const category = String(payload.Category || STOCK_ADJUSTMENT_CATEGORIES.TYRE).toLowerCase()
  if (!isValidAdjustmentCategory(category)) {
    throw new Error("Category must be 'tyre' or 'battery'")
  }

  const reasonCode = String(payload.ReasonCode || "").trim().toUpperCase()
  if (!isValidAdjustmentReason(reasonCode)) {
    throw new Error("A valid adjustment reason code is required")
  }

  const notes = normalizeOptionalText(payload.Notes)
  if (!notes || notes.length < 3) {
    throw new Error("Adjustment notes / explanation (at least 3 characters) is required")
  }

  const autoApprove = payload.autoApprove === true
  if (autoApprove && !canApproveAdjustment(ctx)) {
    throw new Error(
      "You do not have permission to auto-approve stock adjustments (violations.approve)",
    )
  }

  const loc = resolveLocation(category, payload.LocationID)
  const rawLines = Array.isArray(payload.Lines) ? payload.Lines : []
  if (rawLines.length === 0) {
    throw new Error("At least one adjustment line is required")
  }

  // Prevent duplicate existing lot/batch lines in the same adjustment
  const seenTargets = new Set()
  for (let i = 0; i < rawLines.length; i += 1) {
    const l = rawLines[i]
    if (l.BatchID || l.StorageManagerID) {
      const key = l.BatchID ? `batch:${l.BatchID}` : `sm:${l.StorageManagerID}`
      if (seenTargets.has(key)) {
        throw new Error(`Line ${i + 1}: Duplicate storage lot/batch in the same adjustment`)
      }
      seenTargets.add(key)
    }
  }

  const adjustmentDate = normalizeDate(payload.AdjustmentDate, localToday())
  const year = Number(adjustmentDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const resolvedLines = rawLines.map((line, index) =>
      resolveAdjustmentLine({
        category,
        locationId: loc.Id,
        line,
        index,
      }),
    )

    const totalValueImpact = round2(
      resolvedLines.reduce((sum, l) => sum + l.LineValueImpact, 0),
    )

    const adjustmentNo = counterRepo.nextDocumentNumber(STOCK_ADJUSTMENT_DOC_PREFIX, year)
    const adjustmentId = adjRepo.createAdjustment({
      AdjustmentNo: adjustmentNo,
      Category: category,
      BranchID: Number(loc.BranchId),
      LocationID: Number(loc.Id),
      ReasonCode: reasonCode,
      Status: STOCK_ADJUSTMENT_STATUSES.PENDING,
      AdjustmentDate: adjustmentDate,
      ReferenceNo: normalizeOptionalText(payload.ReferenceNo),
      Notes: notes,
      TotalValueImpact: totalValueImpact,
      RequestedBy: actor,
    })

    for (const resolved of resolvedLines) {
      adjRepo.createAdjustmentLine({
        AdjustmentID: adjustmentId,
        ...resolved,
      })
    }

    if (autoApprove) {
      const created = adjRepo.getAdjustmentById(adjustmentId)
      applyAdjustmentLinesInTx(created, actor)
      adjRepo.markAdjustmentApproved(adjustmentId, {
        approvedBy: actor,
        approvedAt: localNowIso(),
        reviewNote: normalizeOptionalText(payload.ReviewNote) || "Auto-approved on creation",
      })
    }

    return adjustmentId
  })

  const createdId = tx()
  return adjRepo.getAdjustmentById(createdId)
}

/**
 * Approves a PENDING stock adjustment (Manager/Admin/Super Admin only) and atomically
 * applies every line delta to live inventory.
 */
exports.approveAdjustment = (id, payload = {}, ctx) => {
  if (!canApproveAdjustment(ctx)) {
    throw new Error("You do not have permission to approve stock adjustments (violations.approve)")
  }
  const adjustmentId = normalizePositiveInt(id, "Adjustment ID")
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const adjustment = adjRepo.getAdjustmentById(adjustmentId)
    if (!adjustment) throw new Error("Stock adjustment not found")
    if (adjustment.Status !== STOCK_ADJUSTMENT_STATUSES.PENDING) {
      throw new Error(`Only PENDING adjustments can be approved (current status: ${adjustment.Status})`)
    }

    applyAdjustmentLinesInTx(adjustment, actor)
    adjRepo.markAdjustmentApproved(adjustment.ID, {
      approvedBy: actor,
      approvedAt: localNowIso(),
      reviewNote: normalizeOptionalText(payload?.reviewNote ?? payload?.ReviewNote),
    })
  })

  tx()
  return adjRepo.getAdjustmentById(adjustmentId)
}

/**
 * Rejects a PENDING stock adjustment (Manager/Admin/Super Admin only) with a mandatory
 * review note, leaving stock completely untouched.
 */
exports.rejectAdjustment = (id, payload = {}, ctx) => {
  if (!canApproveAdjustment(ctx)) {
    throw new Error("You do not have permission to reject stock adjustments (violations.approve)")
  }
  const adjustmentId = normalizePositiveInt(id, "Adjustment ID")
  const reviewNote = normalizeOptionalText(payload?.reviewNote ?? payload?.ReviewNote)
  if (!reviewNote || reviewNote.length < 3) {
    throw new Error("A rejection reason (at least 3 characters) is required")
  }

  const tx = db.transaction(() => {
    const adjustment = adjRepo.getAdjustmentById(adjustmentId)
    if (!adjustment) throw new Error("Stock adjustment not found")
    if (adjustment.Status !== STOCK_ADJUSTMENT_STATUSES.PENDING) {
      throw new Error(`Only PENDING adjustments can be rejected (current status: ${adjustment.Status})`)
    }

    adjRepo.markAdjustmentRejected(adjustment.ID, {
      approvedBy: actorLabel(ctx),
      approvedAt: localNowIso(),
      reviewNote,
    })
  })

  tx()
  return adjRepo.getAdjustmentById(adjustmentId)
}

/**
 * Exports filtered Stock Adjustments to RFC 4180 CSV.
 */
exports.exportAdjustmentsToCsv = (filters = {}) => {
  const rows = adjRepo.getAdjustments(filters)
  const lines = [
    [
      "Adjustment No",
      "Date",
      "Category",
      "Branch",
      "Location",
      "Reason Code",
      "Reason",
      "Status",
      "Lines",
      "Net Qty Delta",
      "Value Impact (LKR)",
      "Reference No",
      "Requested By",
      "Reviewed By",
      "Notes",
      "Review Note",
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const r of rows) {
    lines.push(
      [
        r.AdjustmentNo,
        r.AdjustmentDate,
        r.Category === "battery" ? "Batteries" : "Tyres",
        r.BranchName,
        r.LocationName || "",
        r.ReasonCode,
        STOCK_ADJUSTMENT_REASON_LABELS[r.ReasonCode] || r.ReasonCode,
        r.Status,
        r.LineCount,
        r.NetQtyDelta,
        round2(r.TotalValueImpact).toFixed(2),
        r.ReferenceNo || "",
        r.RequestedBy || "",
        r.ApprovedBy || "",
        r.Notes || "",
        r.ReviewNote || "",
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  return {
    filename: `stock-adjustments-${localToday()}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
