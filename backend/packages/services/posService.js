const db = require("../database/connection")
const posRepo = require("../repositories/posRepository")
const productRepo = require("../repositories/productRepository")
const soService = require("./soService")
const { PAYMENT_TYPE_CODES } = require("../constants/paymentTypeConstants")
const { ValidationError, NotFoundError } = require("../errors/appErrors")

const ALLOWED_TENDER_CODES = new Set(["csh", "card", "btr", "wlt", "chq"])

const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100

const todayIsoDate = () => new Date().toISOString().slice(0, 10)

exports.getRegisterCatalog = (options = {}) => {
  return posRepo.getRegisterCatalog(options)
}

exports.lookupBarcode = (barcode, locationId = null) => {
  const normalized = String(barcode || "").trim()
  if (!normalized) {
    throw new ValidationError("Barcode is required")
  }
  const product = posRepo.findByBarcode(normalized, locationId)
  if (!product) {
    throw new NotFoundError(`No active product found for barcode "${normalized}"`)
  }
  return product
}

exports.setProductFavorite = (productId, isFavorite) => {
  const id = Number(productId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Valid productId is required")
  }
  const existing = productRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product not found")
  }
  return posRepo.setProductFavorite(id, Boolean(isFavorite))
}

exports.setProductBarcode = (productId, barcode) => {
  const id = Number(productId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new ValidationError("Valid productId is required")
  }
  const existing = productRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Product not found")
  }
  const normalized = barcode ? String(barcode).trim() : null
  if (normalized) {
    const conflict = posRepo.findByBarcode(normalized)
    if (conflict && Number(conflict.Id) !== id) {
      throw new ValidationError(`Barcode "${normalized}" is already assigned to ${conflict.Code}`)
    }
  }
  return posRepo.setProductBarcode(id, normalized)
}

exports.generateMissingBarcodes = (productIds = []) => {
  const runTx = db.transaction(() => {
    const targets = Array.isArray(productIds) && productIds.length > 0
      ? productRepo.getByIds(productIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))
          .filter((p) => !p.Barcode)
      : posRepo.listProductsWithoutBarcode(200)

    const updated = []
    for (const p of targets) {
      const generated = `TM${String(p.Id).padStart(8, "0")}`
      posRepo.setProductBarcode(p.Id, generated)
      updated.push({ Id: p.Id, Code: p.Code, Barcode: generated })
    }
    return { updatedCount: updated.length, items: updated }
  })
  return runTx()
}

exports.listHeldCarts = (options = {}) => {
  return posRepo.listHeldCarts(options).map((row) => {
    let cart = null
    try {
      cart = JSON.parse(row.CartJson || "{}")
    } catch {
      cart = {}
    }
    return { ...row, Cart: cart }
  })
}

exports.saveHeldCart = (payload = {}, ctx = {}) => {
  const items = Array.isArray(payload.items) ? payload.items : []
  if (items.length === 0) {
    throw new ValidationError("Cannot hold an empty cart")
  }
  const cartJson = JSON.stringify({
    items,
    orderDiscountPercent: Number(payload.orderDiscountPercent || 0),
    notes: payload.notes ? String(payload.notes).trim() : "",
  })
  return posRepo.saveHeldCart({
    id: payload.id ? Number(payload.id) : null,
    branchId: payload.branchId ? Number(payload.branchId) : null,
    locationId: payload.locationId ? Number(payload.locationId) : null,
    cashierUserId: ctx?.user?.id ? Number(ctx.user.id) : null,
    customerId: payload.customerId ? Number(payload.customerId) : null,
    label: payload.label ? String(payload.label).trim().slice(0, 80) : `Hold (${items.length} items)`,
    cartJson,
  })
}

exports.deleteHeldCart = (id) => {
  const parsed = Number(id)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ValidationError("Valid held cart ID is required")
  }
  return posRepo.deleteHeldCart(parsed)
}

exports.getReceiptTemplate = () => {
  return posRepo.getReceiptTemplate()
}

exports.saveReceiptTemplate = (payload = {}, ctx = {}) => {
  const updatedBy = ctx?.user?.displayName || ctx?.user?.username || ctx?.changedBy || null
  return posRepo.saveReceiptTemplate(payload, updatedBy)
}

exports.getSaleReceipt = (soId) => {
  const parsed = Number(soId)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new ValidationError("Valid SoID is required")
  }
  const so = soService.getSOById(parsed)
  const tenders = posRepo.getSaleTendersBySoId(parsed)
  const template = posRepo.getReceiptTemplate()
  return { so, tenders, template }
}

exports.checkout = (payload = {}, ctx = {}) => {
  const rawItems = Array.isArray(payload.items) ? payload.items : []
  if (rawItems.length === 0) {
    throw new ValidationError("Cart must contain at least one item")
  }

  const rawTenders = Array.isArray(payload.tenders) ? payload.tenders : []
  if (rawTenders.length === 0) {
    throw new ValidationError("At least one payment tender is required")
  }

  const orderDiscountPercent = Math.max(0, Math.min(100, Number(payload.orderDiscountPercent || 0)))
  const locationId = payload.locationId ? Number(payload.locationId) : null
  const branchId = payload.branchId ? Number(payload.branchId) : null
  const saleDate = payload.date && /^\d{4}-\d{2}-\d{2}$/.test(String(payload.date))
    ? String(payload.date)
    : todayIsoDate()

  const runTx = db.transaction(() => {
    const customerId = payload.customerId
      ? Number(payload.customerId)
      : posRepo.getOrCreateWalkInCustomer().CustomerID

    const soItems = rawItems.map((line, index) => {
      const productId = Number(line.productId ?? line.ProductId)
      const quantity = Number(line.quantity ?? line.Quantity)
      const unitPrice = Number(line.unitPrice ?? line.UnitPrice)
      const lineDiscount = Math.max(0, Math.min(100, Number(line.discountPercent ?? line.DiscountPercent ?? 0)))

      if (!Number.isInteger(productId) || productId <= 0) {
        throw new ValidationError(`Valid productId is required on line ${index + 1}`)
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new ValidationError(`Quantity must be a positive integer on line ${index + 1}`)
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        throw new ValidationError(`Valid unitPrice is required on line ${index + 1}`)
      }

      // Combine line discount and order-level discount multiplicatively
      const effectiveDiscount = roundMoney(
        100 - (100 - lineDiscount) * ((100 - orderDiscountPercent) / 100),
      )

      const itemPayload = {
        ProductId: productId,
        Quantity: quantity,
        UnitPrice: unitPrice,
        DiscountPercent: effectiveDiscount,
      }

      if (locationId) {
        const storage = posRepo.getStorageByProductAndLocation(productId, locationId)
        if (storage && Number(storage.AvailableQuantity || 0) >= quantity) {
          itemPayload.Allocations = [
            { ProductStorageId: storage.Id, BatchId: null, AllocatedQty: quantity },
          ]
        }
      }

      return itemPayload
    })

    const netTotal = roundMoney(
      soItems.reduce((sum, item) => {
        const gross = item.Quantity * item.UnitPrice
        return sum + gross * (1 - item.DiscountPercent / 100)
      }, 0),
    )

    // Normalize split tenders and compute change due on cash
    let remainingToCover = netTotal
    let totalChangeDue = 0
    const normalizedTenders = rawTenders.map((t, idx) => {
      const code = String(t.paymentTypeCode ?? t.PaymentTypeCode ?? "").trim().toLowerCase()
      if (!ALLOWED_TENDER_CODES.has(code)) {
        throw new ValidationError(`Unsupported payment tender code "${code}" on tender ${idx + 1}`)
      }
      const tendered = roundMoney(Number(t.amountTendered ?? t.AmountTendered ?? t.amount ?? t.Amount ?? 0))
      if (!Number.isFinite(tendered) || tendered <= 0) {
        throw new ValidationError(`Tender amount must be positive on tender ${idx + 1}`)
      }

      let applied = tendered
      let changeGiven = 0
      if (code === "csh" && tendered > remainingToCover) {
        applied = roundMoney(Math.max(0, remainingToCover))
        changeGiven = roundMoney(tendered - applied)
        totalChangeDue = roundMoney(totalChangeDue + changeGiven)
      }
      remainingToCover = roundMoney(Math.max(0, remainingToCover - applied))

      return {
        PaymentTypeCode: code,
        Amount: applied,
        AmountTendered: tendered,
        ChangeGiven: changeGiven,
        Reference: t.reference ? String(t.reference).trim().slice(0, 80) : null,
        BankDetailsID: t.bankDetailsId ? Number(t.bankDetailsId) : null,
        ChequeNumber: t.chequeNumber ? String(t.chequeNumber).trim() : null,
        ChequeDate: t.chequeDate ? String(t.chequeDate).trim() : saleDate,
        BankName: t.bankName ? String(t.bankName).trim() : null,
      }
    })

    const totalApplied = roundMoney(normalizedTenders.reduce((s, t) => s + t.Amount, 0))
    if (totalApplied + 0.01 < netTotal) {
      throw new ValidationError(
        `Tendered amount (${totalApplied.toFixed(2)}) is less than net total (${netTotal.toFixed(2)})`,
      )
    }

    const createdSo = soService.createSO(
      {
        Date: saleDate,
        Category: "unified",
        CustomerID: customerId,
        BranchId: branchId,
        Notes: payload.notes ? String(payload.notes).trim() : "POS Counter Sale",
        skipAutoPo: true,
        items: soItems,
      },
      ctx,
    )

    // Record split tenders on POS table and settle against SO payments
    posRepo.insertSaleTenders(createdSo.SoID, normalizedTenders)

    for (const tender of normalizedTenders) {
      if (tender.PaymentTypeCode === "chq") {
        soService.makeAPaymentForSo(
          createdSo.SoID,
          {
            IsAdvance: 0,
            ChequePayment: {
              PaymentTypeCode: PAYMENT_TYPE_CODES.CHEQUE,
              ChequeNumber: tender.ChequeNumber || `POS-${createdSo.SoID}`,
              ChequeDate: tender.ChequeDate || saleDate,
              BankName: tender.BankName || "POS Cheque",
              Amount: tender.Amount,
              Collected: 1,
            },
          },
          ctx,
        )
      } else if (tender.PaymentTypeCode === "btr" && tender.BankDetailsID) {
        soService.makeAPaymentForSo(
          createdSo.SoID,
          {
            IsAdvance: 0,
            BankTransferPayment: {
              PaymentTypeCode: PAYMENT_TYPE_CODES.BANK_TRANSFER,
              BankDetailsID: tender.BankDetailsID,
              Amount: tender.Amount,
            },
          },
          ctx,
        )
      } else {
        // Cash, Card, Wallet, or Bank Transfer without a specific BankDetailsID settle immediately
        soService.makeAPaymentForSo(
          createdSo.SoID,
          {
            IsAdvance: 0,
            CashPayment: {
              PaymentTypeCode: PAYMENT_TYPE_CODES.CASH,
              AmountReceived: tender.AmountTendered,
              BalanceToReturn: tender.ChangeGiven,
            },
          },
          ctx,
        )
      }
    }

    // Immediate counter handover if stock was allocated
    const deliverableLines = (createdSo.items || [])
      .map((item) => ({ SOItemId: item.Id, Qty: Number(item.Quantity || 0) }))
      .filter((l) => l.Qty > 0)

    if (deliverableLines.length > 0) {
      try {
        soService.recordDelivery(
          createdSo.SoID,
          {
            DeliveryDate: saleDate,
            Notes: "POS Counter Handover",
            Lines: deliverableLines,
          },
          ctx,
        )
      } catch {
        // Leave as paid SO if counter stock was zero/unallocated
      }
    }

    if (payload.heldCartId) {
      posRepo.deleteHeldCart(Number(payload.heldCartId))
    }

    const finalSo = soService.getSOById(createdSo.SoID)
    const template = posRepo.getReceiptTemplate()

    return {
      so: finalSo,
      tenders: normalizedTenders,
      changeDue: totalChangeDue,
      netTotal,
      template,
    }
  })

  return runTx()
}
