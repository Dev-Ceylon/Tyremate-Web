const db = require("../database/connection")
const expenseRepo = require("../repositories/expenseRepository")
const expenseCategoryRepo = require("../repositories/expenseCategoryRepository")
const branchRepo = require("../repositories/branchRepository")
const bankDetailsRepo = require("../repositories/bankDetailsRepository")
const appSettingsService = require("./appSettingsService")
const { NotFoundError, ValidationError } = require("../errors/appErrors")

const EXPENSE_TYPES = new Set(["OPEX", "CAPEX"])
const PAYMENT_METHODS = new Set(["CASH", "BANK_TRANSFER", "CHEQUE", "CARD"])
const RECURRENCE_INTERVALS = new Set(["MONTHLY", "QUARTERLY", "YEARLY"])
const DEPRECIATION_METHODS = new Set(["NONE", "STRAIGHT_LINE"])
const ASSET_STATUSES = new Set(["ACTIVE", "DISPOSED"])
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

function normalizeDate(value, fieldName) {
  const s = String(value || "").trim().slice(0, 10)
  if (!ISO_DATE_RE.test(s)) {
    throw new ValidationError(`${fieldName} must be in YYYY-MM-DD format`)
  }
  return s
}

function computeMonthsElapsed(startIso, refIso) {
  if (!ISO_DATE_RE.test(String(startIso || "")) || !ISO_DATE_RE.test(String(refIso || ""))) {
    return 0
  }
  const [sy, sm, sd] = startIso.split("-").map(Number)
  const [ry, rm, rd] = refIso.split("-").map(Number)
  let months = (ry - sy) * 12 + (rm - sm)
  if (rd < sd) months -= 1
  return Math.max(0, months)
}

function computeCapexDepreciation(entry, referenceDate = todayIso()) {
  if (!entry || entry.ExpenseType !== "CAPEX") {
    return {
      MonthlyDepreciation: 0,
      MonthsElapsed: 0,
      AccumulatedDepreciation: 0,
      NetBookValue: 0,
    }
  }
  const cost = Number(entry.Amount || 0)
  const salvage = Number(entry.SalvageValue || 0)
  const life = Number(entry.UsefulLifeMonths || 0)
  const method = entry.DepreciationMethod || "NONE"

  if (method !== "STRAIGHT_LINE" || life <= 0) {
    return {
      MonthlyDepreciation: 0,
      MonthsElapsed: 0,
      AccumulatedDepreciation: 0,
      NetBookValue: Math.max(0, cost),
    }
  }

  const depreciableBase = Math.max(0, cost - salvage)
  const monthlyDepreciation = Math.round((depreciableBase / life) * 100) / 100
  const rawElapsed = computeMonthsElapsed(entry.ExpenseDate, referenceDate)
  const monthsElapsed = Math.min(life, rawElapsed)
  const accumulatedDepreciation =
    monthsElapsed >= life
      ? depreciableBase
      : Math.round(monthlyDepreciation * monthsElapsed * 100) / 100
  const netBookValue = Math.max(salvage, Math.round((cost - accumulatedDepreciation) * 100) / 100)

  return {
    MonthlyDepreciation: monthlyDepreciation,
    MonthsElapsed: monthsElapsed,
    AccumulatedDepreciation: accumulatedDepreciation,
    NetBookValue: netBookValue,
  }
}

function decorateExpense(entry, referenceDate = todayIso()) {
  if (!entry) return null
  return {
    ...entry,
    ...computeCapexDepreciation(entry, referenceDate),
  }
}

function actorName(user) {
  if (!user) return null
  return user.displayName || user.username || null
}

function validateAndNormalizeEntry(payload = {}, existing = null) {
  const expenseType = existing
    ? existing.ExpenseType
    : String(payload.expenseType ?? payload.ExpenseType ?? "").trim().toUpperCase()
  if (!EXPENSE_TYPES.has(expenseType)) {
    throw new ValidationError("ExpenseType must be OPEX or CAPEX")
  }

  const categoryId = Number(payload.categoryId ?? payload.CategoryId)
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    throw new ValidationError("Valid CategoryId is required")
  }
  const category = expenseCategoryRepo.getById(categoryId)
  if (!category) {
    throw new NotFoundError("Expense category not found")
  }
  if (category.ExpenseType !== expenseType) {
    throw new ValidationError(`Category "${category.Name}" belongs to ${category.ExpenseType}, not ${expenseType}`)
  }

  const title = String(payload.title ?? payload.Title ?? "").trim()
  if (!title) {
    throw new ValidationError("Expense title is required")
  }

  const amount = Number(payload.amount ?? payload.Amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ValidationError("Amount must be greater than 0")
  }

  const expenseDate = normalizeDate(payload.expenseDate ?? payload.ExpenseDate ?? todayIso(), "ExpenseDate")

  const branchIdRaw = payload.branchId ?? payload.BranchId
  let branchId = null
  if (branchIdRaw !== undefined && branchIdRaw !== null && branchIdRaw !== "") {
    const parsedBranchId = Number(branchIdRaw)
    if (!Number.isInteger(parsedBranchId) || parsedBranchId <= 0 || !branchRepo.getBranchById(parsedBranchId)) {
      throw new NotFoundError("Selected branch not found")
    }
    branchId = parsedBranchId
  }

  const paymentMethod = String(payload.paymentMethod ?? payload.PaymentMethod ?? "CASH").trim().toUpperCase()
  if (!PAYMENT_METHODS.has(paymentMethod)) {
    throw new ValidationError("Invalid payment method")
  }

  const bankDetailIdRaw = payload.bankDetailId ?? payload.BankDetailId
  let bankDetailId = null
  if (bankDetailIdRaw !== undefined && bankDetailIdRaw !== null && bankDetailIdRaw !== "") {
    const parsedBankId = Number(bankDetailIdRaw)
    if (!Number.isInteger(parsedBankId) || parsedBankId <= 0 || !bankDetailsRepo.getBankDetailsById(parsedBankId)) {
      throw new NotFoundError("Selected bank account not found")
    }
    bankDetailId = parsedBankId
  }

  let isRecurring = 0
  let recurrenceInterval = null
  let nextDueDate = null
  let assetName = null
  let assetTag = null
  let usefulLifeMonths = null
  let salvageValue = 0
  let depreciationMethod = "NONE"
  let assetStatus = null

  if (expenseType === "OPEX") {
    isRecurring = payload.isRecurring ?? payload.IsRecurring ? 1 : 0
    if (isRecurring) {
      const interval = String(payload.recurrenceInterval ?? payload.RecurrenceInterval ?? "").trim().toUpperCase()
      if (!RECURRENCE_INTERVALS.has(interval)) {
        throw new ValidationError("RecurrenceInterval must be MONTHLY, QUARTERLY, or YEARLY")
      }
      recurrenceInterval = interval
      const nextDueRaw = payload.nextDueDate ?? payload.NextDueDate
      if (nextDueRaw) {
        nextDueDate = normalizeDate(nextDueRaw, "NextDueDate")
      }
    }
  } else {
    assetName = String(payload.assetName ?? payload.AssetName ?? title).trim()
    if (!assetName) {
      throw new ValidationError("Asset name is required for CAPEX entries")
    }
    const rawTag = String(payload.assetTag ?? payload.AssetTag ?? "").trim()
    assetTag = rawTag || null

    depreciationMethod = String(
      payload.depreciationMethod ?? payload.DepreciationMethod ?? "STRAIGHT_LINE",
    ).trim().toUpperCase()
    if (!DEPRECIATION_METHODS.has(depreciationMethod)) {
      throw new ValidationError("DepreciationMethod must be NONE or STRAIGHT_LINE")
    }

    salvageValue = Number(payload.salvageValue ?? payload.SalvageValue ?? 0)
    if (!Number.isFinite(salvageValue) || salvageValue < 0 || salvageValue >= amount) {
      throw new ValidationError("SalvageValue must be at least 0 and less than Amount")
    }

    if (depreciationMethod === "STRAIGHT_LINE") {
      const life = Math.floor(Number(payload.usefulLifeMonths ?? payload.UsefulLifeMonths ?? 0))
      if (!Number.isInteger(life) || life <= 0 || life > 600) {
        throw new ValidationError("UsefulLifeMonths must be between 1 and 600 for straight-line depreciation")
      }
      usefulLifeMonths = life
    }

    const rawAssetStatus = String(payload.assetStatus ?? payload.AssetStatus ?? "ACTIVE").trim().toUpperCase()
    if (!ASSET_STATUSES.has(rawAssetStatus)) {
      throw new ValidationError("AssetStatus must be ACTIVE or DISPOSED")
    }
    assetStatus = rawAssetStatus
  }

  return {
    ExpenseType: expenseType,
    CategoryId: categoryId,
    BranchId: branchId,
    ExpenseDate: expenseDate,
    Title: title,
    VendorName: String(payload.vendorName ?? payload.VendorName ?? "").trim() || null,
    InvoiceNo: String(payload.invoiceNo ?? payload.InvoiceNo ?? "").trim() || null,
    Amount: Math.round(amount * 100) / 100,
    PaymentMethod: paymentMethod,
    BankDetailId: bankDetailId,
    PaymentRef: String(payload.paymentRef ?? payload.PaymentRef ?? "").trim() || null,
    Notes: String(payload.notes ?? payload.Notes ?? "").trim() || null,
    IsRecurring: isRecurring,
    RecurrenceInterval: recurrenceInterval,
    NextDueDate: nextDueDate,
    AssetName: assetName,
    AssetTag: assetTag,
    UsefulLifeMonths: usefulLifeMonths,
    SalvageValue: Math.round(salvageValue * 100) / 100,
    DepreciationMethod: depreciationMethod,
    AssetStatus: assetStatus,
  }
}

exports.listCategories = (options = {}) => {
  return expenseCategoryRepo.list(options)
}

exports.createCategory = (payload = {}) => {
  const expenseType = String(payload.expenseType ?? payload.ExpenseType ?? "").trim().toUpperCase()
  if (!EXPENSE_TYPES.has(expenseType)) {
    throw new ValidationError("ExpenseType must be OPEX or CAPEX")
  }
  const code = String(payload.code ?? payload.Code ?? "").trim().toUpperCase()
  const name = String(payload.name ?? payload.Name ?? "").trim()
  if (!code || !/^[A-Z0-9_-]{2,32}$/.test(code)) {
    throw new ValidationError("Category code must be 2-32 alphanumeric characters (- or _ allowed)")
  }
  if (!name) {
    throw new ValidationError("Category name is required")
  }
  if (expenseCategoryRepo.getByCode(code)) {
    throw new ValidationError(`Category code "${code}" already exists`)
  }
  return expenseCategoryRepo.create({
    code,
    name,
    expenseType,
    description: payload.description ?? payload.Description ?? null,
  })
}

exports.updateCategory = (id, payload = {}) => {
  const existing = expenseCategoryRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense category not found")
  }
  const name = String(payload.name ?? payload.Name ?? "").trim()
  if (!name) {
    throw new ValidationError("Category name is required")
  }
  return expenseCategoryRepo.update(id, {
    name,
    description: payload.description ?? payload.Description ?? null,
  })
}

exports.toggleCategory = (id, isActive) => {
  const existing = expenseCategoryRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense category not found")
  }
  return expenseCategoryRepo.setActive(id, isActive)
}

exports.getPaged = (filters = {}) => {
  const res = expenseRepo.getPaged(filters)
  const refDate = todayIso()
  return {
    ...res,
    items: res.items.map((item) => decorateExpense(item, refDate)),
  }
}

exports.getById = (id) => {
  const entry = expenseRepo.getById(id)
  if (!entry) {
    throw new NotFoundError("Expense entry not found")
  }
  return decorateExpense(entry)
}

exports.getSummary = (filters = {}) => {
  const base = expenseRepo.getSummary(filters)
  const capexAssets = expenseRepo.getActiveCapexAssets({ branchId: filters.branchId })
  const refDate = todayIso()

  let activeCapexNetBookValue = 0
  let monthlyDepreciationTotal = 0
  for (const asset of capexAssets) {
    const dep = computeCapexDepreciation({ ...asset, ExpenseType: "CAPEX" }, refDate)
    activeCapexNetBookValue += dep.NetBookValue
    if (dep.MonthsElapsed < Number(asset.UsefulLifeMonths || 0)) {
      monthlyDepreciationTotal += dep.MonthlyDepreciation
    }
  }

  return {
    ...base,
    activeCapexNetBookValue: Math.round(activeCapexNetBookValue * 100) / 100,
    monthlyDepreciationTotal: Math.round(monthlyDepreciationTotal * 100) / 100,
  }
}

exports.create = (payload = {}, context = {}) => {
  const normalized = validateAndNormalizeEntry(payload)
  const user = context.user || null
  const requestedStatus = String(payload.initialStatus ?? payload.InitialStatus ?? "PENDING").trim().toUpperCase()
  const canApprove =
    user &&
    (user.permissions?.includes("*") ||
      user.permissions?.includes("god") ||
      user.permissions?.includes("expense.approve"))

  let status = "PENDING"
  let approvedBy = null
  let approvedByName = null
  let approvedAt = null
  let paidDate = null

  if ((requestedStatus === "APPROVED" || requestedStatus === "PAID") && canApprove) {
    status = requestedStatus
    approvedBy = user.id ?? null
    approvedByName = actorName(user)
    approvedAt = new Date().toISOString()
    if (requestedStatus === "PAID") {
      paidDate = payload.paidDate ?? payload.PaidDate
        ? normalizeDate(payload.paidDate ?? payload.PaidDate, "PaidDate")
        : normalized.ExpenseDate
    }
  }

  const runTx = db.transaction(() => {
    const year = normalized.ExpenseDate.slice(0, 4)
    const prefix = `${normalized.ExpenseType === "CAPEX" ? "CPX" : "OPX"}-${year}-`
    const seq = expenseRepo.getNextSequenceForPrefix(prefix)
    const expenseNo = `${prefix}${String(seq).padStart(5, "0")}`

    return expenseRepo.create({
      ...normalized,
      ExpenseNo: expenseNo,
      Status: status,
      PaidDate: paidDate,
      CreatedBy: user?.id ?? null,
      CreatedByName: actorName(user),
      ApprovedBy: approvedBy,
      ApprovedByName: approvedByName,
      ApprovedAt: approvedAt,
    })
  })

  return decorateExpense(runTx())
}

exports.update = (id, payload = {}) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status === "PAID" || existing.Status === "VOID") {
    throw new ValidationError(`Cannot edit a ${existing.Status} expense entry`)
  }
  const normalized = validateAndNormalizeEntry(payload, existing)
  const nextStatus = existing.Status === "REJECTED" ? "PENDING" : existing.Status

  return decorateExpense(
    expenseRepo.update(id, {
      ...normalized,
      Status: nextStatus,
      PaidDate: existing.PaidDate,
    }),
  )
}

exports.approve = (id, context = {}) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status !== "PENDING") {
    throw new ValidationError(`Only PENDING expenses can be approved (current: ${existing.Status})`)
  }
  const user = context.user || null
  return decorateExpense(
    expenseRepo.updateStatus(id, {
      status: "APPROVED",
      approvedBy: user?.id ?? null,
      approvedByName: actorName(user),
      approvedAt: new Date().toISOString(),
    }),
  )
}

exports.reject = (id, context = {}) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status !== "PENDING") {
    throw new ValidationError(`Only PENDING expenses can be rejected (current: ${existing.Status})`)
  }
  const user = context.user || null
  return decorateExpense(
    expenseRepo.updateStatus(id, {
      status: "REJECTED",
      approvedBy: user?.id ?? null,
      approvedByName: actorName(user),
      approvedAt: new Date().toISOString(),
    }),
  )
}

exports.markPaid = (id, paymentPayload = {}) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status !== "APPROVED") {
    throw new ValidationError(`Only APPROVED expenses can be marked as PAID (current: ${existing.Status})`)
  }

  const paidDate = normalizeDate(paymentPayload.paidDate ?? paymentPayload.PaidDate ?? todayIso(), "PaidDate")
  const paymentMethod = paymentPayload.paymentMethod ?? paymentPayload.PaymentMethod
    ? String(paymentPayload.paymentMethod ?? paymentPayload.PaymentMethod).trim().toUpperCase()
    : null
  if (paymentMethod && !PAYMENT_METHODS.has(paymentMethod)) {
    throw new ValidationError("Invalid payment method")
  }

  const bankDetailIdRaw = paymentPayload.bankDetailId ?? paymentPayload.BankDetailId
  let bankDetailId = null
  if (bankDetailIdRaw !== undefined && bankDetailIdRaw !== null && bankDetailIdRaw !== "") {
    bankDetailId = Number(bankDetailIdRaw)
    if (!Number.isInteger(bankDetailId) || bankDetailId <= 0 || !bankDetailsRepo.getBankDetailsById(bankDetailId)) {
      throw new NotFoundError("Selected bank account not found")
    }
  }

  const paymentRef = String(paymentPayload.paymentRef ?? paymentPayload.PaymentRef ?? "").trim() || null

  return decorateExpense(
    expenseRepo.updateStatus(id, {
      status: "PAID",
      paidDate,
      paymentMethod,
      bankDetailId,
      paymentRef,
    }),
  )
}

exports.voidExpense = (id) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status === "VOID") {
    throw new ValidationError("Expense entry is already void")
  }
  return decorateExpense(
    expenseRepo.updateStatus(id, {
      status: "VOID",
    }),
  )
}

exports.remove = (id) => {
  const existing = expenseRepo.getById(id)
  if (!existing) {
    throw new NotFoundError("Expense entry not found")
  }
  if (existing.Status === "PAID") {
    throw new ValidationError("Paid expenses cannot be deleted; void the entry instead")
  }
  expenseRepo.remove(id)
  return { success: true }
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '""'
  const str = String(value)
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

exports.exportCsv = (filters = {}) => {
  let companyName = "TYREMATE"
  try {
    companyName = (appSettingsService.getBusinessConfig().businessName || "TYREMATE").toUpperCase()
  } catch {
    companyName = "TYREMATE"
  }

  const rows = expenseRepo.getForExport(filters, 1000).map((r) => decorateExpense(r))
  const headers = [
    "Expense No",
    "Type",
    "Date",
    "Title",
    "Category",
    "Branch",
    "Vendor",
    "Invoice No",
    "Amount (LKR)",
    "Payment Method",
    "Status",
    "Paid Date",
    "Asset Name",
    "Asset Tag",
    "Monthly Dep.",
    "Net Book Value",
  ]

  const csvRows = [
    [`${companyName} - OPEX & CAPEX LEDGER`],
    [`Generated: ${new Date().toISOString()}`],
    headers,
    ...rows.map((r) => [
      r.ExpenseNo,
      r.ExpenseType,
      r.ExpenseDate,
      r.Title,
      r.CategoryName,
      r.BranchName || "Head Office / All",
      r.VendorName || "",
      r.InvoiceNo || "",
      Number(r.Amount || 0).toFixed(2),
      r.PaymentMethod,
      r.Status,
      r.PaidDate || "",
      r.AssetName || "",
      r.AssetTag || "",
      r.ExpenseType === "CAPEX" ? Number(r.MonthlyDepreciation || 0).toFixed(2) : "",
      r.ExpenseType === "CAPEX" ? Number(r.NetBookValue || 0).toFixed(2) : "",
    ]),
  ]

  return {
    filename: `Opex_Capex_Ledger_${todayIso()}.csv`,
    csvContent: csvRows.map((line) => line.map(escapeCsvCell).join(",")).join("\r\n"),
    mimeType: "text/csv",
  }
}

function fmtCurrency(val) {
  return Number(val || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

exports.buildVoucherPrintData = (id) => {
  const entry = exports.getById(id)
  return {
    expenseNo: entry.ExpenseNo,
    expenseTypeLabel: entry.ExpenseType === "CAPEX" ? "CAPEX (Capital Expenditure)" : "OPEX (Operating Expense)",
    status: entry.Status,
    printedAt: new Date().toLocaleString(),
    title: entry.Title,
    categoryName: entry.CategoryName,
    categoryCode: entry.CategoryCode,
    expenseDate: entry.ExpenseDate,
    branchName: entry.BranchName || "All Branches / Head Office",
    vendorName: entry.VendorName || "-",
    invoiceNo: entry.InvoiceNo || "-",
    amountFormatted: fmtCurrency(entry.Amount),
    paymentMethod: entry.PaymentMethod,
    bankName: entry.BankName ? `${entry.BankName}${entry.BankAccountNumber ? ` (${entry.BankAccountNumber})` : ""}` : "-",
    paymentRef: entry.PaymentRef || "-",
    paidDate: entry.PaidDate || "-",
    approvedByName: entry.ApprovedByName || "Pending",
    createdByName: entry.CreatedByName || "System",
    isCapex: entry.ExpenseType === "CAPEX",
    assetName: entry.AssetName || "-",
    assetTag: entry.AssetTag || "-",
    depreciationMethod: entry.DepreciationMethod || "NONE",
    usefulLifeMonths: entry.UsefulLifeMonths || "-",
    salvageValueFormatted: fmtCurrency(entry.SalvageValue),
    monthlyDepreciationFormatted: fmtCurrency(entry.MonthlyDepreciation),
    netBookValueFormatted: fmtCurrency(entry.NetBookValue),
    notes: entry.Notes || "",
  }
}

exports.computeCapexDepreciation = computeCapexDepreciation
