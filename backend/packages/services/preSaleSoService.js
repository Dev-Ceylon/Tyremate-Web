const db = require("../database/connection")
const preSaleSoRepo = require("../repositories/preSaleSoRepository")
const preSaleRepo = require("../repositories/preSaleRepository")
const preSaleItemsRepo = require("../repositories/preSaleItemsRepository")
const preSalePaymentRepo = require("../repositories/preSalePaymentRepository")
const soPaymentRepo = require("../repositories/soPaymentRepository")
const invoiceSettlementService = require("./invoiceSettlementService")
const soRepo = require("../repositories/soRepository")

const syncPreSalePaymentsToSo = (preSaleId, soId) => {
  const preSalePayments = preSalePaymentRepo.getPreSalePaymentsByPreSaleId(preSaleId) || []
  if (preSalePayments.length === 0) return

  const existingSoPayments = soPaymentRepo.getSOPaymentsBySoId(soId) || []
  const existingIds = new Set(existingSoPayments.map((p) => Number(p.PaymentID)))
  let added = false

  for (const pp of preSalePayments) {
    if (!existingIds.has(Number(pp.PaymentID))) {
      soPaymentRepo.createSOPayment({
        SoID: soId,
        PaymentID: pp.PaymentID,
        IsAdvance: pp.IsAdvance ? 1 : 0,
      })
      existingIds.add(Number(pp.PaymentID))
      added = true
    }
  }

  if (added) {
    invoiceSettlementService.syncInvoiceSettlementsForSO(soId)
  }
}

exports.syncPreSalePaymentsToSo = syncPreSalePaymentsToSo

const normalizeId = (value, fieldName) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} must be a valid positive integer`)
  }
  return parsed
}

const normalizePreSaleIds = (preSaleIds) => {
  const raw = Array.isArray(preSaleIds) ? preSaleIds : [preSaleIds]
  const ids = raw
    .filter((value) => value !== null && value !== undefined && value !== "")
    .map((value) => normalizeId(value, "PreSaleID"))
  return [...new Set(ids)]
}

exports.getLinkedSosByPreSaleId = (preSaleId) => {
  return preSaleSoRepo.getLinkedSosByPreSaleId(normalizeId(preSaleId, "PreSaleID"))
}

exports.getConversionLinesForPreSale = (preSaleId) => {
  const normalizedId = normalizeId(preSaleId, "PreSaleID")
  const items = preSaleItemsRepo.getByPreSaleId(normalizedId)
  return items.map((item) => ({
    PreSaleItemId: item.Id,
    InquiryItemId: item.Id,
    ProductId: item.ProductId,
    ProductTypeId: item.ProductTypeId,
    ProductCode: item.ProductCode,
    ProductName: item.ProductName,
    ProductTypeCode: item.ProductTypeCode,
    ProductTypeName: item.ProductTypeName,
    Quantity: item.Quantity,
    UnitPrice: item.UnitPrice,
    DiscountPercent: item.DiscountPercent,
    LineTotal: item.LineTotal,
    Notes: item.Notes,
    AttributesSnapshotJson: item.AttributesSnapshotJson,
    AvailableQuantity: item.AvailableQuantity,
    NeedToOrderQty: item.NeedToOrderQty,
  }))
}

exports.getLinkedPreSalesBySoId = (soId) => {
  return preSaleSoRepo.getLinkedPreSalesBySoId(normalizeId(soId, "SOID"))
}

exports.linkPreSaleToSo = (preSaleId, soId, ctx) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const normalizedSoId = normalizeId(soId, "SOID")
  const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
  if (!preSale) throw new Error("Pre Sale not found")

  const createdBy = ctx?.user?.displayName || ctx?.user?.username || ctx?.changedBy || null
  const txn = db.transaction(() => {
    preSaleSoRepo.linkPreSaleToSo({
      PreSaleID: normalizedPreSaleId,
      SOID: normalizedSoId,
      CreatedBy: createdBy,
    })
    if (!preSale.ConvertedSOID) {
      preSaleRepo.updatePreSale(normalizedPreSaleId, {
        ...preSale,
        ConvertedSOID: normalizedSoId,
      })
    }
    syncPreSalePaymentsToSo(normalizedPreSaleId, normalizedSoId)
  })
  txn()

  return preSaleSoRepo.getLinkedSosByPreSaleId(normalizedPreSaleId)
}

exports.linkPreSalesToSo = (preSaleIds, soId, ctx) => {
  const normalizedIds = normalizePreSaleIds(preSaleIds)
  const normalizedSoId = normalizeId(soId, "SOID")
  const createdBy = ctx?.user?.displayName || ctx?.user?.username || ctx?.changedBy || null

  const txn = db.transaction(() => {
    for (const psId of normalizedIds) {
      const preSale = preSaleRepo.getPreSaleById(psId)
      if (!preSale) throw new Error(`Pre Sale #${psId} not found`)
      preSaleSoRepo.linkPreSaleToSo({
        PreSaleID: psId,
        SOID: normalizedSoId,
        CreatedBy: createdBy,
      })
      if (!preSale.ConvertedSOID) {
        preSaleRepo.updatePreSale(psId, { ...preSale, ConvertedSOID: normalizedSoId })
      }
      syncPreSalePaymentsToSo(psId, normalizedSoId)
    }
  })
  txn()

  return preSaleSoRepo.getLinkedPreSalesBySoId(normalizedSoId)
}

exports.unlinkPreSaleFromSo = (preSaleId, soId) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const normalizedSoId = normalizeId(soId, "SOID")
  preSaleSoRepo.unlinkPreSaleFromSo(normalizedPreSaleId, normalizedSoId)

  const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
  if (preSale && Number(preSale.ConvertedSOID) === normalizedSoId) {
    const remaining = preSaleSoRepo.getLinkedSosByPreSaleId(normalizedPreSaleId)
    preSaleRepo.updatePreSale(normalizedPreSaleId, {
      ...preSale,
      ConvertedSOID: remaining[0]?.SoID ?? null,
    })
  }
  return preSaleSoRepo.getLinkedSosByPreSaleId(normalizedPreSaleId)
}

exports.getSalesRepIdFromLinkedPreSales = (soId) => {
  const normalizedSoId = normalizeId(soId, "SOID")
  const linked = preSaleSoRepo.getLinkedPreSalesBySoId(normalizedSoId)
  const match = linked.find((p) => Number(p.SalesRepID) > 0)
  return match ? Number(match.SalesRepID) : null
}
