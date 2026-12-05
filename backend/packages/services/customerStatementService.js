const statementRepo = require("../repositories/customerStatementRepository")
const arAgingService = require("./arAgingService")

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

const localToday = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

const firstDayOfCurrentMonth = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    "01",
  ].join("-")
}

const normalizeDateOrDefault = (value, fallback) => {
  if (value && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  return fallback
}

const escapeCsv = (value) => {
  const str = value === null || value === undefined ? "" : String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Generates a full Customer Account Statement with:
 * - Opening Balance brought forward (transactions strictly before `fromDate`)
 * - Chronological Debit/Credit transactions between `fromDate` and `toDate` with Running Balance
 * - Closing Balance as of `toDate`
 * - 5-bucket AR Aging Footer as of `toDate`
 * - Pending uncleared cheques summary (informational, does not prematurely reduce balance)
 */
exports.getCustomerStatement = (params = {}) => {
  const customerId = Number(params.customerId)
  if (!Number.isInteger(customerId) || customerId <= 0) {
    throw new Error("Valid customer id is required")
  }

  const toDate = normalizeDateOrDefault(params.toDate, localToday())
  const fromDate = normalizeDateOrDefault(params.fromDate, firstDayOfCurrentMonth())

  if (fromDate > toDate) {
    throw new Error("From date cannot be after To date")
  }

  const profile = statementRepo.getCustomerStatementProfile(customerId)
  if (!profile) {
    throw new Error("Customer not found")
  }

  const invoices = statementRepo.getStatementInvoices(customerId, toDate)
  const linkedPayments = statementRepo.getStatementInvoicePayments(customerId, toDate)

  // Track total settled linked payments per invoice so inline AmountPaid (direct invoices)
  // is captured accurately without double-counting.
  const settledLinkedByInvoice = new Map()
  const pendingCheques = []
  const allEntries = []

  for (const p of linkedPayments) {
    const amount = round2(p.AmountApplied)
    if (amount <= 0.005) continue

    if (Number(p.IsSettled) === 0) {
      pendingCheques.push({
        PaymentID: Number(p.PaymentID),
        InvoiceID: Number(p.InvoiceID),
        InvoiceNumber: p.InvoiceNumber || `INV-${p.InvoiceID}`,
        PaymentDate: p.PaymentDate,
        ChequeNumber: p.ChequeNumber || "",
        ChequeDate: p.ChequeDate || "",
        BankName: p.ChequeBankName || "",
        Amount: amount,
      })
      continue
    }

    settledLinkedByInvoice.set(
      p.InvoiceID,
      round2((settledLinkedByInvoice.get(p.InvoiceID) || 0) + amount),
    )

    const refLabel =
      p.PaymentMethod === "Cheque" && p.ChequeNumber
        ? `CHQ-${p.ChequeNumber}`
        : `PAY-${p.PaymentID}`
    const methodDetail =
      p.PaymentMethod === "Cheque" && p.ChequeNumber
        ? `Cheque #${p.ChequeNumber} (Cleared)`
        : p.PaymentMethod

    allEntries.push({
      Date: p.PaymentDate,
      SortOrder: 2, // Debits (1) before Credits (2) on same date
      SortId: Number(p.LinkID),
      Type: "PAYMENT",
      TypeLabel: "Payment",
      Reference: refLabel,
      InvoiceID: Number(p.InvoiceID),
      InvoiceNumber: p.InvoiceNumber || `INV-${p.InvoiceID}`,
      DueDate: null,
      Description: `${methodDetail} — ${p.InvoiceNumber || `INV-${p.InvoiceID}`}`,
      Debit: 0,
      Credit: amount,
    })
  }

  for (const inv of invoices) {
    const invTotal = round2(inv.Total)
    const invNumber = inv.InvoiceNumber || `INV-${inv.InvoiceID}`

    if (Number(inv.IsCreditNote) === 1) {
      allEntries.push({
        Date: inv.InvoiceDate,
        SortOrder: 2,
        SortId: Number(inv.InvoiceID),
        Type: "CREDIT_NOTE",
        TypeLabel: "Credit Note",
        Reference: invNumber,
        InvoiceID: Number(inv.InvoiceID),
        InvoiceNumber: invNumber,
        DueDate: null,
        Description: inv.CreditNoteOfNumber
          ? `Credit Note for ${inv.CreditNoteOfNumber}${inv.Notes ? ` — ${inv.Notes}` : ""}`
          : `Credit Note${inv.Notes ? ` — ${inv.Notes}` : ""}`,
        Debit: 0,
        Credit: invTotal,
      })
      continue
    }

    // Standard Invoice = Debit
    const sourcePart = inv.SourceName || inv.SourceType || "Invoice"
    allEntries.push({
      Date: inv.InvoiceDate,
      SortOrder: 1,
      SortId: Number(inv.InvoiceID),
      Type: "INVOICE",
      TypeLabel: "Invoice",
      Reference: invNumber,
      InvoiceID: Number(inv.InvoiceID),
      InvoiceNumber: invNumber,
      DueDate: inv.DueDate ?? null,
      Description: `${sourcePart}${inv.SourceID ? ` #${inv.SourceID}` : ""}${inv.DueDate ? ` (Due ${inv.DueDate})` : ""}`,
      Debit: invTotal,
      Credit: 0,
    })

    // Inline initial payment recorded directly on Invoice (without InvoicePaymentLink)
    const linkedPaid = settledLinkedByInvoice.get(inv.InvoiceID) || 0
    const inlinePaid = round2(round2(inv.AmountPaid) - linkedPaid)
    if (inlinePaid > 0.005) {
      allEntries.push({
        Date: inv.InvoiceDate,
        SortOrder: 2,
        SortId: Number(inv.InvoiceID) * 100000,
        Type: "PAYMENT",
        TypeLabel: "Payment",
        Reference: `PAY-${invNumber}`,
        InvoiceID: Number(inv.InvoiceID),
        InvoiceNumber: invNumber,
        DueDate: null,
        Description: `Payment Recorded — ${invNumber}`,
        Debit: 0,
        Credit: inlinePaid,
      })
    }
  }

  // Sort chronologically
  allEntries.sort((a, b) => {
    if (a.Date !== b.Date) return a.Date.localeCompare(b.Date)
    if (a.SortOrder !== b.SortOrder) return a.SortOrder - b.SortOrder
    return a.SortId - b.SortId
  })

  // Partition into Opening Balance (< fromDate) and Period Entries (fromDate .. toDate)
  let openingBalance = 0
  const periodEntries = []
  let periodDebits = 0
  let periodCredits = 0

  for (const entry of allEntries) {
    if (entry.Date < fromDate) {
      openingBalance = round2(openingBalance + entry.Debit - entry.Credit)
    } else {
      periodEntries.push(entry)
    }
  }

  let runningBalance = openingBalance
  const transactions = periodEntries.map((entry, idx) => {
    periodDebits = round2(periodDebits + entry.Debit)
    periodCredits = round2(periodCredits + entry.Credit)
    runningBalance = round2(runningBalance + entry.Debit - entry.Credit)
    return {
      LineNo: idx + 1,
      Date: entry.Date,
      Type: entry.Type,
      TypeLabel: entry.TypeLabel,
      Reference: entry.Reference,
      InvoiceID: entry.InvoiceID,
      InvoiceNumber: entry.InvoiceNumber,
      DueDate: entry.DueDate,
      Description: entry.Description,
      Debit: entry.Debit,
      Credit: entry.Credit,
      RunningBalance: runningBalance,
    }
  })

  const closingBalance = runningBalance

  // Aging breakdown as of `toDate` via arAgingService (single source of truth)
  const agingReport = arAgingService.getArAgingReport({
    asOfDate: toDate,
    customerId,
  })
  const agingBuckets = agingReport.summary.buckets
  const pendingChequeTotal = round2(
    pendingCheques.reduce((sum, chq) => sum + chq.Amount, 0),
  )

  return {
    customer: {
      CustomerID: Number(profile.CustomerID),
      CustomerCode: profile.CustomerCode || "",
      Name: profile.Name || "",
      Phone: profile.Phone || "",
      Email: profile.Email || "",
      Address: profile.Address || "",
      TinNo: profile.TinNo || "",
      VatNo: profile.VatNo || "",
      CreditLimit:
        profile.CreditLimit === null || profile.CreditLimit === undefined
          ? null
          : round2(profile.CreditLimit),
      CreditPeriodDays: Number(profile.CreditPeriodDays ?? 0),
      CreditHold: Number(profile.CreditHold ?? 0) === 1 ? 1 : 0,
      CreditHoldReason: profile.CreditHoldReason ?? null,
      AvailableStoreCredit: round2(profile.AvailableStoreCredit ?? 0),
    },
    period: {
      fromDate,
      toDate,
    },
    summary: {
      openingBalance,
      totalDebits: periodDebits,
      totalCredits: periodCredits,
      closingBalance,
      availableStoreCredit: round2(profile.AvailableStoreCredit ?? 0),
      netBalanceAfterStoreCredit: Math.max(
        0,
        round2(closingBalance - round2(profile.AvailableStoreCredit ?? 0)),
      ),
      pendingChequeTotal,
      pendingChequeCount: pendingCheques.length,
      transactionCount: transactions.length,
    },
    aging: {
      asOfDate: toDate,
      current: agingBuckets.current.amount,
      days1To30: agingBuckets.days1To30.amount,
      days31To60: agingBuckets.days31To60.amount,
      days61To90: agingBuckets.days61To90.amount,
      days90Plus: agingBuckets.days90Plus.amount,
      totalOverdue: agingReport.summary.totalOverdue,
      totalOpenInvoices: agingReport.summary.totalReceivable,
    },
    transactions,
    pendingCheques,
  }
}

/**
 * Exports a Customer Account Statement to CSV (opening balance, chronological ledger,
 * closing balance, and aging footer).
 */
exports.exportCustomerStatementToCsv = (params = {}) => {
  const statement = exports.getCustomerStatement(params)
  const lines = []

  lines.push(
    [
      "Date",
      "Type",
      "Reference",
      "Due Date",
      "Description",
      "Debit (LKR)",
      "Credit (LKR)",
      "Running Balance (LKR)",
    ]
      .map(escapeCsv)
      .join(","),
  )

  lines.push(
    [
      statement.period.fromDate,
      "OPENING",
      "",
      "",
      "Opening Balance Brought Forward",
      "",
      "",
      statement.summary.openingBalance.toFixed(2),
    ]
      .map(escapeCsv)
      .join(","),
  )

  for (const tx of statement.transactions) {
    lines.push(
      [
        tx.Date,
        tx.TypeLabel,
        tx.Reference,
        tx.DueDate || "",
        tx.Description,
        tx.Debit > 0 ? tx.Debit.toFixed(2) : "",
        tx.Credit > 0 ? tx.Credit.toFixed(2) : "",
        tx.RunningBalance.toFixed(2),
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  lines.push(
    [
      statement.period.toDate,
      "CLOSING",
      "",
      "",
      "Closing Balance",
      statement.summary.totalDebits.toFixed(2),
      statement.summary.totalCredits.toFixed(2),
      statement.summary.closingBalance.toFixed(2),
    ]
      .map(escapeCsv)
      .join(","),
  )

  const safeCode = (statement.customer.CustomerCode || `CUST-${statement.customer.CustomerID}`)
    .replace(/[^a-zA-Z0-9_-]/g, "_")

  return {
    filename: `statement-${safeCode}-${statement.period.fromDate}-to-${statement.period.toDate}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
