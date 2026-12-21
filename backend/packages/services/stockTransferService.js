const db = require("../database/connection")
const transferRepo = require("../repositories/stockTransferRepository")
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
  STOCK_TRANSFER_CATEGORIES,
  STOCK_TRANSFER_STATUSES,
  STOCK_TRANSFER_DOC_PREFIX,
  isValidTransferCategory,
} = require("../constants/stockTransferConstants")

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

const canApproveInventoryAction = (ctx) => {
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

const resolveLocation = (category, locationId, label) => {
  const id = normalizePositiveInt(locationId, label)
  const loc =
    category === STOCK_TRANSFER_CATEGORIES.BATTERY
      ? batteryLocationRepo.getBatteryLocationById(id)
      : storageLocationRepo.getStorageLocationById(id)

  if (!loc) {
    throw new Error(`${label} not found for category ${category}`)
  }
  if (!loc.BranchId) {
    throw new Error(`${label} is not assigned to a branch`)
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
 * Returns live transferable stock lots/batches at a specific source location
 * for either Tyres or Batteries. Handles both batched lots and unbatched legacy lots.
 */
exports.getAvailableLotsForLocation = ({ category, locationId } = {}) => {
  if (!isValidTransferCategory(category)) {
    throw new Error("Category must be 'tyre' or 'battery'")
  }
  const locId = normalizePositiveInt(locationId, "LocationID")

  if (category === STOCK_TRANSFER_CATEGORIES.BATTERY) {
    const batches = db
      .prepare(`
        SELECT
          bsmb.Id AS BatchID,
          bsmb.BatteryStorageManagerID AS StorageManagerID,
          bsm.BatteryId AS ItemID,
          bsm.LocationID,
          bsmb.BatchCode,
          bsmb.MfgDate,
          bsmb.ExpiryDate,
          bsmb.Qty AS AvailableQty,
          b.Brand,
          b.Model,
          b.Capacity,
          b.Voltage,
          COALESCE(b.PurchasedPrice, 0) AS UnitCost
        FROM BatteryStorageManagerBatch bsmb
        INNER JOIN BatteryStorageManager bsm ON bsm.Id = bsmb.BatteryStorageManagerID
        INNER JOIN BatteryM b ON b.Id = bsm.BatteryId
        WHERE bsm.LocationID = ? AND bsmb.Qty > 0
        ORDER BY
          CASE WHEN bsmb.ExpiryDate IS NULL OR bsmb.ExpiryDate = '' THEN 1 ELSE 0 END ASC,
          bsmb.ExpiryDate ASC,
          bsmb.Id ASC
      `)
      .all(locId)
      .map((r) => ({
        Category: "battery",
        StorageManagerID: Number(r.StorageManagerID),
        BatchID: Number(r.BatchID),
        ItemID: Number(r.ItemID),
        ItemLabel: `${r.Brand || "NA"} ${r.Model || "NA"}${r.Capacity ? ` (${r.Capacity}${r.Voltage ? ` ${r.Voltage}` : ""})` : ""}`,
        DOT: null,
        BatchCode: r.BatchCode ?? null,
        MfgDate: r.MfgDate ?? null,
        ExpiryDate: r.ExpiryDate ?? null,
        AvailableQty: Number(r.AvailableQty),
        UnitCost: round2(r.UnitCost),
      }))

    const unbatched = db
      .prepare(`
        SELECT
          bsm.Id AS StorageManagerID,
          bsm.BatteryId AS ItemID,
          bsm.LocationID,
          bsm.Qty AS AvailableQty,
          b.Brand,
          b.Model,
          b.Capacity,
          b.Voltage,
          COALESCE(b.PurchasedPrice, 0) AS UnitCost
        FROM BatteryStorageManager bsm
        INNER JOIN BatteryM b ON b.Id = bsm.BatteryId
        WHERE bsm.LocationID = ?
          AND bsm.Qty > 0
          AND NOT EXISTS (
            SELECT 1 FROM BatteryStorageManagerBatch bsmb
            WHERE bsmb.BatteryStorageManagerID = bsm.Id AND bsmb.Qty > 0
          )
        ORDER BY bsm.Id ASC
      `)
      .all(locId)
      .map((r) => ({
        Category: "battery",
        StorageManagerID: Number(r.StorageManagerID),
        BatchID: null,
        ItemID: Number(r.ItemID),
        ItemLabel: `${r.Brand || "NA"} ${r.Model || "NA"}${r.Capacity ? ` (${r.Capacity}${r.Voltage ? ` ${r.Voltage}` : ""})` : ""}`,
        DOT: null,
        BatchCode: null,
        MfgDate: null,
        ExpiryDate: null,
        AvailableQty: Number(r.AvailableQty),
        UnitCost: round2(r.UnitCost),
      }))

    return [...batches, ...unbatched]
  }

  // Tyre lots
  const batches = db
    .prepare(`
      SELECT
        smb.Id AS BatchID,
        smb.StorageManagerID,
        sm.TyreId AS ItemID,
        sm.LocationID,
        smb.DOT,
        smb.Qty AS AvailableQty,
        t.Brand,
        t.Size,
        t.Pattern,
        COALESCE(t.PurchasedPrice, 0) AS UnitCost
      FROM StorageManagerBatch smb
      INNER JOIN StorageManager sm ON sm.Id = smb.StorageManagerID
      INNER JOIN TyreM t ON t.Id = sm.TyreId
      WHERE sm.LocationID = ? AND smb.Qty > 0
      ORDER BY
        CASE WHEN smb.DOT IS NULL OR smb.DOT = '' THEN 1 ELSE 0 END ASC,
        CAST('20' || SUBSTR(smb.DOT, -2) AS INTEGER) ASC,
        CAST(SUBSTR(smb.DOT, 1, 2) AS INTEGER) ASC,
        smb.Id ASC
    `)
    .all(locId)
    .map((r) => ({
      Category: "tyre",
      StorageManagerID: Number(r.StorageManagerID),
      BatchID: Number(r.BatchID),
      ItemID: Number(r.ItemID),
      ItemLabel: `${r.Brand || "NA"} / ${r.Size || "NA"}${r.Pattern ? ` (${r.Pattern})` : ""}`,
      DOT: r.DOT ?? null,
      BatchCode: null,
      MfgDate: null,
      ExpiryDate: null,
      AvailableQty: Number(r.AvailableQty),
      UnitCost: round2(r.UnitCost),
    }))

  const unbatched = db
    .prepare(`
      SELECT
        sm.Id AS StorageManagerID,
        sm.TyreId AS ItemID,
        sm.LocationID,
        sm.Qty AS AvailableQty,
        t.Brand,
        t.Size,
        t.Pattern,
        COALESCE(t.PurchasedPrice, 0) AS UnitCost
      FROM StorageManager sm
      INNER JOIN TyreM t ON t.Id = sm.TyreId
      WHERE sm.LocationID = ?
        AND sm.Qty > 0
        AND NOT EXISTS (
          SELECT 1 FROM StorageManagerBatch smb
          WHERE smb.StorageManagerID = sm.Id AND smb.Qty > 0
        )
      ORDER BY sm.Id ASC
    `)
    .all(locId)
    .map((r) => ({
      Category: "tyre",
      StorageManagerID: Number(r.StorageManagerID),
      BatchID: null,
      ItemID: Number(r.ItemID),
      ItemLabel: `${r.Brand || "NA"} / ${r.Size || "NA"}${r.Pattern ? ` (${r.Pattern})` : ""}`,
      DOT: null,
      BatchCode: null,
      MfgDate: null,
      ExpiryDate: null,
      AvailableQty: Number(r.AvailableQty),
      UnitCost: round2(r.UnitCost),
    }))

  return [...batches, ...unbatched]
}

/**
 * Resolves and validates a source lot/batch at `fromLocationId` and returns
 * its live availability, product ID, batch metadata, and unit cost.
 */
const resolveSourceLotForLine = ({ category, fromLocationId, line, index }) => {
  const rowLabel = `Line ${index + 1}`
  const requestedQty = normalizePositiveInt(line.RequestedQty ?? line.Qty, `${rowLabel} RequestedQty`)

  if (category === STOCK_TRANSFER_CATEGORIES.BATTERY) {
    let batch = null
    let sm = null

    if (line.SourceBatchID) {
      batch = batteryStorageManagerBatchRepo.getBatchById(
        normalizePositiveInt(line.SourceBatchID, `${rowLabel} SourceBatchID`),
      )
      if (!batch) throw new Error(`${rowLabel}: Source battery batch not found`)
      sm = batteryStorageManagerRepo.getBatteryStorageManagerById(batch.BatteryStorageManagerID)
    } else if (line.SourceStorageManagerID) {
      sm = batteryStorageManagerRepo.getBatteryStorageManagerById(
        normalizePositiveInt(line.SourceStorageManagerID, `${rowLabel} SourceStorageManagerID`),
      )
    } else {
      throw new Error(`${rowLabel}: SourceStorageManagerID or SourceBatchID is required`)
    }

    if (!sm) throw new Error(`${rowLabel}: Source battery storage lot not found`)
    if (Number(sm.LocationID) !== Number(fromLocationId)) {
      throw new Error(`${rowLabel}: Source battery lot does not belong to the selected source location`)
    }

    const availableQty = batch ? Number(batch.Qty) : Number(sm.Qty)
    if (requestedQty > availableQty) {
      throw new Error(
        `${rowLabel}: Requested qty (${requestedQty}) exceeds available stock (${availableQty})`,
      )
    }

    const battery = batteryRepo.getBatteryById(sm.BatteryId)
    return {
      TyreID: null,
      BatteryID: Number(sm.BatteryId),
      SourceStorageManagerID: Number(sm.Id),
      SourceBatchID: batch ? Number(batch.Id) : null,
      DOT: null,
      BatchCode: batch?.BatchCode ?? null,
      MfgDate: batch?.MfgDate ?? null,
      ExpiryDate: batch?.ExpiryDate ?? null,
      RequestedQty: requestedQty,
      UnitCost: round2(battery?.PurchasedPrice ?? 0),
    }
  }

  // Tyre
  let batch = null
  let sm = null

  if (line.SourceBatchID) {
    batch = storageManagerBatchRepo.getBatchById(
      normalizePositiveInt(line.SourceBatchID, `${rowLabel} SourceBatchID`),
    )
    if (!batch) throw new Error(`${rowLabel}: Source tyre batch not found`)
    sm = storageManagerRepo.getStorageManagerById(batch.StorageManagerID)
  } else if (line.SourceStorageManagerID) {
    sm = storageManagerRepo.getStorageManagerById(
      normalizePositiveInt(line.SourceStorageManagerID, `${rowLabel} SourceStorageManagerID`),
    )
  } else {
    throw new Error(`${rowLabel}: SourceStorageManagerID or SourceBatchID is required`)
  }

  if (!sm) throw new Error(`${rowLabel}: Source tyre storage lot not found`)
  if (Number(sm.LocationID) !== Number(fromLocationId)) {
    throw new Error(`${rowLabel}: Source tyre lot does not belong to the selected source location`)
  }

  const availableQty = batch ? Number(batch.Qty) : Number(sm.Qty)
  if (requestedQty > availableQty) {
    throw new Error(
      `${rowLabel}: Requested qty (${requestedQty}) exceeds available stock (${availableQty})`,
    )
  }

  const tyre = tyreRepo.getTyreById(sm.TyreId)
  return {
    TyreID: Number(sm.TyreId),
    BatteryID: null,
    SourceStorageManagerID: Number(sm.Id),
    SourceBatchID: batch ? Number(batch.Id) : null,
    DOT: batch?.DOT ?? null,
    BatchCode: null,
    MfgDate: null,
    ExpiryDate: null,
    RequestedQty: requestedQty,
    UnitCost: round2(tyre?.PurchasedPrice ?? 0),
  }
}

/**
 * Deducts `qty` from a source Tyre or Battery storage lot (+ batch if batched).
 * Must be called inside an active transaction.
 */
const deductFromSourceLot = (category, line, qty) => {
  if (category === STOCK_TRANSFER_CATEGORIES.BATTERY) {
    const sm = batteryStorageManagerRepo.getBatteryStorageManagerById(line.SourceStorageManagerID)
    if (!sm) throw new Error(`Source battery storage lot #${line.SourceStorageManagerID} no longer exists`)

    if (line.SourceBatchID) {
      const batch = batteryStorageManagerBatchRepo.getBatchById(line.SourceBatchID)
      if (!batch) throw new Error(`Source battery batch #${line.SourceBatchID} no longer exists`)
      if (Number(batch.Qty) < qty) {
        throw new Error(
          `Insufficient batch stock for ${line.BatteryBrand || "battery"} (${line.BatchCode || "batch"}): available ${batch.Qty}, needed ${qty}`,
        )
      }
      batteryStorageManagerBatchRepo.updateBatteryStorageManagerBatch(batch.Id, {
        Qty: Number(batch.Qty) - qty,
      })
    }

    if (Number(sm.Qty) < qty) {
      throw new Error(`Insufficient stock in source battery lot #${sm.Id}: available ${sm.Qty}, needed ${qty}`)
    }
    batteryStorageManagerRepo.updateBatteryStorageManager(sm.Id, {
      BatteryId: sm.BatteryId,
      LocationID: sm.LocationID,
      Qty: Number(sm.Qty) - qty,
    })
    return
  }

  // Tyre
  const sm = storageManagerRepo.getStorageManagerById(line.SourceStorageManagerID)
  if (!sm) throw new Error(`Source tyre storage lot #${line.SourceStorageManagerID} no longer exists`)

  if (line.SourceBatchID) {
    const batch = storageManagerBatchRepo.getBatchById(line.SourceBatchID)
    if (!batch) throw new Error(`Source tyre batch #${line.SourceBatchID} no longer exists`)
    if (Number(batch.Qty) < qty) {
      throw new Error(
        `Insufficient DOT batch stock (${line.DOT || "DOT"}): available ${batch.Qty}, needed ${qty}`,
      )
    }
    storageManagerBatchRepo.updateStorageManagerBatch(batch.Id, {
      Qty: Number(batch.Qty) - qty,
    })
  }

  if (Number(sm.Qty) < qty) {
    throw new Error(`Insufficient stock in source tyre lot #${sm.Id}: available ${sm.Qty}, needed ${qty}`)
  }
  storageManagerRepo.updateStorageManager(sm.Id, {
    TyreId: sm.TyreId,
    LocationID: sm.LocationID,
    Qty: Number(sm.Qty) - qty,
  })
}

/**
 * Restores `qty` back into the original source Tyre or Battery lot (+ batch) when
 * cancelling an IN_TRANSIT transfer. Must run inside a transaction.
 */
const restoreToSourceLot = (category, line, qty) => {
  if (qty <= 0) return

  if (category === STOCK_TRANSFER_CATEGORIES.BATTERY) {
    const sm = batteryStorageManagerRepo.getBatteryStorageManagerById(line.SourceStorageManagerID)
    if (!sm) throw new Error(`Source battery storage lot #${line.SourceStorageManagerID} not found for restoration`)

    if (line.SourceBatchID) {
      const batch = batteryStorageManagerBatchRepo.getBatchById(line.SourceBatchID)
      if (!batch) throw new Error(`Source battery batch #${line.SourceBatchID} not found for restoration`)
      batteryStorageManagerBatchRepo.updateBatteryStorageManagerBatch(batch.Id, {
        Qty: Number(batch.Qty) + qty,
      })
    }

    batteryStorageManagerRepo.updateBatteryStorageManager(sm.Id, {
      BatteryId: sm.BatteryId,
      LocationID: sm.LocationID,
      Qty: Number(sm.Qty) + qty,
    })
    return
  }

  const sm = storageManagerRepo.getStorageManagerById(line.SourceStorageManagerID)
  if (!sm) throw new Error(`Source tyre storage lot #${line.SourceStorageManagerID} not found for restoration`)

  if (line.SourceBatchID) {
    const batch = storageManagerBatchRepo.getBatchById(line.SourceBatchID)
    if (!batch) throw new Error(`Source tyre batch #${line.SourceBatchID} not found for restoration`)
    storageManagerBatchRepo.updateStorageManagerBatch(batch.Id, {
      Qty: Number(batch.Qty) + qty,
    })
  }

  storageManagerRepo.updateStorageManager(sm.Id, {
    TyreId: sm.TyreId,
    LocationID: sm.LocationID,
    Qty: Number(sm.Qty) + qty,
  })
}

/**
 * Credits `qty` into destination location with SourceType = 'transfer' and SourceId = transfer.ID,
 * preserving DOT (tyres) or BatchCode / MfgDate / ExpiryDate (batteries).
 * Must run inside a transaction.
 */
const creditDestinationLot = (transfer, line, qty, actor) => {
  if (qty <= 0) {
    return {
      destinationStorageManagerId: null,
      destinationProductStorageId: null,
      destinationBatchId: null,
      destinationProductBatchId: null,
    }
  }

  if (line.ProductId) {
    const res = productStorageService.stockIn({
      productId: line.ProductId,
      locationId: transfer.ToLocationID,
      quantity: qty,
      batchCode: line.BatchCode ?? null,
      dotOrSerial: line.DotOrSerial ?? line.DOT ?? null,
      manufactureDate: line.MfgDate ?? null,
      expiryDate: line.ExpiryDate ?? null,
      unitCost: line.UnitCost ?? 0,
    })
    return {
      destinationStorageManagerId: null,
      destinationProductStorageId: res.storage.Id,
      destinationBatchId: null,
      destinationProductBatchId: res.batch ? res.batch.Id : null,
    }
  }

  const transferSourceTypeId = getStorageSourceId("TRANSFER")

  if (transfer.Category === STOCK_TRANSFER_CATEGORIES.BATTERY) {
    const createdSm = batteryStorageManagerRepo.createBatteryStorageManager({
      BatteryId: line.BatteryID,
      LocationID: transfer.ToLocationID,
      Qty: qty,
      OrderID: null,
      SourceTypeId: transferSourceTypeId,
      SourceId: transfer.ID,
      CreatedBy: actor,
    })

    let destBatch = null
    if (line.BatchCode || line.MfgDate || line.ExpiryDate || line.SourceBatchID) {
      destBatch = batteryStorageManagerBatchRepo.createBatteryStorageManagerBatch({
        BatteryStorageManagerID: createdSm.Id,
        BatchCode: line.BatchCode ?? null,
        MfgDate: line.MfgDate ?? null,
        ExpiryDate: line.ExpiryDate ?? null,
        Qty: qty,
        CreatedBy: actor,
      })
    }

    return {
      destinationStorageManagerId: Number(createdSm.Id),
      destinationBatchId: destBatch ? Number(destBatch.Id) : null,
    }
  }

  // Tyre
  const createdSm = storageManagerRepo.createStorageManager({
    TyreId: line.TyreID,
    LocationID: transfer.ToLocationID,
    Qty: qty,
    OrderID: null,
    SourceTypeId: transferSourceTypeId,
    SourceId: transfer.ID,
    CreatedBy: actor,
  })

  let destBatch = null
  if (line.DOT || line.SourceBatchID) {
    destBatch = storageManagerBatchRepo.createStorageManagerBatch({
      StorageManagerID: createdSm.Id,
      DOT: line.DOT ?? null,
      Qty: qty,
      CreatedBy: actor,
    })
  }

  return {
    destinationStorageManagerId: Number(createdSm.Id),
    destinationBatchId: destBatch ? Number(destBatch.Id) : null,
  }
}

/**
 * Internal helper to dispatch a DRAFT transfer inside an already-open transaction.
 */
const executeDispatchInTx = (transferId, payload, ctx) => {
  const transfer = transferRepo.getTransferById(transferId)
  if (!transfer) throw new Error("Stock transfer not found")
  if (transfer.Status !== STOCK_TRANSFER_STATUSES.DRAFT) {
    throw new Error(`Only DRAFT transfers can be dispatched (current status: ${transfer.Status})`)
  }
  if (!transfer.Lines || transfer.Lines.length === 0) {
    throw new Error("Cannot dispatch a transfer with no lines")
  }

  for (const line of transfer.Lines) {
    const dispatchQty = Number(line.RequestedQty)
    if (line.ProductId) {
      productStorageService.stockOut({
        productId: line.ProductId,
        locationId: transfer.FromLocationID,
        quantity: dispatchQty,
        batchId: line.SourceProductBatchId ?? null,
      })
    } else {
      deductFromSourceLot(transfer.Category, line, dispatchQty)
    }
    transferRepo.updateTransferLineDispatched(line.ID, dispatchQty)
  }

  transferRepo.markTransferDispatched(transfer.ID, {
    dispatchedBy: actorLabel(ctx),
    dispatchedAt: localNowIso(),
    vehicleNo: normalizeOptionalText(payload?.VehicleNo),
    driverName: normalizeOptionalText(payload?.DriverName),
  })
}

exports.getTransfers = (filters = {}) => {
  return transferRepo.getTransfers(filters)
}

exports.getTransferById = (id) => {
  const transferId = normalizePositiveInt(id, "Transfer ID")
  const transfer = transferRepo.getTransferById(transferId)
  if (!transfer) throw new Error("Stock transfer not found")
  return transfer
}

exports.getTransferSummary = (filters = {}) => {
  return transferRepo.getTransferSummary(filters)
}

/**
 * Creates a new Stock Transfer Note in DRAFT status, or atomically creates and
 * dispatches it immediately when `dispatchImmediately: true` is passed.
 */
exports.createUnifiedTransfer = (payload = {}, ctx) => {
  const fromLocId = normalizePositiveInt(payload.FromLocationID, "FromLocationID")
  const toLocId = normalizePositiveInt(payload.ToLocationID, "ToLocationID")
  if (fromLocId === toLocId) {
    throw new Error("Source and destination storage locations must be different")
  }
  const fromLoc = storageLocationRepo.getStorageLocationById(fromLocId)
  const toLoc = storageLocationRepo.getStorageLocationById(toLocId)
  if (!fromLoc || !toLoc) throw new Error("Source or destination location not found")

  const rawLines = Array.isArray(payload.Lines) ? payload.Lines : []
  if (rawLines.length === 0) throw new Error("At least one transfer line is required")

  const productIds = rawLines.map((l) => Number(l.ProductId)).filter((id) => Number.isInteger(id) && id > 0)
  const products = productRepo.getByIds(productIds)
  const productMap = new Map(products.map((p) => [p.Id, p]))

  const transferDate = normalizeDate(payload.TransferDate, localToday())
  const year = Number(transferDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const resolvedLines = rawLines.map((line, index) => {
      const productId = normalizePositiveInt(line.ProductId, `Line ${index + 1} ProductId`)
      const product = productMap.get(productId)
      if (!product) throw new Error(`Line ${index + 1}: Product #${productId} not found`)
      const requestedQty = normalizePositiveInt(line.RequestedQty, `Line ${index + 1} RequestedQty`)
      const srcStorage = productStorageRepo.getByProductAndLocation(productId, fromLoc.Id)
      const available = Number(srcStorage?.Quantity || 0) - Number(srcStorage?.ReservedQuantity || 0)
      if (available < requestedQty) {
        throw new Error(`Line ${index + 1}: Insufficient stock at ${fromLoc.LocationName} (available ${available}, requested ${requestedQty})`)
      }
      return {
        ProductId: productId,
        SourceProductStorageId: srcStorage.Id,
        SourceProductBatchId: line.SourceProductBatchId ? Number(line.SourceProductBatchId) : null,
        DotOrSerial: normalizeOptionalText(line.DotOrSerial),
        BatchCode: normalizeOptionalText(line.BatchCode),
        MfgDate: normalizeOptionalText(line.MfgDate),
        ExpiryDate: normalizeOptionalText(line.ExpiryDate),
        RequestedQty: requestedQty,
        UnitCost: round2(line.UnitCost ?? product.CostPrice ?? 0),
      }
    })

    const transferNo = counterRepo.nextDocumentNumber(STOCK_TRANSFER_DOC_PREFIX, year)
    const transferId = transferRepo.createTransfer({
      TransferNo: transferNo,
      Category: STOCK_TRANSFER_CATEGORIES.TYRE,
      ProductTypeId: payload.ProductTypeId ? Number(payload.ProductTypeId) : null,
      FromBranchID: fromLoc.BranchId,
      ToBranchID: toLoc.BranchId,
      FromLocationID: fromLoc.Id,
      ToLocationID: toLoc.Id,
      Status: STOCK_TRANSFER_STATUSES.DRAFT,
      TransferDate: transferDate,
      VehicleNo: normalizeOptionalText(payload.VehicleNo),
      DriverName: normalizeOptionalText(payload.DriverName),
      Notes: normalizeOptionalText(payload.Notes),
      CreatedBy: actor,
    })

    for (const line of resolvedLines) {
      transferRepo.createTransferLine({ TransferID: transferId, ...line })
    }

    if (payload.dispatchImmediately) {
      executeDispatchInTx(transferId, payload, ctx)
    }
    return transferId
  })

  const id = tx()
  return transferRepo.getTransferById(id)
}

exports.createTransfer = (payload = {}, ctx) => {
  const category = String(payload.Category || STOCK_TRANSFER_CATEGORIES.TYRE).toLowerCase()
  if (!isValidTransferCategory(category)) {
    throw new Error("Category must be 'tyre' or 'battery'")
  }

  const fromLoc = resolveLocation(category, payload.FromLocationID, "FromLocationID")
  const toLoc = resolveLocation(category, payload.ToLocationID, "ToLocationID")

  if (Number(fromLoc.Id) === Number(toLoc.Id)) {
    throw new Error("Source and destination storage locations must be different")
  }

  const rawLines = Array.isArray(payload.Lines) ? payload.Lines : []
  if (rawLines.length === 0) {
    throw new Error("At least one transfer line is required")
  }

  // Prevent duplicate source batch/lot lines in the same transfer so availability checks stay exact
  const seenKeys = new Set()
  for (let i = 0; i < rawLines.length; i += 1) {
    const key = rawLines[i].SourceBatchID
      ? `batch:${rawLines[i].SourceBatchID}`
      : `sm:${rawLines[i].SourceStorageManagerID}`
    if (seenKeys.has(key)) {
      throw new Error(`Line ${i + 1}: Duplicate source lot/batch in the same transfer`)
    }
    seenKeys.add(key)
  }

  const transferDate = normalizeDate(payload.TransferDate, localToday())
  const year = Number(transferDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const resolvedLines = rawLines.map((line, index) =>
      resolveSourceLotForLine({
        category,
        fromLocationId: fromLoc.Id,
        line,
        index,
      }),
    )

    const transferNo = counterRepo.nextDocumentNumber(STOCK_TRANSFER_DOC_PREFIX, year)
    const transferId = transferRepo.createTransfer({
      TransferNo: transferNo,
      Category: category,
      FromBranchID: Number(fromLoc.BranchId),
      ToBranchID: Number(toLoc.BranchId),
      FromLocationID: Number(fromLoc.Id),
      ToLocationID: Number(toLoc.Id),
      Status: STOCK_TRANSFER_STATUSES.DRAFT,
      TransferDate: transferDate,
      VehicleNo: normalizeOptionalText(payload.VehicleNo),
      DriverName: normalizeOptionalText(payload.DriverName),
      Notes: normalizeOptionalText(payload.Notes),
      CreatedBy: actor,
    })

    for (const resolved of resolvedLines) {
      transferRepo.createTransferLine({
        TransferID: transferId,
        ...resolved,
      })
    }

    if (payload.dispatchImmediately === true) {
      executeDispatchInTx(transferId, payload, ctx)
    }

    return transferId
  })

  const createdId = tx()
  return transferRepo.getTransferById(createdId)
}

/**
 * Dispatches a DRAFT transfer, deducting exact source lots/batches and moving
 * status to IN_TRANSIT.
 */
exports.dispatchTransfer = (id, payload = {}, ctx) => {
  const transferId = normalizePositiveInt(id, "Transfer ID")
  const tx = db.transaction(() => {
    executeDispatchInTx(transferId, payload, ctx)
  })
  tx()
  return transferRepo.getTransferById(transferId)
}

/**
 * Confirms receipt of an IN_TRANSIT transfer at the destination location.
 * Supports partial receipt (shortages) with mandatory VarianceReason per short line.
 */
exports.receiveTransfer = (id, payload = {}, ctx) => {
  const transferId = normalizePositiveInt(id, "Transfer ID")
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const transfer = transferRepo.getTransferById(transferId)
    if (!transfer) throw new Error("Stock transfer not found")
    if (transfer.Status !== STOCK_TRANSFER_STATUSES.IN_TRANSIT) {
      throw new Error(`Only IN_TRANSIT transfers can be received (current status: ${transfer.Status})`)
    }

    const receivedMap = new Map()
    if (Array.isArray(payload.Lines)) {
      for (const item of payload.Lines) {
        const lineId = normalizePositiveInt(item.LineID ?? item.ID, "LineID")
        receivedMap.set(lineId, item)
      }
    }

    let hasVariance = false

    for (const line of transfer.Lines) {
      const override = receivedMap.get(line.ID)
      const dispatchedQty = Number(line.DispatchedQty)
      const receivedQty =
        override && override.ReceivedQty !== undefined && override.ReceivedQty !== null
          ? normalizeNonNegativeInt(override.ReceivedQty, `Line #${line.ID} ReceivedQty`)
          : dispatchedQty

      if (receivedQty > dispatchedQty) {
        throw new Error(
          `Received qty (${receivedQty}) cannot exceed dispatched qty (${dispatchedQty}) on line #${line.ID}`,
        )
      }

      const varianceQty = dispatchedQty - receivedQty
      const varianceReason = normalizeOptionalText(override?.VarianceReason)

      if (varianceQty > 0) {
        hasVariance = true
        if (!varianceReason || varianceReason.length < 3) {
          throw new Error(
            `A variance reason (at least 3 characters) is required when received qty (${receivedQty}) is less than dispatched qty (${dispatchedQty})`,
          )
        }
      }

      const {
        destinationStorageManagerId,
        destinationProductStorageId,
        destinationBatchId,
        destinationProductBatchId,
      } = creditDestinationLot(
        transfer,
        line,
        receivedQty,
        actor,
      )

      transferRepo.updateTransferLineReceived(line.ID, {
        receivedQty,
        varianceQty,
        varianceReason,
        destinationStorageManagerId,
        destinationProductStorageId,
        destinationBatchId,
        destinationProductBatchId,
      })
    }

    const finalStatus = hasVariance
      ? STOCK_TRANSFER_STATUSES.PARTIAL_RECEIVED
      : STOCK_TRANSFER_STATUSES.RECEIVED

    transferRepo.markTransferReceived(transfer.ID, {
      status: finalStatus,
      receivedBy: actor,
      receivedAt: localNowIso(),
    })
  })

  tx()
  return transferRepo.getTransferById(transferId)
}

/**
 * Cancels a DRAFT transfer directly, or reverses an IN_TRANSIT transfer (Manager/Admin/SuperAdmin only)
 * restoring dispatched quantities back to exact source lots/batches.
 */
exports.cancelTransfer = (id, payload = {}, ctx) => {
  const transferId = normalizePositiveInt(id, "Transfer ID")
  const reason = normalizeOptionalText(payload?.reason ?? payload?.CancelReason)

  const tx = db.transaction(() => {
    const transfer = transferRepo.getTransferById(transferId)
    if (!transfer) throw new Error("Stock transfer not found")

    if (
      transfer.Status !== STOCK_TRANSFER_STATUSES.DRAFT &&
      transfer.Status !== STOCK_TRANSFER_STATUSES.IN_TRANSIT
    ) {
      throw new Error(`Cannot cancel a transfer in status ${transfer.Status}`)
    }

    if (transfer.Status === STOCK_TRANSFER_STATUSES.IN_TRANSIT) {
      if (!canApproveInventoryAction(ctx)) {
        throw new Error(
          "Only a Manager or Admin can cancel an In-Transit stock transfer (violations.approve)",
        )
      }
      if (!reason || reason.length < 3) {
        throw new Error("A cancellation reason (at least 3 characters) is required for In-Transit transfers")
      }
      for (const line of transfer.Lines) {
        restoreToSourceLot(transfer.Category, line, Number(line.DispatchedQty))
      }
    }

    transferRepo.markTransferCancelled(transfer.ID, {
      cancelledBy: actorLabel(ctx),
      cancelledAt: localNowIso(),
      cancelReason: reason,
    })
  })

  tx()
  return transferRepo.getTransferById(transferId)
}

/**
 * Exports filtered Stock Transfer Notes to RFC 4180 CSV.
 */
exports.exportTransfersToCsv = (filters = {}) => {
  const rows = transferRepo.getTransfers(filters)
  const lines = [
    [
      "Transfer No",
      "Date",
      "Category",
      "Status",
      "From Branch",
      "From Location",
      "To Branch",
      "To Location",
      "Vehicle No",
      "Driver",
      "Requested Qty",
      "Dispatched Qty",
      "Received Qty",
      "Variance Qty",
      "Est. Value (LKR)",
      "Created By",
      "Dispatched By",
      "Received By",
      "Notes",
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const r of rows) {
    lines.push(
      [
        r.TransferNo,
        r.TransferDate,
        r.Category === "battery" ? "Batteries" : "Tyres",
        r.Status,
        r.FromBranchName,
        r.FromLocationName,
        r.ToBranchName,
        r.ToLocationName,
        r.VehicleNo || "",
        r.DriverName || "",
        r.TotalRequestedQty,
        r.TotalDispatchedQty,
        r.TotalReceivedQty,
        r.TotalVarianceQty,
        round2(r.TotalValue).toFixed(2),
        r.CreatedBy || "",
        r.DispatchedBy || "",
        r.ReceivedBy || "",
        r.Notes || "",
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  return {
    filename: `stock-transfers-${localToday()}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
