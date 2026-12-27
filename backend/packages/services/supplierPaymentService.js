const db = require("../database/connection")
const apRepo = require("../repositories/supplierPayablesRepository")
const supplierRepo = require("../repositories/supplierRepository")
const bankDetailsRepo = require("../repositories/bankDetailsRepository")
const counterRepo = require("../repositories/stockDocumentCounterRepository")
const supplierBillService = require("./supplierBillService")
const {
  SUPPLIER_PAYMENT_METHODS,
  SUPPLIER_PAYMENT_METHOD_LABELS,
  SUPPLIER_PAYMENT_STATUSES,
  SUPPLIER_BILL_STATUSES,
  AP_DOC_PREFIXES,
  isValidPaymentMethod,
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

exports.getPayments = (filters = {}) => {
  return apRepo.getPayments(filters)
}

exports.getPaymentById = (id) => {
  const paymentId = normalizePositiveInt(id, "Payment ID")
  const payment = apRepo.getPaymentById(paymentId)
  if (!payment) throw new Error("Supplier payment not found")
  return payment
}

/**
 * Records an outgoing Supplier Payment (Cash, Bank Transfer, or Cheque/PDC) with either:
 *  - Explicit per-bill `Allocations: [{ BillID, AllocatedAmount }]`
 *  - `autoAllocate: true` (FIFO allocation across oldest unpaid bills by DueDate)
 *  - On-account payment (no allocations; reduces overall supplier NetPayableBalance)
 *
 * Cash & Bank Transfer default to CLEARED; Cheque defaults to PENDING until cleared
 * (unless `markCleared: true` is explicitly passed).
 */
exports.recordPayment = (payload = {}, ctx) => {
  const supplierId = normalizePositiveInt(payload.SupplierID, "SupplierID")
  const supplier = supplierRepo.getSupplierById(supplierId)
  if (!supplier) {
    throw new Error("Supplier not found")
  }

  const method = String(payload.PaymentMethod || "").trim().toUpperCase()
  if (!isValidPaymentMethod(method)) {
    throw new Error("PaymentMethod must be CASH, BANK_TRANSFER, or CHEQUE")
  }

  const amount = normalizePositiveAmount(payload.Amount, "Payment amount")
  const paymentDate = normalizeDate(payload.PaymentDate, localToday(), "PaymentDate")

  let chequeNumber = normalizeOptionalText(payload.ChequeNumber)
  let chequeDate = null
  let bankName = normalizeOptionalText(payload.BankName)
  if (method === SUPPLIER_PAYMENT_METHODS.CHEQUE) {
    if (!chequeNumber) {
      throw new Error("ChequeNumber is required for cheque payments")
    }
    chequeDate = normalizeDate(payload.ChequeDate, null, "ChequeDate")
    if (!chequeDate) {
      throw new Error("ChequeDate (YYYY-MM-DD) is required for cheque payments")
    }
  } else {
    chequeNumber = null
    chequeDate = null
  }

  let bankDetailsId = null
  if (payload.BankDetailsID !== undefined && payload.BankDetailsID !== null && payload.BankDetailsID !== "") {
    bankDetailsId = normalizePositiveInt(payload.BankDetailsID, "BankDetailsID")
    const bankRow = bankDetailsRepo.getBankDetailsById(bankDetailsId)
    if (!bankRow) {
      throw new Error("Selected bank account was not found")
    }
    if (!bankName) bankName = bankRow.BankName
  }

  const status =
    method === SUPPLIER_PAYMENT_METHODS.CHEQUE && payload.markCleared !== true
      ? SUPPLIER_PAYMENT_STATUSES.PENDING
      : SUPPLIER_PAYMENT_STATUSES.CLEARED

  const actor = actorLabel(ctx)
  const year = Number(paymentDate.slice(0, 4)) || new Date().getFullYear()

  const tx = db.transaction(() => {
    const resolvedAllocations = []

    if (Array.isArray(payload.Allocations) && payload.Allocations.length > 0) {
      const seenBillIds = new Set()
      let allocatedTotal = 0

      for (let i = 0; i < payload.Allocations.length; i += 1) {
        const entry = payload.Allocations[i]
        const rowLabel = `Allocation ${i + 1}`
        const billId = normalizePositiveInt(entry.BillID, `${rowLabel} BillID`)
        if (seenBillIds.has(billId)) {
          throw new Error(`${rowLabel}: Duplicate bill in payment allocation`)
        }
        seenBillIds.add(billId)

        const allocAmount = normalizePositiveAmount(entry.AllocatedAmount, `${rowLabel} AllocatedAmount`)
        const bill = apRepo.getBillById(billId)
        if (!bill) {
          throw new Error(`${rowLabel}: Supplier bill #${billId} not found`)
        }
        if (Number(bill.SupplierID) !== supplierId) {
          throw new Error(`${rowLabel}: Bill ${bill.BillNo} does not belong to this supplier`)
        }
        if (bill.Status === SUPPLIER_BILL_STATUSES.CANCELLED || bill.Status === SUPPLIER_BILL_STATUSES.PAID) {
          throw new Error(`${rowLabel}: Bill ${bill.BillNo} is ${bill.Status} and cannot receive allocations`)
        }
        if (allocAmount > bill.UnallocatedBalance + 0.005) {
          throw new Error(
            `${rowLabel}: Allocated amount (${allocAmount.toFixed(2)}) exceeds available balance (${bill.UnallocatedBalance.toFixed(2)}) on ${bill.BillNo}`,
          )
        }

        allocatedTotal = round2(allocatedTotal + allocAmount)
        resolvedAllocations.push({ BillID: billId, AllocatedAmount: allocAmount })
      }

      if (allocatedTotal > amount + 0.005) {
        throw new Error(
          `Total allocated amount (${allocatedTotal.toFixed(2)}) cannot exceed payment amount (${amount.toFixed(2)})`,
        )
      }
    } else if (payload.autoAllocate === true) {
      // FIFO allocation across oldest open bills (DueDate ASC, ID ASC)
      const openBills = apRepo.getOpenBillsForAging({ supplierId })
      let remaining = amount
      for (const bill of openBills) {
        if (remaining <= 0.005) break
        const allocatable = round2(bill.UnallocatedBalance)
        if (allocatable <= 0.005) continue
        const applyAmt = round2(Math.min(remaining, allocatable))
        resolvedAllocations.push({ BillID: bill.ID, AllocatedAmount: applyAmt })
        remaining = round2(remaining - applyAmt)
      }
    }

    const paymentNo = counterRepo.nextDocumentNumber(AP_DOC_PREFIXES.PAYMENT, year)
    const paymentId = apRepo.createPayment({
      PaymentNo: paymentNo,
      SupplierID: supplierId,
      PaymentDate: paymentDate,
      PaymentMethod: method,
      Amount: amount,
      Status: status,
      BankDetailsID: bankDetailsId,
      ReferenceNo: normalizeOptionalText(payload.ReferenceNo),
      ChequeNumber: chequeNumber,
      ChequeDate: chequeDate,
      BankName: bankName,
      ClearedAt: status === SUPPLIER_PAYMENT_STATUSES.CLEARED ? localNowIso() : null,
      ClearedBy: status === SUPPLIER_PAYMENT_STATUSES.CLEARED ? actor : null,
      Notes: normalizeOptionalText(payload.Notes),
      CreatedBy: actor,
    })

    for (const alloc of resolvedAllocations) {
      apRepo.createPaymentAllocation({
        PaymentID: paymentId,
        BillID: alloc.BillID,
        AllocatedAmount: alloc.AllocatedAmount,
      })
      supplierBillService.recalculateBillStatusInTx(alloc.BillID)
    }

    return paymentId
  })

  const createdId = tx()
  return apRepo.getPaymentById(createdId)
}

/**
 * Marks a PENDING supplier cheque / PDC as CLEARED and recalculates every allocated bill's status.
 */
exports.clearCheque = (id, payload = {}, ctx) => {
  const paymentId = normalizePositiveInt(id, "Payment ID")
  const clearedAt = payload?.clearedDate
    ? `${normalizeDate(payload.clearedDate, localToday(), "ClearedDate")} 00:00:00`
    : localNowIso()
  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const payment = apRepo.getPaymentById(paymentId)
    if (!payment) throw new Error("Supplier payment not found")
    if (payment.PaymentMethod !== SUPPLIER_PAYMENT_METHODS.CHEQUE) {
      throw new Error("Only cheque payments can be marked cleared")
    }
    if (payment.Status !== SUPPLIER_PAYMENT_STATUSES.PENDING) {
      throw new Error(`Only PENDING cheques can be cleared (current status: ${payment.Status})`)
    }

    apRepo.markPaymentCleared(payment.ID, {
      clearedBy: actor,
      clearedAt,
    })

    for (const alloc of payment.Allocations || []) {
      supplierBillService.recalculateBillStatusInTx(alloc.BillID)
    }
  })

  tx()
  return apRepo.getPaymentById(paymentId)
}

/**
 * Marks a cheque as BOUNCED or reverses/cancels a payment (Manager/Admin/Super Admin only),
 * automatically reopening affected SupplierBill statuses.
 */
exports.bounceOrCancelPayment = (id, payload = {}, ctx) => {
  if (!canApproveApOverride(ctx)) {
    throw new Error("Only a Manager or Admin can bounce or cancel a supplier payment (violations.approve)")
  }

  const paymentId = normalizePositiveInt(id, "Payment ID")
  const targetStatus = String(payload?.status || SUPPLIER_PAYMENT_STATUSES.CANCELLED).trim().toUpperCase()
  if (
    targetStatus !== SUPPLIER_PAYMENT_STATUSES.BOUNCED &&
    targetStatus !== SUPPLIER_PAYMENT_STATUSES.CANCELLED
  ) {
    throw new Error("Status must be BOUNCED or CANCELLED")
  }

  const reason = normalizeOptionalText(payload?.reason ?? payload?.Reason)
  if (!reason || reason.length < 3) {
    throw new Error("A reason (at least 3 characters) is required to bounce or cancel a payment")
  }

  const actor = actorLabel(ctx)

  const tx = db.transaction(() => {
    const payment = apRepo.getPaymentById(paymentId)
    if (!payment) throw new Error("Supplier payment not found")
    if (
      payment.Status === SUPPLIER_PAYMENT_STATUSES.BOUNCED ||
      payment.Status === SUPPLIER_PAYMENT_STATUSES.CANCELLED
    ) {
      throw new Error(`Supplier payment is already ${payment.Status}`)
    }
    if (
      targetStatus === SUPPLIER_PAYMENT_STATUSES.BOUNCED &&
      payment.PaymentMethod !== SUPPLIER_PAYMENT_METHODS.CHEQUE
    ) {
      throw new Error("Only cheque payments can be marked BOUNCED")
    }

    apRepo.markPaymentBouncedOrCancelled(payment.ID, {
      status: targetStatus,
      cancelledBy: actor,
      cancelledAt: localNowIso(),
      cancelReason: reason,
    })

    for (const alloc of payment.Allocations || []) {
      supplierBillService.recalculateBillStatusInTx(alloc.BillID)
    }
  })

  tx()
  return apRepo.getPaymentById(paymentId)
}

/**
 * Exports filtered Supplier Payments & PDCs to RFC 4180 CSV.
 */
exports.exportPaymentsToCsv = (filters = {}) => {
  const rows = apRepo.getPayments(filters)
  const lines = [
    [
      "Payment No",
      "Payment Date",
      "Supplier Code",
      "Supplier Name",
      "Method",
      "Status",
      "Amount (LKR)",
      "Allocated (LKR)",
      "Unallocated (LKR)",
      "Reference No",
      "Cheque No",
      "Cheque Date",
      "Bank Name",
      "Cleared At",
      "Notes",
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const r of rows) {
    lines.push(
      [
        r.PaymentNo,
        r.PaymentDate,
        r.SupplierCode,
        r.SupplierName,
        SUPPLIER_PAYMENT_METHOD_LABELS[r.PaymentMethod] || r.PaymentMethod,
        r.Status,
        round2(r.Amount).toFixed(2),
        round2(r.AllocatedAmount).toFixed(2),
        round2(r.UnallocatedAmount).toFixed(2),
        r.ReferenceNo || "",
        r.ChequeNumber || "",
        r.ChequeDate || "",
        r.BankName || r.AccountBankName || "",
        r.ClearedAt || "",
        r.Notes || "",
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  return {
    filename: `supplier-payments-${localToday()}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
