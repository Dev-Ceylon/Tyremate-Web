const db = require("../database/connection")
const productStorageRepo = require("../repositories/productStorageRepository")
const productStorageBatchRepo = require("../repositories/productStorageBatchRepository")
const productRepo = require("../repositories/productRepository")
const productTypeRepo = require("../repositories/productTypeRepository")
const storageLocationRepo = require("../repositories/storageLocationRepository")
const { NotFoundError, ValidationError } = require("../errors/appErrors")

exports.getPaged = (options = {}) => {
  return productStorageRepo.getPaged(options)
}

exports.getStockByProductIds = (productIds = []) => {
  return productStorageRepo.getStockByProductIds(productIds)
}

exports.listBatches = (productStorageId, options = {}) => {
  return productStorageBatchRepo.listByStorageId(productStorageId, options)
}

exports.listBatchesByStorageIds = (storageIds = [], options = {}) => {
  return productStorageBatchRepo.listByStorageIds(storageIds, options)
}

exports.stockIn = (payload = {}) => {
  const productId = Number(payload.productId ?? payload.ProductId)
  const locationId = Number(payload.locationId ?? payload.LocationId)
  const quantity = Math.floor(Number(payload.quantity ?? payload.Quantity ?? 0))

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new ValidationError("Valid ProductId is required")
  }
  if (!Number.isInteger(locationId) || locationId <= 0) {
    throw new ValidationError("Valid LocationId is required")
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ValidationError("Quantity must be a positive integer")
  }

  const runTx = db.transaction(() => {
    const product = productRepo.getById(productId)
    if (!product) {
      throw new NotFoundError("Product not found")
    }
    const productType = productTypeRepo.getById(product.ProductTypeId)
    const location = storageLocationRepo.getStorageLocationById(locationId)
    if (!location) {
      throw new NotFoundError("Storage location not found")
    }

    if (
      location.AllowedProductTypeId !== null &&
      location.AllowedProductTypeId !== undefined &&
      Number(location.AllowedProductTypeId) !== Number(product.ProductTypeId)
    ) {
      throw new ValidationError(
        `Location "${location.LocationName}" only accepts product type "${location.AllowedProductTypeName || location.AllowedProductTypeId}"`,
      )
    }

    if (Number(location.Capacity) > 0) {
      const currentUsed = productStorageRepo.getLocationUsedQuantity(locationId)
      if (currentUsed + quantity > Number(location.Capacity)) {
        throw new ValidationError(
          `Location capacity exceeded (${currentUsed} + ${quantity} > ${location.Capacity})`,
        )
      }
    }

    const storage = productStorageRepo.upsertStockDelta({
      productId,
      locationId,
      branchId: location.BranchId,
      qtyDelta: quantity,
      reservedDelta: 0,
    })

    const hasBatchFields = Boolean(
      payload.batchCode ||
        payload.BatchCode ||
        payload.dotOrSerial ||
        payload.DotOrSerial ||
        payload.manufactureDate ||
        payload.ManufactureDate ||
        payload.expiryDate ||
        payload.ExpiryDate ||
        payload.lastRechargedDate ||
        payload.LastRechargedDate,
    )

    let batch = null
    if (productType?.TrackBatch || hasBatchFields) {
      batch = productStorageBatchRepo.createBatch({
        productStorageId: storage.Id,
        productId,
        locationId,
        batchCode: payload.batchCode ?? payload.BatchCode ?? null,
        dotOrSerial: payload.dotOrSerial ?? payload.DotOrSerial ?? null,
        manufactureDate: payload.manufactureDate ?? payload.ManufactureDate ?? null,
        expiryDate: payload.expiryDate ?? payload.ExpiryDate ?? null,
        lastRechargedDate: payload.lastRechargedDate ?? payload.LastRechargedDate ?? null,
        quantity,
        unitCost: Number(payload.unitCost ?? payload.UnitCost ?? product.CostPrice ?? 0),
      })
    }

    return { storage, batch }
  })

  return runTx()
}

exports.stockOut = (payload = {}) => {
  const productId = Number(payload.productId ?? payload.ProductId)
  const locationId = Number(payload.locationId ?? payload.LocationId)
  const quantity = Math.floor(Number(payload.quantity ?? payload.Quantity ?? 0))
  const batchId = payload.batchId ?? payload.BatchId ? Number(payload.batchId ?? payload.BatchId) : null
  const strategy = String(payload.strategy || "FEFO").toUpperCase() === "FIFO" ? "FIFO" : "FEFO"

  if (!Number.isInteger(productId) || productId <= 0) {
    throw new ValidationError("Valid ProductId is required")
  }
  if (!Number.isInteger(locationId) || locationId <= 0) {
    throw new ValidationError("Valid LocationId is required")
  }
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new ValidationError("Quantity must be a positive integer")
  }

  const runTx = db.transaction(() => {
    const existingStorage = productStorageRepo.getByProductAndLocation(productId, locationId)
    if (!existingStorage) {
      throw new ValidationError("No stock found for this product at the selected location")
    }
    const available = Number(existingStorage.Quantity || 0) - Number(existingStorage.ReservedQuantity || 0)
    if (available < quantity) {
      throw new ValidationError(`Insufficient available stock (available: ${available}, requested: ${quantity})`)
    }

    const deductions = []
    if (batchId) {
      const batch = productStorageBatchRepo.getById(batchId)
      if (!batch || batch.ProductId !== productId || batch.LocationId !== locationId) {
        throw new NotFoundError("Selected batch does not exist at this location")
      }
      if (Number(batch.Quantity) < quantity) {
        throw new ValidationError(`Insufficient quantity in batch ${batch.BatchCode || batch.Id}`)
      }
      const updatedBatch = productStorageBatchRepo.updateBatchQuantity(batch.Id, Number(batch.Quantity) - quantity)
      deductions.push({
        batchId: batch.Id,
        batchCode: batch.BatchCode,
        dotOrSerial: batch.DotOrSerial,
        manufactureDate: batch.ManufactureDate,
        expiryDate: batch.ExpiryDate,
        unitCost: batch.UnitCost,
        deductedQty: quantity,
        remainingBatchQty: updatedBatch.Quantity,
      })
    } else {
      const batches = productStorageBatchRepo.listAvailableForDeduction({
        productId,
        locationId,
        strategy,
      })
      if (batches.length > 0) {
        let remaining = quantity
        for (const batch of batches) {
          if (remaining <= 0) break
          const take = Math.min(remaining, Number(batch.Quantity))
          if (take <= 0) continue
          const updatedBatch = productStorageBatchRepo.updateBatchQuantity(batch.Id, Number(batch.Quantity) - take)
          deductions.push({
            batchId: batch.Id,
            batchCode: batch.BatchCode,
            dotOrSerial: batch.DotOrSerial,
            manufactureDate: batch.ManufactureDate,
            expiryDate: batch.ExpiryDate,
            unitCost: batch.UnitCost,
            deductedQty: take,
            remainingBatchQty: updatedBatch.Quantity,
          })
          remaining -= take
        }
        if (remaining > 0) {
          throw new ValidationError("Insufficient batch stock to complete deduction")
        }
      }
    }

    const storage = productStorageRepo.upsertStockDelta({
      productId,
      locationId,
      branchId: existingStorage.BranchId,
      qtyDelta: -quantity,
      reservedDelta: 0,
    })

    return { storage, deductions }
  })

  return runTx()
}

exports.reserveStock = ({ productId, locationId, quantity }) => {
  const qty = Math.floor(Number(quantity || 0))
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new ValidationError("Reserve quantity must be a positive integer")
  }
  const runTx = db.transaction(() => {
    const existing = productStorageRepo.getByProductAndLocation(productId, locationId)
    if (!existing) {
      throw new ValidationError("No stock found at location to reserve")
    }
    const available = Number(existing.Quantity || 0) - Number(existing.ReservedQuantity || 0)
    if (available < qty) {
      throw new ValidationError(`Insufficient unreserved stock (available: ${available}, requested: ${qty})`)
    }
    return productStorageRepo.upsertStockDelta({
      productId,
      locationId,
      branchId: existing.BranchId,
      qtyDelta: 0,
      reservedDelta: qty,
    })
  })
  return runTx()
}

exports.releaseReservation = ({ productId, locationId, quantity }) => {
  const qty = Math.floor(Number(quantity || 0))
  if (!Number.isInteger(qty) || qty <= 0) {
    throw new ValidationError("Release quantity must be a positive integer")
  }
  const runTx = db.transaction(() => {
    const existing = productStorageRepo.getByProductAndLocation(productId, locationId)
    if (!existing) {
      throw new NotFoundError("Storage record not found")
    }
    const releaseQty = Math.min(qty, Number(existing.ReservedQuantity || 0))
    return productStorageRepo.upsertStockDelta({
      productId,
      locationId,
      branchId: existing.BranchId,
      qtyDelta: 0,
      reservedDelta: -releaseQty,
    })
  })
  return runTx()
}

exports.updateRechargeDate = ({ batchId, lastRechargedDate }) => {
  if (!lastRechargedDate) {
    throw new ValidationError("LastRechargedDate is required")
  }
  const existing = productStorageBatchRepo.getById(batchId)
  if (!existing) {
    throw new NotFoundError("Batch not found")
  }
  return productStorageBatchRepo.updateLastRechargedDate(batchId, lastRechargedDate)
}
