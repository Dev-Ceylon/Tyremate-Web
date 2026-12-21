const db = require("../database/connection")
const apRepo = require("../repositories/supplierPayablesRepository")
const supplierRepo = require("../repositories/supplierRepository")
const counterRepo = require("../repositories/stockDocumentCounterRepository")
const {
  SUPPLIER_BILL_CATEGORIES,
  SUPPLIER_BILL_STATUSES,
  AP_DOC_PREFIXES,
  DEFAULT_SUPPLIER_CREDIT_TERM_DAYS,
  isValidBillCategory,
} = require("../constants/supplierPayablesConstants")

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

const addDaysToIsoDate = (isoDate, days) => {
  const [y, m, d] = isoDate.split("-").map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + (Number(days) || 0))
  return [
    dt.getFullYear(),
    String(dt.getMonth() + 1).padStart(2, "0"),
    String(dt.getDate()).padStart(2, "0"),
  ].join("-")
}

const actorLabel = (ctx) =>
  ctx?.user?.username || ctx?.user?.displayName || (ctx?.changedBy ? String(ctx.changedBy) : "system")

const canApproveApOverride = (ctx) => {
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

const normalizeNonNegativeNumber = (value, label) => {
  if (value === undefined || value === null || value === "") return 0
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${label} must be a valid non-negative number`)
  }
  return round2(parsed)
}

const normalizePositiveAmount = (value, label) => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive amount`)
  }
  return round2(parsed)
}

const normalizeDate = (value, fallback, label = "Date") => {
  if (value === undefined || value === null || value === "") {
    return fallback
  }
  const trimmed = String(value).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw new Error(`${label} must be in YYYY-MM-DD format`)
  }
  return trimmed
}

const normalizeOptionalText = (value) => {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  return trimmed.length > 0 ? trimmed : null
}

const escapeCsv = (value) => {
  const str = value === null || value === undefined ? "" : String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const formatGrnLineDescription = (line) => {
  if (line.POItemId || line.ProductId) {
    const code = line.ProductCode ? `[${line.ProductCode}] ` : ""
    const details = [line.ProductBrand, line.ProductModel].filter(Boolean).join(" ")
    return `${code}${line.ProductName || "Product"}${details ? ` (${details})` : ""}`.trim()
  }
  if (line.PoBatteriesID) {
    const spec = [line.BatteryCapacity, line.BatteryVoltage].filter(Boolean).join(" ")
    return `${line.BatteryBrand || "Battery"} ${line.BatteryModel || ""}${spec ? ` (${spec})` : ""}`.trim()
  }
  return `${line.TyreBrand || "Tyre"} ${line.TyreSize || ""}${line.TyrePattern ? ` (${line.TyrePattern})` : ""}`.trim()
}

/**
 * Recomputes a SupplierBill's Status (UNPAID / PARTIALLY_PAID / PAID) from its live
 * CLEARED payment allocations and APPLIED debit notes. Must be called inside a transaction.
 */
exports.recalculateBillStatusInTx = (billId) => {
  const bill = apRepo.getBillById(billId)
  if (!bill || bill.Status === SUPPLIER_BILL_STATUSES.CANCELLED) {
    return bill
  }

  const settled = round2(bill.ClearedPaidAmount + bill.DebitNoteAmount)
  let nextStatus = SUPPLIER_BILL_STATUSES.UNPAID
  if (bill.TotalAmount <= 0 || settled >= bill.TotalAmount - 0.005) {
    nextStatus = SUPPLIER_BILL_STATUSES.PAID
  } else if (settled > 0.005) {
    nextStatus = SUPPLIER_BILL_STATUSES.PARTIALLY_PAID
  }

  if (nextStatus !== bill.Status) {
    apRepo.updateBillStatus(bill.ID, nextStatus)
  }

  return apRepo.getBillById(bill.ID)
}

exports.getBills = (filters = {}) => {
  return apRepo.getBills(filters)
}

exports.getBillById = (id) => {
  const billId = normalizePositiveInt(id, "Bill ID")
  const bill = apRepo.getBillById(billId)
  if (!bill) throw new Error("Supplier bill not found")
  return bill
}

exports.getBillSummary = (filters = {}) => {
  return apRepo.getBillSummary(filters)
}

exports.getUnbilledGoodsReceipts = (filters = {}) => {
  return apRepo.getUnbilledGoodsReceipts(filters)
}

exports.getGoodsReceiptForBilling = (goodsReceiptId) => {
  const id = normalizePositiveInt(goodsReceiptId, "GoodsReceiptID")
  const grn = apRepo.getGoodsReceiptForBilling(id)
  if (!grn) throw new Error("Goods receipt not found")
  return grn
}

exports.getSupplierPayableTotals = (supplierId, asOfDate) => {
  const id = normalizePositiveInt(supplierId, "SupplierID")
  const supplier = supplierRepo.getSupplierById(id)
  if (!supplier) throw new Error("Supplier not found")
  return apRepo.getSupplierPayableTotals(id, normalizeDate(asOfDate, localToday(), "As-of Date"))
}

/**
 * Creates a Supplier Bill directly from a posted Goods Receipt Note (GRN), pricing only
 * AcceptedQty so damaged or short-delivered units never inflate supplier payables.
 */
exports.createBillFromGrn = (payload = {}, ctx) => {
  const goodsReceiptId = normalizePositiveInt(payload.GoodsReceiptID, "GoodsReceiptID")
  const grn = apRepo.getGoodsReceiptForBilling(goodsReceiptId)
  if (!grn) {
    throw new Error("Goods receipt not found")
  }
  if (grn.Status !== "Posted") {
    throw new Error("Only posted goods receipts can be converted into a supplier bill")
  }

  const existingBill = apRepo.getActiveBillByGrnId(goodsReceiptId)
  if (existingBill) {
    throw new Error(`Goods receipt ${grn.GRNNumber} is already billed under ${existingBill.BillNo}`)
  }

  const acceptedLines = (grn.Lines || []).filter((l) => Number(l.AcceptedQty) > 0)
  if (acceptedLines.length === 0) {
    throw new Error("Goods receipt has no accepted units to bill")
  }

  const overridesByLineId = new Map()
  if (Array.isArray(payload.LineOverrides)) {
    for (const ov of payload.LineOverrides) {
      if (ov?.GoodsReceiptLineID) {
        overridesByLineId.set(Number(ov.GoodsReceiptLineID), ov)
      }
    }
  }

  const billDate = normalizeDate(payload.BillDate, grn.ReceiptDate || localToday(), "BillDate")
  const defaultDue = addDaysToIsoDate(billDate, grn.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS)
  const dueDate = normalizeDate(payload.DueDate, defaultDue, "DueDate")
  if (dueDate < billDate) {
    throw new Error("DueDate cannot be earlier than BillDate")
  }

  const taxAmount = normalizeNonNegativeNumber(payload.TaxAmount, "TaxAmount")
  const discountAmount = normalizeNonNegativeNumber(payload.DiscountAmount, "DiscountAmount")
  const otherCharges = normalizeNonNegativeNumber(payload.OtherCharges, "OtherCharges")

  const builtLines = acceptedLines.map((line) => {
    const ov = overridesByLineId.get(Number(line.GoodsReceiptLineID))
    const unitPrice =
      ov?.UnitPrice !== undefined && ov?.UnitPrice !== null && ov?.UnitPrice !== ""
        ? normalizeNonNegativeNumber(ov.UnitPrice, "Line UnitPrice")
        : normalizeNonNegativeNumber(line.UnitPrice, "UnitPrice")
    const discountPct =
      ov?.DiscountPct !== undefined && ov?.DiscountPct !== null && ov?.DiscountPct !== ""
        ? normalizeNonNegativeNumber(ov.DiscountPct, "Line DiscountPct")
        : normalizeNonNegativeNumber(line.DiscountPct, "DiscountPct")

    if (discountPct > 100) {
      throw new Error("Line DiscountPct cannot exceed 100")
    }

    const qty = Number(line.AcceptedQty)
    const lineTotal = round2(qty * unitPrice * (1 - discountPct / 100))

    return {
      GoodsReceiptLineID: Number(line.GoodsReceiptLineID),
      TyreID: line.TyreID ? Number(line.TyreID) : null,
      BatteryID: line.BatteryID ? Number(line.BatteryID) : null,
      Description: normalizeOptionalText(ov?.Description) || formatGrnLineDescription(line),
      Qty: qty,
      UnitPrice: unitPrice,
      DiscountPct: discountPct,
      LineTotal: lineTotal,
    }
  })

  const subtotal = round2(builtLines.reduce((sum, l) => sum + l.LineTotal, 0))
  const totalAmount = round2(subtotal + taxAmount + otherCharges - discountAmount)
  if (totalAmount < 0) {
    throw new Error("DiscountAmount cannot exceed bill subtotal plus tax and charges")
  }

  const category = isValidBillCategory(grn.Category)
    ? String(grn.Category).toLowerCase()
    : SUPPLIER_BILL_CATEGORIES.TYRE
  const year = Number(billDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const doubleCheck = apRepo.getActiveBillByGrnId(goodsReceiptId)
    if (doubleCheck) {
      throw new Error(`Goods receipt ${grn.GRNNumber} is already billed under ${doubleCheck.BillNo}`)
    }

    const billNo = counterRepo.nextDocumentNumber(AP_DOC_PREFIXES.BILL, year)
    const billId = apRepo.createBill({
      BillNo: billNo,
      SupplierID: Number(grn.SupplierID),
      POID: Number(grn.POID),
      GoodsReceiptID: Number(grn.GoodsReceiptID),
      Category: category,
      SupplierInvoiceNo: normalizeOptionalText(payload.SupplierInvoiceNo),
      BillDate: billDate,
      DueDate: dueDate,
      Subtotal: subtotal,
      TaxAmount: taxAmount,
      DiscountAmount: discountAmount,
      OtherCharges: otherCharges,
      TotalAmount: totalAmount,
      Status: totalAmount === 0 ? SUPPLIER_BILL_STATUSES.PAID : SUPPLIER_BILL_STATUSES.UNPAID,
      Notes: normalizeOptionalText(payload.Notes),
      CreatedBy: actor,
    })

    for (const line of builtLines) {
      apRepo.createBillLine({ BillID: billId, ...line })
    }

    return billId
  })

  const createdId = tx()
  return apRepo.getBillById(createdId)
}

/**
 * Creates a manual / direct Supplier Bill (e.g., freight, demurrage, direct supplier invoice).
 */
exports.createDirectBill = (payload = {}, ctx) => {
  const supplierId = normalizePositiveInt(payload.SupplierID, "SupplierID")
  const supplier = supplierRepo.getSupplierById(supplierId)
  if (!supplier) {
    throw new Error("Supplier not found")
  }

  const category = String(payload.Category || SUPPLIER_BILL_CATEGORIES.GENERAL).toLowerCase()
  if (!isValidBillCategory(category)) {
    throw new Error("Category must be 'tyre', 'battery', or 'general'")
  }

  const rawLines = Array.isArray(payload.Lines) ? payload.Lines : []
  if (rawLines.length === 0) {
    throw new Error("At least one bill line is required")
  }

  const billDate = normalizeDate(payload.BillDate, localToday(), "BillDate")
  const creditDays = Number(supplier.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS)
  const dueDate = normalizeDate(payload.DueDate, addDaysToIsoDate(billDate, creditDays), "DueDate")
  if (dueDate < billDate) {
    throw new Error("DueDate cannot be earlier than BillDate")
  }

  const builtLines = rawLines.map((line, index) => {
    const rowLabel = `Line ${index + 1}`
    const description = normalizeOptionalText(line.Description)
    if (!description) {
      throw new Error(`${rowLabel}: Description is required`)
    }
    const qty = normalizePositiveInt(line.Qty, `${rowLabel} Qty`)
    const unitPrice = normalizeNonNegativeNumber(line.UnitPrice, `${rowLabel} UnitPrice`)
    const discountPct = normalizeNonNegativeNumber(line.DiscountPct ?? 0, `${rowLabel} DiscountPct`)
    if (discountPct > 100) {
      throw new Error(`${rowLabel}: DiscountPct cannot exceed 100`)
    }

    return {
      GoodsReceiptLineID: null,
      TyreID: line.TyreID ? normalizePositiveInt(line.TyreID, `${rowLabel} TyreID`) : null,
      BatteryID: line.BatteryID ? normalizePositiveInt(line.BatteryID, `${rowLabel} BatteryID`) : null,
      Description: description,
      Qty: qty,
      UnitPrice: unitPrice,
      DiscountPct: discountPct,
      LineTotal: round2(qty * unitPrice * (1 - discountPct / 100)),
    }
  })

  const subtotal = round2(builtLines.reduce((sum, l) => sum + l.LineTotal, 0))
  const taxAmount = normalizeNonNegativeNumber(payload.TaxAmount, "TaxAmount")
  const discountAmount = normalizeNonNegativeNumber(payload.DiscountAmount, "DiscountAmount")
  const otherCharges = normalizeNonNegativeNumber(payload.OtherCharges, "OtherCharges")
  const totalAmount = round2(subtotal + taxAmount + otherCharges - discountAmount)

  if (totalAmount <= 0) {
    throw new Error("TotalAmount must be greater than zero")
  }

  const poId = payload.POID ? normalizePositiveInt(payload.POID, "POID") : null
  const year = Number(billDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const billNo = counterRepo.nextDocumentNumber(AP_DOC_PREFIXES.BILL, year)
    const billId = apRepo.createBill({
      BillNo: billNo,
      SupplierID: supplierId,
      POID: poId,
      GoodsReceiptID: null,
      Category: category,
      SupplierInvoiceNo: normalizeOptionalText(payload.SupplierInvoiceNo),
      BillDate: billDate,
      DueDate: dueDate,
      Subtotal: subtotal,
      TaxAmount: taxAmount,
      DiscountAmount: discountAmount,
      OtherCharges: otherCharges,
      TotalAmount: totalAmount,
      Status: SUPPLIER_BILL_STATUSES.UNPAID,
      Notes: normalizeOptionalText(payload.Notes),
      CreatedBy: actor,
    })

    for (const line of builtLines) {
      apRepo.createBillLine({ BillID: billId, ...line })
    }

    return billId
  })

  const createdId = tx()
  return apRepo.getBillById(createdId)
}

/**
 * Records a Supplier Debit Note (supplier rebate, warranty claim, or post-GRN claim)
 * optionally linked to a specific open SupplierBill.
 */
exports.createDebitNote = (payload = {}, ctx) => {
  const supplierId = normalizePositiveInt(payload.SupplierID, "SupplierID")
  const supplier = supplierRepo.getSupplierById(supplierId)
  if (!supplier) throw new Error("Supplier not found")

  const amount = normalizePositiveAmount(payload.Amount, "Debit note amount")
  const reason = normalizeOptionalText(payload.Reason)
  if (!reason || reason.length < 3) {
    throw new Error("A debit note reason (at least 3 characters) is required")
  }

  const debitNoteDate = normalizeDate(payload.DebitNoteDate, localToday(), "DebitNoteDate")
  const billId = payload.BillID ? normalizePositiveInt(payload.BillID, "BillID") : null
  const year = Number(debitNoteDate.slice(0, 4)) || new Date().getFullYear()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    if (billId) {
      const bill = apRepo.getBillById(billId)
      if (!bill) throw new Error("Linked supplier bill not found")
      if (Number(bill.SupplierID) !== supplierId) {
        throw new Error("Linked supplier bill does not belong to the selected supplier")
      }
      if (bill.Status === SUPPLIER_BILL_STATUSES.CANCELLED) {
        throw new Error("Cannot apply a debit note to a cancelled supplier bill")
      }
      if (amount > bill.UnallocatedBalance + 0.005) {
        throw new Error(
          `Debit note amount (${amount.toFixed(2)}) exceeds available unallocated bill balance (${bill.UnallocatedBalance.toFixed(2)})`,
        )
      }
    }

    const debitNoteNo = counterRepo.nextDocumentNumber(AP_DOC_PREFIXES.DEBIT_NOTE, year)
    const id = apRepo.createDebitNote({
      DebitNoteNo: debitNoteNo,
      SupplierID: supplierId,
      BillID: billId,
      DebitNoteDate: debitNoteDate,
      Amount: amount,
      Reason: reason,
      Status: "APPLIED",
      CreatedBy: actor,
    })

    if (billId) {
      exports.recalculateBillStatusInTx(billId)
    }

    return id
  })

  const createdId = tx()
  return apRepo.getDebitNoteById(createdId)
}

/**
 * Cancels a SupplierBill (Manager/Admin/Super Admin only). Blocks cancellation if active
 * payment allocations (CLEARED or PENDING) or APPLIED debit notes exist on the bill.
 */
exports.cancelBill = (id, payload = {}, ctx) => {
  if (!canApproveApOverride(ctx)) {
    throw new Error("Only a Manager or Admin can cancel a supplier bill (violations.approve)")
  }
  const billId = normalizePositiveInt(id, "Bill ID")
  const reason = normalizeOptionalText(payload?.reason ?? payload?.Reason)
  if (!reason || reason.length < 3) {
    throw new Error("A cancellation reason (at least 3 characters) is required")
  }

  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const bill = apRepo.getBillById(billId)
    if (!bill) throw new Error("Supplier bill not found")
    if (bill.Status === SUPPLIER_BILL_STATUSES.CANCELLED) {
      throw new Error("Supplier bill is already cancelled")
    }

    const activeAllocations = (bill.Allocations || []).filter(
      (a) => a.PaymentStatus === "CLEARED" || a.PaymentStatus === "PENDING",
    )
    if (activeAllocations.length > 0) {
      throw new Error(
        "Cannot cancel a supplier bill that has active cleared or pending cheque payments. Reverse the payments first.",
      )
    }

    const activeDebitNotes = (bill.DebitNotes || []).filter((dn) => dn.Status === "APPLIED")
    if (activeDebitNotes.length > 0) {
      throw new Error("Cannot cancel a supplier bill that has applied debit notes")
    }

    apRepo.markBillCancelled(bill.ID, {
      cancelledBy: actor,
      cancelledAt: localNowIso(),
      cancelReason: reason,
    })
  })

  tx()
  return apRepo.getBillById(billId)
}

/**
 * Exports filtered Supplier Bills to RFC 4180 CSV.
 */
exports.exportBillsToCsv = (filters = {}) => {
  const rows = apRepo.getBills(filters)
  const lines = [
    [
      "Bill No",
      "Supplier Code",
      "Supplier Name",
      "Supplier Invoice No",
      "GRN No",
      "PO ID",
      "Category",
      "Bill Date",
      "Due Date",
      "Status",
      "Total Amount (LKR)",
      "Cleared Paid (LKR)",
      "Pending PDC (LKR)",
      "Debit Notes (LKR)",
      "Balance Due (LKR)",
      "Notes",
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const r of rows) {
    lines.push(
      [
        r.BillNo,
        r.SupplierCode,
        r.SupplierName,
        r.SupplierInvoiceNo || "",
        r.GRNNumber || "",
        r.POID || "",
        r.Category,
        r.BillDate,
        r.DueDate,
        r.Status,
        round2(r.TotalAmount).toFixed(2),
        round2(r.ClearedPaidAmount).toFixed(2),
        round2(r.PendingChequeAmount).toFixed(2),
        round2(r.DebitNoteAmount).toFixed(2),
        round2(r.BalanceDue).toFixed(2),
        r.Notes || "",
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  return {
    filename: `supplier-bills-${localToday()}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
