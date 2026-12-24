const db = require("../database/connection")
const preSaleRepo = require("../repositories/preSaleRepository")
const walkinCustomerRepo = require("../repositories/walkinCustomerRepository")
const preSaleWalkinLinkRepo = require("../repositories/preSaleWalkinLinkRepository")
const preSaleReminderRepo = require("../repositories/preSaleReminderRepository")
const preSaleSoService = require("./preSaleSoService")
const preSaleSoRepo = require("../repositories/preSaleSoRepository")
const preSalePaymentRepo = require("../repositories/preSalePaymentRepository")
const soPaymentRepo = require("../repositories/soPaymentRepository")
const soDeliveryRepo = require("../repositories/soDeliveryRepository")
const invoiceRepo = require("../repositories/invoiceRepository")
const { INVOICE_SOURCE_CODES, getInvoiceSourceIdByCode } = require("../constants/invoiceConstants")
const paymentProcessingService = require("./paymentProcessingService")
const soAuditLogService = require("./soAuditLogService")
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants")
const genericReminderRepo = require("../repositories/reminderRepository")
const productRepo = require("../repositories/productRepository")
const preSaleItemsRepo = require("../repositories/preSaleItemsRepository")
const soPolicyViolationRepo = require("../repositories/soPolicyViolationRepository")
const notificationService = require("./notificationService")
const { normalizeText } = require("../validation")
const { POLICY_VIOLATION_CODES } = require("../constants/policyViolationConstants")
const { getReminderTypeId, REMINDER_TYPE_CODES } = require("../constants/reminderTypeConstants")

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

const resolveResponsibleUser = (ctx) => {
  const { user, changedBy } = ctx ?? {}
  return user?.displayName || user?.username || changedBy || null
}

const normalizeId = (value, fieldName) => {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} must be a valid positive integer`)
  }
  return parsed
}

const normalizeOptionalCustomerId = (value) => {
  if (value === null || value === undefined || value === "") return null
  return normalizeId(value, "CustomerID")
}

const toWalkinCustomerPayload = (walkinCustomer = {}) => {
  const customerName = normalizeText(walkinCustomer.CustomerName)
  const customerPhone = normalizeText(walkinCustomer.CustomerPhone)
  const customerAddress = normalizeText(walkinCustomer.CustomerAddress)

  if (!customerName) throw new Error("Customer name is required")
  if (!customerPhone) throw new Error("Customer phone is required")
  if (!customerAddress) throw new Error("Customer address is required")

  return {
    CustomerName: customerName,
    CustomerPhone: customerPhone,
    CustomerAddress: customerAddress,
    CustomerEmail: normalizeText(walkinCustomer.CustomerEmail) || null,
    VehicleNumber: normalizeText(walkinCustomer.VehicleNumber) || null,
    TinNo: normalizeText(walkinCustomer.TinNo) || null,
    VatNo: normalizeText(walkinCustomer.VatNo) || null,
  }
}

const toCustomerSummary = (preSale, walkinCustomer) =>
  walkinCustomer
    ? {
        IsWalkinCustomer: true,
        CustomerName: walkinCustomer.CustomerName,
        CustomerPhone: walkinCustomer.CustomerPhone,
        CustomerAddress: walkinCustomer.CustomerAddress,
        CustomerEmail: walkinCustomer.CustomerEmail,
        VehicleNumber: walkinCustomer.VehicleNumber,
        TinNo: walkinCustomer.TinNo,
        VatNo: walkinCustomer.VatNo,
      }
    : {
        IsWalkinCustomer: false,
        CustomerName: preSale.CustomerName,
        CustomerCode: preSale.CustomerCode,
      }

const getLinkedSoIds = (preSale, linkedSOs) => [
  ...new Set(
    [preSale?.ConvertedSOID, ...(linkedSOs || []).map((s) => s.SoID)]
      .map((soId) => Number(soId))
      .filter((soId) => Number.isInteger(soId) && soId > 0)
  ),
]

const getTargetSoIdForPreSale = (preSale, linkedSOs, preferredSoId = null) => {
  const linkedSoIds = getLinkedSoIds(preSale, linkedSOs)
  if (preferredSoId !== undefined && preferredSoId !== null && preferredSoId !== "") {
    const requested = normalizeId(preferredSoId, "SoID")
    if (!linkedSoIds.includes(requested)) {
      throw new Error(`Sales Order #${requested} is not linked to this pre sale`)
    }
    return requested
  }
  return linkedSoIds.length > 0 ? linkedSoIds[0] : null
}

const normalizeDeliveryReadiness = (preSale) => {
  const orderedQty = Number(preSale.OrderedQty ?? 0) || 0
  const deliveryCount = Number(preSale.DeliveryCount ?? 0) || 0
  const pendingDeliveryCount = Number(preSale.PendingDeliveryCount ?? 0) || 0
  const completedDeliveryCount = Number(preSale.CompletedDeliveryCount ?? 0) || 0
  const deliveredQty = Number(preSale.DeliveredQty ?? 0) || 0
  const completedDeliveredQty = Number(preSale.CompletedDeliveredQty ?? 0) || 0
  const pendingDeliveryQty = Number(preSale.PendingDeliveryQty ?? 0) || 0
  const linkedSoCount = Number(preSale.LinkedSoCount ?? 0) || 0
  const isReadyToDeliver = pendingDeliveryCount > 0 ? 1 : 0

  return {
    LinkedSoCount: linkedSoCount,
    OrderedQty: orderedQty,
    DeliveryCount: deliveryCount,
    PendingDeliveryCount: pendingDeliveryCount,
    CompletedDeliveryCount: completedDeliveryCount,
    DeliveredQty: deliveredQty,
    CompletedDeliveredQty: completedDeliveredQty,
    PendingDeliveryQty: pendingDeliveryQty,
    IsReadyToDeliver: isReadyToDeliver,
  }
}

const resolveUnifiedPreSaleLines = (rawItems = []) => {
  const productIds = rawItems
    .map((line) => Number(line.ProductId ?? line.productId))
    .filter((id) => Number.isInteger(id) && id > 0)

  const products = productRepo.getByIds(productIds)
  const productMap = new Map(products.map((p) => [p.Id, p]))

  const resolved = []
  const violations = new Map()

  rawItems.forEach((raw, index) => {
    const productId = normalizeId(raw.ProductId ?? raw.productId, "ProductId")
    const product = productMap.get(productId)
    if (!product) {
      throw new Error(`Line ${index + 1}: Product #${productId} not found`)
    }
    const quantity = Math.max(1, Math.floor(Number(raw.Quantity ?? raw.Qty ?? 1) || 1))
    const unitPrice = Number(raw.UnitPrice ?? raw.Price ?? product.UnitPrice ?? 0) || 0
    const discountPercent = Number(raw.DiscountPercent ?? raw.Discount ?? 0) || 0
    if (discountPercent < 0 || discountPercent > 100) {
      throw new Error(`Line ${index + 1}: DiscountPercent must be between 0 and 100`)
    }
    const lineTotal = round2(unitPrice * quantity * (1 - discountPercent / 100))
    const maxDiscount = Number(product.MaxDiscountPercent ?? 0)

    if (discountPercent > maxDiscount) {
      violations.set(index, {
        productName: product.Name,
        appliedDiscount: discountPercent,
        maxDiscountAllowed: maxDiscount,
        discountExcess: round2(discountPercent - maxDiscount),
      })
    }

    resolved.push({
      ProductId: productId,
      ProductTypeId: product.ProductTypeId,
      Quantity: quantity,
      UnitPrice: unitPrice,
      DiscountPercent: discountPercent,
      LineTotal: lineTotal,
      Notes: raw.Notes ?? null,
      AttributesSnapshotJson: product.AttributesJson || "{}",
      IsAdminApproved: 0,
    })
  })

  return { resolved, violations }
}

exports.getPreSalesPaged = (params = {}) => {
  const safeParams = params && typeof params === "object" ? params : {}
  const result = preSaleRepo.getPreSalesPaged(safeParams)

  const items = result.items.map((row) => {
    const {
      WalkinID,
      WalkinCustomerName,
      WalkinCustomerPhone,
      WalkinCustomerAddress,
      WalkinCustomerEmail,
      WalkinVehicleNumber,
      WalkinTinNo,
      WalkinVatNo,
      SortCustomerName: _sortCustomerName,
      ...preSale
    } = row

    const walkinCustomer = WalkinID
      ? {
          ID: WalkinID,
          CustomerName: WalkinCustomerName,
          CustomerPhone: WalkinCustomerPhone,
          CustomerAddress: WalkinCustomerAddress,
          CustomerEmail: WalkinCustomerEmail,
          VehicleNumber: WalkinVehicleNumber,
          TinNo: WalkinTinNo,
          VatNo: WalkinVatNo,
        }
      : null

    return {
      ...preSale,
      ...normalizeDeliveryReadiness(preSale),
      Category: preSale.Category || "unified",
      Customer: toCustomerSummary(preSale, walkinCustomer),
    }
  })

  return {
    ...result,
    items,
  }
}

exports.getPreSales = () => {
  return preSaleRepo.getAllPreSales().map((preSale) => ({
    ...preSale,
    ...normalizeDeliveryReadiness(preSale),
    Category: preSale.Category || "unified",
    Customer: toCustomerSummary(
      preSale,
      preSaleWalkinLinkRepo.getWalkinCustomerForPreSale(preSale.PreSaleID)
    ),
  }))
}

exports.getPreSaleById = (id) => {
  const normalizedId = normalizeId(id, "PreSaleID")
  const preSale = preSaleRepo.getPreSaleById(normalizedId)
  if (!preSale) throw new Error("Pre Sale not found")

  const unifiedItems = preSaleItemsRepo.getByPreSaleId(normalizedId)
  const linkedSOs = preSaleSoService.getLinkedSosByPreSaleId(normalizedId)
  const linkedSoIds = getLinkedSoIds(preSale, linkedSOs)
  const linkedDeliveries = linkedSoIds.length > 0 ? soDeliveryRepo.getDeliveriesWithLinesBySoIds(linkedSoIds) : []

  const soDeliverySourceId =
    linkedDeliveries.length > 0
      ? getInvoiceSourceIdByCode(INVOICE_SOURCE_CODES.SO_DELIVERY)
      : null
  const enrichedLinkedDeliveries = linkedDeliveries.map((delivery) => ({
    ...delivery,
    Invoice:
      soDeliverySourceId && delivery?.ID
        ? invoiceRepo.getInvoiceBySource(soDeliverySourceId, delivery.ID) || null
        : null,
  }))

  const orderedQty = unifiedItems.reduce((sum, item) => sum + (Number(item.Quantity) || 0), 0)
  const linkedSoDeliveryCount = linkedSOs.reduce((sum, s) => sum + (Number(s.DeliveryCount) || 0), 0)
  const linkedSoPendingCount = linkedSOs.reduce((sum, s) => sum + (Number(s.PendingDeliveryCount) || 0), 0)
  const linkedSoCompletedCount = linkedSOs.reduce((sum, s) => sum + (Number(s.CompletedDeliveryCount) || 0), 0)
  const linkedSoDeliveredQty = linkedSOs.reduce((sum, s) => sum + (Number(s.DeliveredQty) || 0), 0)
  const deliveriesPendingCount = enrichedLinkedDeliveries.filter((d) => Number(d.IsCompleted ?? 1) === 0).length
  const deliveriesCompletedCount = enrichedLinkedDeliveries.filter((d) => Number(d.IsCompleted ?? 1) === 1).length
  const deliveriesTotalQty = enrichedLinkedDeliveries.reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0)
  const deliveriesCompletedQty = enrichedLinkedDeliveries
    .filter((d) => Number(d.IsCompleted ?? 1) === 1)
    .reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0)
  const deliveriesPendingQty = enrichedLinkedDeliveries
    .filter((d) => Number(d.IsCompleted ?? 1) === 0)
    .reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0)

  const readiness = normalizeDeliveryReadiness({
    ...preSale,
    LinkedSoCount: Math.max(Number(preSale.LinkedSoCount ?? 0), linkedSOs.length, linkedSoIds.length),
    OrderedQty: Math.max(Number(preSale.OrderedQty ?? 0), orderedQty),
    DeliveryCount: Math.max(Number(preSale.DeliveryCount ?? 0), linkedSoDeliveryCount, enrichedLinkedDeliveries.length),
    PendingDeliveryCount: Math.max(Number(preSale.PendingDeliveryCount ?? 0), linkedSoPendingCount, deliveriesPendingCount),
    CompletedDeliveryCount: Math.max(Number(preSale.CompletedDeliveryCount ?? 0), linkedSoCompletedCount, deliveriesCompletedCount),
    DeliveredQty: Math.max(Number(preSale.DeliveredQty ?? 0), linkedSoDeliveredQty, deliveriesTotalQty),
    CompletedDeliveredQty: Math.max(Number(preSale.CompletedDeliveredQty ?? 0), deliveriesCompletedQty),
    PendingDeliveryQty: Math.max(Number(preSale.PendingDeliveryQty ?? 0), deliveriesPendingQty),
  })

  const targetSoId = getTargetSoIdForPreSale(preSale, linkedSOs, null)

  const mergedLinksByPaymentId = new Map()
  for (const soId of linkedSoIds) {
    const soPayLinks = soPaymentRepo.getSOPaymentsBySoId(soId) || []
    for (const sp of soPayLinks) {
      const pid = Number(sp.PaymentID)
      if (!pid || mergedLinksByPaymentId.has(pid)) continue
      mergedLinksByPaymentId.set(pid, { ...sp, SoID: soId, PreSaleID: normalizedId })
    }
  }
  const preSalePayLinks = preSalePaymentRepo.getPreSalePaymentsByPreSaleId(normalizedId) || []
  for (const pp of preSalePayLinks) {
    const pid = Number(pp.PaymentID)
    if (!pid || mergedLinksByPaymentId.has(pid)) continue
    mergedLinksByPaymentId.set(pid, { ...pp, PreSaleID: normalizedId })
  }

  const paymentsDetails = paymentProcessingService.hydratePaymentRecords(
    Array.from(mergedLinksByPaymentId.values())
  )
  const settledAmount = round2(
    paymentProcessingService.calculateSettledAmountFromAggregatedPaymentsArray(paymentsDetails)
  )
  const preSaleItemsTotal = round2(
    unifiedItems.reduce((sum, item) => sum + (Number(item.LineTotal) || 0), 0)
  )
  const linkedSoNetTotal = round2(
    linkedSOs.reduce(
      (sum, so) => sum + Math.max(0, (Number(so.TotalSale) || 0) - (Number(so.TotalDiscount) || 0)),
      0
    )
  )
  const payableTotal = linkedSOs.length > 0 ? linkedSoNetTotal : preSaleItemsTotal
  const remainingAmount = Math.max(0, round2(payableTotal - settledAmount))
  const isPaymentCompleted =
    linkedSOs.length > 0
      ? linkedSOs.every((so) => Number(so.IsPaymentCompleted) === 1)
        ? 1
        : 0
      : payableTotal > 0 && remainingAmount <= 0.01
        ? 1
        : 0

  const walkinCustomer = preSaleWalkinLinkRepo.getWalkinCustomerForPreSale(normalizedId)
  const approvedViolations = soPolicyViolationRepo.getApprovedViolationsByPreSaleIds([normalizedId])

  return {
    ...preSale,
    ...readiness,
    Category: preSale.Category || "unified",
    items: unifiedItems,
    tyres: [],
    batteries: [],
    LinkedPOs: [],
    LinkedSOs: linkedSOs,
    LinkedDeliveries: enrichedLinkedDeliveries,
    TargetSoID: targetSoId,
    Payments: paymentsDetails,
    PayableTotal: payableTotal,
    SettledAmount: settledAmount,
    RemainingAmount: remainingAmount,
    IsPaymentCompleted: isPaymentCompleted,
    ApprovedViolations: approvedViolations,
    Customer: toCustomerSummary(preSale, walkinCustomer),
  }
}

exports.createPreSale = (payload, ctx = {}) => {
  let preSaleId
  const customerId = normalizeOptionalCustomerId(payload.CustomerID)
  const walkinData = customerId ? null : toWalkinCustomerPayload(payload.WalkinCustomer)
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  if (rawItems.length === 0) {
    throw new Error("At least one product line is required")
  }
  const unifiedBatch = resolveUnifiedPreSaleLines(rawItems)
  const discountViolations = unifiedBatch.violations

  const createTransaction = db.transaction(() => {
    const now = new Date()
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
    const preSaleData = {
      Date: localDate,
      Category: "unified",
      CustomerID: customerId,
      Notes: payload.Notes || "",
      IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
      ConvertedSOID: null,
      IsCompleted: 0,
      SalesRepID: payload.SalesRepID ? Number(payload.SalesRepID) : (ctx?.user?.id ? Number(ctx.user.id) : null),
    }

    preSaleId = preSaleRepo.createPreSale(preSaleData)

    if (walkinData) {
      const wc = walkinCustomerRepo.createWalkinCustomer(walkinData)
      preSaleWalkinLinkRepo.linkPreSaleToWalkinCustomer(preSaleId, wc.ID)
    }

    if (payload.ReminderDate) {
      const reminderTypeId = getReminderTypeId("INQUIRY_FOLLOW_UP")
      const genericReminder = genericReminderRepo.createReminder({
        ReminderTypeID: reminderTypeId,
        IsCompleted: 0,
        Date: payload.ReminderDate,
      })

      preSaleReminderRepo.createPreSaleReminder({
        PreSaleID: preSaleId,
        ReminderID: genericReminder.ID,
        ReminderDate: payload.ReminderDate,
        ReminderNote: payload.Notes || "Initial Follow-up",
        IsDone: 0,
      })
    }

    const insertedIds = preSaleItemsRepo.insertItems(preSaleId, unifiedBatch.resolved)
    unifiedBatch.resolved.forEach((line, index) => {
      const violation = discountViolations.get(index)
      if (violation) {
        soPolicyViolationRepo.insertSOPolicyViolation({
          PreSaleID: preSaleId,
          PreSaleItemID: insertedIds[index] ?? null,
          ProductId: line.ProductId,
          CustomerID: customerId,
          ViolationTypeCode: POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT,
          Qty: line.Quantity,
          Price: line.UnitPrice,
          MaxDiscountAllowed: violation.maxDiscountAllowed,
          AppliedDiscount: violation.appliedDiscount,
          DiscountExcess: violation.discountExcess,
          Details: `Pre Sale discount (${violation.appliedDiscount}%) exceeds max allowed (${violation.maxDiscountAllowed}%) for ${violation.productName}`,
          IsApproved: 0,
          ResponsibleUser: resolveResponsibleUser(ctx),
        })
      }
    })
  })

  createTransaction()

  notificationService.createNotification({
    code: `${REMINDER_TYPE_CODES.INQUIRY_FOLLOW_UP}_ps_${preSaleId}`,
    title: `Pre Sale Follow-up PS-${preSaleId}`,
    description: payload.Notes || `Follow-up created for pre sale PS-${preSaleId}`,
    navigationPath: `/pre-sales/${preSaleId}`,
  })

  if (payload.lightweightReturn) {
    return {
      PreSaleID: preSaleId,
      InquiryID: preSaleId,
      Category: "unified",
      ItemCount: unifiedBatch.resolved.length,
      TotalAmount: round2(unifiedBatch.resolved.reduce((sum, l) => sum + l.LineTotal, 0)),
      ViolationCount: discountViolations.size,
    }
  }

  return exports.getPreSaleById(preSaleId)
}

exports.updatePreSale = (id, payload, ctx = {}) => {
  const normalizedId = normalizeId(id, "PreSaleID")
  const existing = preSaleRepo.getPreSaleById(normalizedId)
  if (!existing) throw new Error("Pre Sale not found")

  const customerId = normalizeOptionalCustomerId(payload.CustomerID)
  const walkinData = customerId ? null : toWalkinCustomerPayload(payload.WalkinCustomer)
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  const unifiedBatch = rawItems.length > 0 ? resolveUnifiedPreSaleLines(rawItems) : null

  const updateTxn = db.transaction(() => {
    preSaleRepo.updatePreSale(normalizedId, {
      Date: payload.Date || existing.Date,
      Category: "unified",
      CustomerID: customerId,
      Notes: payload.Notes !== undefined ? payload.Notes : existing.Notes,
      IsAdminApproved: payload.IsAdminApproved !== undefined ? (payload.IsAdminApproved ? 1 : 0) : existing.IsAdminApproved,
      ConvertedSOID: payload.ConvertedSOID !== undefined ? payload.ConvertedSOID : existing.ConvertedSOID,
      IsCompleted: payload.IsCompleted !== undefined ? (payload.IsCompleted ? 1 : 0) : existing.IsCompleted,
      SalesRepID: payload.SalesRepID !== undefined ? payload.SalesRepID : existing.SalesRepID,
    })

    if (customerId) {
      preSaleWalkinLinkRepo.unlinkPreSaleWalkin(normalizedId)
    } else if (walkinData) {
      const existingWalkin = preSaleWalkinLinkRepo.getWalkinCustomerForPreSale(normalizedId)
      if (existingWalkin) {
        walkinCustomerRepo.updateWalkinCustomer(existingWalkin.ID, walkinData)
      } else {
        const wc = walkinCustomerRepo.createWalkinCustomer(walkinData)
        preSaleWalkinLinkRepo.linkPreSaleToWalkinCustomer(normalizedId, wc.ID)
      }
    }

    if (unifiedBatch) {
      soPolicyViolationRepo.deletePendingPreSaleViolations(normalizedId, POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT)
      const insertedIds = preSaleItemsRepo.replaceItems(normalizedId, unifiedBatch.resolved)
      unifiedBatch.resolved.forEach((line, index) => {
        const violation = unifiedBatch.violations.get(index)
        if (violation) {
          soPolicyViolationRepo.insertSOPolicyViolation({
            PreSaleID: normalizedId,
            PreSaleItemID: insertedIds[index] ?? null,
            ProductId: line.ProductId,
            CustomerID: customerId,
            ViolationTypeCode: POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT,
            Qty: line.Quantity,
            Price: line.UnitPrice,
            MaxDiscountAllowed: violation.maxDiscountAllowed,
            AppliedDiscount: violation.appliedDiscount,
            DiscountExcess: violation.discountExcess,
            Details: `Pre Sale discount (${violation.appliedDiscount}%) exceeds max allowed (${violation.maxDiscountAllowed}%) for ${violation.productName}`,
            IsApproved: 0,
            ResponsibleUser: resolveResponsibleUser(ctx),
          })
        }
      })
    }
  })

  updateTxn()
  return exports.getPreSaleById(normalizedId)
}

exports.deletePreSale = (id) => {
  const normalizedId = normalizeId(id, "PreSaleID")
  const txn = db.transaction(() => {
    soPolicyViolationRepo.deletePendingPreSaleViolations(normalizedId)
    preSaleRepo.deletePreSale(normalizedId)
  })
  txn()
  return { success: true }
}

exports.updatePreSaleStatus = (id, status) => {
  const normalizedId = normalizeId(id, "PreSaleID")
  const existing = preSaleRepo.getPreSaleById(normalizedId)
  if (!existing) throw new Error("Pre Sale not found")
  preSaleRepo.updateCompletionStatus(normalizedId, Number(status) === 1 ? 1 : 0)
  return exports.getPreSaleById(normalizedId)
}

exports.completeDelivery = (preSaleId, deliveryId, ctx) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const normalizedDeliveryId = normalizeId(deliveryId, "DeliveryID")

  const completeTransaction = db.transaction(() => {
    const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
    if (!preSale) throw new Error("Pre Sale not found")

    const delivery = soDeliveryRepo.getDeliveryById(normalizedDeliveryId)
    if (!delivery) throw new Error("Delivery not found")

    const isDirectConvertedSo = Number(preSale.ConvertedSOID) === Number(delivery.SoID)
    const hasLinkRow = Boolean(preSaleSoRepo.getLink(normalizedPreSaleId, delivery.SoID))
    if (!isDirectConvertedSo && !hasLinkRow) {
      throw new Error("Delivery does not belong to a Sales Order linked to this pre sale")
    }

    if (Number(delivery.IsCompleted) === 1) {
      return soDeliveryRepo.getDeliveryWithLinesById(normalizedDeliveryId)
    }

    const actorName = resolveResponsibleUser(ctx)
    const updatedDelivery = soDeliveryRepo.completeDelivery(
      normalizedDeliveryId,
      ctx?.user?.id ?? null,
      actorName
    )

    soAuditLogService.recordSOAction({
      action: AUDIT_ACTIONS.UPDATE,
      soId: delivery.SoID,
      eventData: {
        Action: "PRESALE_DELIVERY_COMPLETED",
        PreSaleID: normalizedPreSaleId,
        DeliveryID: normalizedDeliveryId,
        CompletedByName: actorName,
      },
      before: delivery,
      after: updatedDelivery,
      ctx,
    })

    return updatedDelivery
  })

  const delivery = completeTransaction()
  const soService = require("./soService")
  const autoCompleteResult = soService.tryAutoCompleteLinkedInquirySo(delivery.SoID, ctx)
  return {
    delivery,
    preSale: exports.getPreSaleById(normalizedPreSaleId),
    autoCompleted: Boolean(autoCompleteResult?.autoCompleted),
  }
}

exports.makeAPaymentForPreSale = (preSaleId, paymentPayload, ctx) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
  if (!preSale) throw new Error("Pre Sale not found")

  const linkedSOs = preSaleSoService.getLinkedSosByPreSaleId(normalizedPreSaleId)
  const targetSoId = getTargetSoIdForPreSale(preSale, linkedSOs, paymentPayload?.SoID)

  if (targetSoId) {
    const soService = require("./soService")
    const soResult = soService.makeAPaymentForSo(targetSoId, paymentPayload, ctx)
    return {
      ...soResult,
      preSaleId: normalizedPreSaleId,
      soId: targetSoId,
      preSale: exports.getPreSaleById(normalizedPreSaleId),
    }
  }

  const normalizedPayment = paymentProcessingService.normalizePaymentPayload(paymentPayload)
  if (!normalizedPayment) {
    throw new Error("Payment payload is required.")
  }

  const createAdvanceTransaction = db.transaction(() => {
    paymentProcessingService.createPaymentsForPaymentData(normalizedPayment, (payment) => {
      preSalePaymentRepo.createPreSalePayment({
        PreSaleID: normalizedPreSaleId,
        PaymentID: payment.PaymentID,
        IsAdvance: 1,
      })
    })
  })

  createAdvanceTransaction()

  const updated = exports.getPreSaleById(normalizedPreSaleId)
  return {
    success: true,
    preSaleId: normalizedPreSaleId,
    soId: null,
    isPaymentCompleted: updated.IsPaymentCompleted ?? 0,
    preSale: updated,
  }
}

exports.makeDeliveryPaymentForPreSale = (preSaleId, deliveryId, paymentPayload, ctx) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const normalizedDeliveryId = normalizeId(deliveryId, "DeliveryID")

  const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
  if (!preSale) throw new Error("Pre Sale not found")

  const delivery = soDeliveryRepo.getDeliveryById(normalizedDeliveryId)
  if (!delivery) throw new Error("Delivery not found")

  const isDirectConvertedSo = Number(preSale.ConvertedSOID) === Number(delivery.SoID)
  const hasLinkRow = Boolean(preSaleSoRepo.getLink(normalizedPreSaleId, delivery.SoID))
  if (!isDirectConvertedSo && !hasLinkRow) {
    throw new Error("Delivery does not belong to a Sales Order linked to this pre sale")
  }

  const invoiceService = require("./invoiceService")
  const invoiceSettlementService = require("./invoiceSettlementService")

  const deliveryInvoice = invoiceService.generateInvoiceFromDelivery(normalizedDeliveryId, ctx)
  const updatedInvoice = invoiceService.recordPaymentForInvoice(
    deliveryInvoice.InvoiceID,
    { Payment: paymentPayload },
    ctx
  )

  invoiceSettlementService.syncInvoiceSettlementsForSO(delivery.SoID)

  const updated = exports.getPreSaleById(normalizedPreSaleId)
  return {
    success: true,
    preSaleId: normalizedPreSaleId,
    soId: delivery.SoID,
    deliveryId: normalizedDeliveryId,
    invoice: updatedInvoice,
    isPaymentCompleted: updated.IsPaymentCompleted ?? 0,
    preSale: updated,
  }
}

exports.completeChequePayment = (preSaleId, paymentId, ctx) => {
  const normalizedPreSaleId = normalizeId(preSaleId, "PreSaleID")
  const normalizedPaymentId = normalizeId(paymentId, "PaymentID")

  const preSale = preSaleRepo.getPreSaleById(normalizedPreSaleId)
  if (!preSale) throw new Error("Pre Sale not found")

  const linkedSOs = preSaleSoService.getLinkedSosByPreSaleId(normalizedPreSaleId)
  const linkedSoIds = getLinkedSoIds(preSale, linkedSOs)

  const owningSoId = linkedSoIds.find((soId) =>
    (soPaymentRepo.getSOPaymentsBySoId(soId) || []).some(
      (sp) => Number(sp.PaymentID) === normalizedPaymentId
    )
  )

  if (owningSoId) {
    const soService = require("./soService")
    const soResult = soService.completeChequePayment(owningSoId, normalizedPaymentId, ctx)
    return {
      ...soResult,
      preSaleId: normalizedPreSaleId,
      soId: owningSoId,
      preSale: exports.getPreSaleById(normalizedPreSaleId),
    }
  }

  const hasPreSalePayment = (preSalePaymentRepo.getPreSalePaymentsByPreSaleId(normalizedPreSaleId) || []).some(
    (pp) => Number(pp.PaymentID) === normalizedPaymentId
  )
  if (!hasPreSalePayment) {
    throw new Error("Cheque payment not found for this pre sale")
  }

  const completeTransaction = db.transaction(() => {
    paymentProcessingService.markChequePaymentCollected(normalizedPaymentId)
  })

  completeTransaction()

  const updated = exports.getPreSaleById(normalizedPreSaleId)
  return {
    success: true,
    preSaleId: normalizedPreSaleId,
    soId: null,
    isPaymentCompleted: updated.IsPaymentCompleted ?? 0,
    preSale: updated,
  }
}

exports.addReminder = (preSaleId, payload) => {
  const normalizedId = normalizeId(preSaleId, "PreSaleID")
  const preSale = preSaleRepo.getPreSaleById(normalizedId)
  if (!preSale) throw new Error("Pre Sale not found")

  const reminderTypeId = getReminderTypeId("INQUIRY_FOLLOW_UP")
  const genericReminder = genericReminderRepo.createReminder({
    ReminderTypeID: reminderTypeId,
    IsCompleted: 0,
    Date: payload.ReminderDate,
  })

  return preSaleReminderRepo.createPreSaleReminder({
    PreSaleID: normalizedId,
    ReminderID: genericReminder.ID,
    ReminderDate: payload.ReminderDate,
    ReminderNote: payload.ReminderNote || "",
    IsDone: 0,
  })
}

exports.updateReminder = (reminderId, payload) => {
  const normalizedId = normalizeId(reminderId, "ReminderID")
  const existing = preSaleReminderRepo.getPreSaleReminderById(normalizedId)
  if (!existing) throw new Error("Pre Sale reminder not found")
  return preSaleReminderRepo.updatePreSaleReminder(normalizedId, {
    ...existing,
    ...payload,
  })
}

exports.markReminderDone = (reminderId, isDone) => {
  const normalizedId = normalizeId(reminderId, "ReminderID")
  return preSaleReminderRepo.markPreSaleReminderDone(normalizedId, isDone ? 1 : 0)
}

exports.deleteReminder = (reminderId) => {
  const normalizedId = normalizeId(reminderId, "ReminderID")
  preSaleReminderRepo.deletePreSaleReminder(normalizedId)
  return { success: true }
}
