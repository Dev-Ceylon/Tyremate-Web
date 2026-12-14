const db = require("../database/connection")
const supplierRepo = require("../repositories/supplierRepository")
const apRepo = require("../repositories/supplierPayablesRepository")
const apAgingService = require("./apAgingService")
const { SUPPLIER_PAYMENT_METHOD_LABELS } = require("../constants/supplierPayablesConstants")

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

const getSupplierContactMeta = (supplierId) => {
  const phoneRow = db
    .prepare(
      `SELECT PhoneNumber FROM SupplierContact
       WHERE SupplierID = ?
       ORDER BY IsPrimary DESC, ID ASC LIMIT 1`,
    )
    .get(supplierId)
  const emailRow = db
    .prepare(
      `SELECT EmailAddress FROM SupplierEmail
       WHERE SupplierID = ?
       ORDER BY IsPrimary DESC, ID ASC LIMIT 1`,
    )
    .get(supplierId)
  const addrRow = db
    .prepare(
      `SELECT AddressLine1, AddressLine2, City, State, PostalCode
       FROM SupplierAddress
       WHERE SupplierID = ?
       ORDER BY IsPrimary DESC, ID ASC LIMIT 1`,
    )
    .get(supplierId)

  const address = addrRow
    ? [addrRow.AddressLine1, addrRow.AddressLine2, addrRow.City, addrRow.State, addrRow.PostalCode]
        .filter(Boolean)
        .join(", ")
    : ""

  return {
    Phone: phoneRow?.PhoneNumber || "",
    Email: emailRow?.EmailAddress || "",
    Address: address,
  }
}

/**
 * Generates a full Supplier Account Statement (AP Ledger) with:
 * - Opening Balance brought forward (CreditProfile opening balance + transactions strictly before `fromDate`)
 * - Chronological Bills (+Billed), Cleared Payments (-Settled), and Debit Notes (-Settled) with Running Balance
 * - Closing Balance as of `toDate`
 * - 5-bucket AP Aging Footer as of `toDate`
 * - Pending uncleared PDC cheques schedule (informational; does not reduce balance until cleared)
 */
exports.getSupplierStatement = (params = {}) => {
  const supplierId = Number(params.supplierId)
  if (!Number.isInteger(supplierId) || supplierId <= 0) {
    throw new Error("Valid supplier id is required")
  }

  const toDate = normalizeDateOrDefault(params.toDate, localToday())
  const fromDate = normalizeDateOrDefault(params.fromDate, firstDayOfCurrentMonth())

  if (fromDate > toDate) {
    throw new Error("From date cannot be after To date")
  }

  const supplier = supplierRepo.getSupplierById(supplierId)
  if (!supplier) {
    throw new Error("Supplier not found")
  }

  const creditProfile = apRepo.getSupplierCreditProfile(supplierId)
  const contactMeta = getSupplierContactMeta(supplierId)

  const bills = apRepo.getBills({ supplierId, toDate }).filter((b) => b.Status !== "CANCELLED")
  const payments = apRepo.getPayments({ supplierId, toDate })
  const debitNotes = apRepo
    .getDebitNotesBySupplierId(supplierId)
    .filter((dn) => dn.Status === "APPLIED" && dn.DebitNoteDate <= toDate)

  const pendingCheques = []
  const allEntries = []

  // 1. Opening Balance configured on SupplierCreditProfile
  let openingBalance = 0
  if (Math.abs(creditProfile.OpeningBalance) > 0.005) {
    const obDate = creditProfile.OpeningBalanceDate || "0000-01-01"
    if (obDate < fromDate) {
      openingBalance = round2(openingBalance + creditProfile.OpeningBalance)
    } else if (obDate <= toDate) {
      allEntries.push({
        Date: obDate,
        SortOrder: 0,
        SortId: 0,
        Type: "OPENING_BALANCE",
        TypeLabel: "Opening Balance",
        Reference: "OB",
        BillID: null,
        PaymentID: null,
        DueDate: null,
        Description: creditProfile.Notes || "Opening Payable Balance",
        Billed: creditProfile.OpeningBalance > 0 ? round2(creditProfile.OpeningBalance) : 0,
        Settled: creditProfile.OpeningBalance < 0 ? round2(Math.abs(creditProfile.OpeningBalance)) : 0,
      })
    }
  }

  // 2. Supplier Bills (+Billed)
  for (const bill of bills) {
    const invRef = bill.SupplierInvoiceNo ? ` (Inv ${bill.SupplierInvoiceNo})` : ""
    const grnRef = bill.GRNNumber ? ` · ${bill.GRNNumber}` : ""
    allEntries.push({
      Date: bill.BillDate,
      SortOrder: 1,
      SortId: Number(bill.ID),
      Type: "BILL",
      TypeLabel: "Supplier Bill",
      Reference: bill.BillNo,
      BillID: Number(bill.ID),
      PaymentID: null,
      DueDate: bill.DueDate,
      Description: `Bill ${bill.BillNo}${invRef}${grnRef} — Due ${bill.DueDate}`,
      Billed: round2(bill.TotalAmount),
      Settled: 0,
    })
  }

  // 3. Supplier Payments (-Settled for CLEARED; separate schedule for PENDING PDCs)
  for (const pay of payments) {
    if (pay.Status === "PENDING") {
      pendingCheques.push({
        PaymentID: Number(pay.ID),
        PaymentNo: pay.PaymentNo,
        PaymentDate: pay.PaymentDate,
        ChequeNumber: pay.ChequeNumber || "",
        ChequeDate: pay.ChequeDate || "",
        BankName: pay.BankName || pay.AccountBankName || "",
        Amount: round2(pay.Amount),
      })
      continue
    }

    if (pay.Status !== "CLEARED") continue

    const methodLabel = SUPPLIER_PAYMENT_METHOD_LABELS[pay.PaymentMethod] || pay.PaymentMethod
    const detail =
      pay.PaymentMethod === "CHEQUE" && pay.ChequeNumber
        ? `Cheque #${pay.ChequeNumber} (Cleared)`
        : pay.ReferenceNo
          ? `${methodLabel} (${pay.ReferenceNo})`
          : methodLabel

    allEntries.push({
      Date: pay.PaymentDate,
      SortOrder: 2,
      SortId: Number(pay.ID),
      Type: "PAYMENT",
      TypeLabel: "Payment",
      Reference: pay.PaymentNo,
      BillID: null,
      PaymentID: Number(pay.ID),
      DueDate: null,
      Description: `${detail}${pay.Notes ? ` — ${pay.Notes}` : ""}`,
      Billed: 0,
      Settled: round2(pay.Amount),
    })
  }

  // 4. Applied Supplier Debit Notes (-Settled)
  for (const dn of debitNotes) {
    allEntries.push({
      Date: dn.DebitNoteDate,
      SortOrder: 3,
      SortId: Number(dn.ID),
      Type: "DEBIT_NOTE",
      TypeLabel: "Debit Note",
      Reference: dn.DebitNoteNo,
      BillID: dn.BillID ? Number(dn.BillID) : null,
      PaymentID: null,
      DueDate: null,
      Description: `${dn.Reason}${dn.BillNo ? ` (${dn.BillNo})` : ""}`,
      Billed: 0,
      Settled: round2(dn.Amount),
    })
  }

  // Sort chronologically
  allEntries.sort((a, b) => {
    if (a.Date !== b.Date) return a.Date.localeCompare(b.Date)
    if (a.SortOrder !== b.SortOrder) return a.SortOrder - b.SortOrder
    return a.SortId - b.SortId
  })

  const periodTransactions = []
  let totalBilled = 0
  let totalSettled = 0

  for (const entry of allEntries) {
    if (entry.Date < fromDate) {
      openingBalance = round2(openingBalance + entry.Billed - entry.Settled)
    } else {
      periodTransactions.push(entry)
    }
  }

  let runningBalance = openingBalance
  const transactions = periodTransactions.map((entry) => {
    runningBalance = round2(runningBalance + entry.Billed - entry.Settled)
    totalBilled = round2(totalBilled + entry.Billed)
    totalSettled = round2(totalSettled + entry.Settled)
    return {
      ...entry,
      RunningBalance: runningBalance,
    }
  })

  const closingBalance = runningBalance
  const pendingChequeTotal = round2(pendingCheques.reduce((sum, c) => sum + c.Amount, 0))

  // 5-bucket AP Aging as of toDate
  const agingReport = apAgingService.getApAgingReport({ asOfDate: toDate, supplierId })
  const supplierAging = agingReport.suppliers[0]

  const aging = {
    asOfDate: toDate,
    current: supplierAging?.Current ?? 0,
    days1To30: supplierAging?.Days1To30 ?? 0,
    days31To60: supplierAging?.Days31To60 ?? 0,
    days61To90: supplierAging?.Days61To90 ?? 0,
    days90Plus: supplierAging?.Days90Plus ?? 0,
    totalOverdue: supplierAging?.TotalOverdue ?? 0,
    totalOpenBills: supplierAging?.TotalPayable ?? 0,
  }

  return {
    supplier: {
      SupplierID: Number(supplier.SupplierID),
      SupplierCode: supplier.SupplierCode,
      Name: supplier.Name,
      TinNo: supplier.TinNo || "",
      VatNo: supplier.VatNo || "",
      Phone: contactMeta.Phone,
      Email: contactMeta.Email,
      Address: contactMeta.Address,
      CreditTermDays: creditProfile.CreditTermDays,
      CreditLimit: creditProfile.CreditLimit,
      OpeningBalance: creditProfile.OpeningBalance,
    },
    period: {
      fromDate,
      toDate,
    },
    summary: {
      openingBalance,
      totalBilled,
      totalSettled,
      closingBalance,
      pendingChequeCount: pendingCheques.length,
      pendingChequeTotal,
      netBalanceAfterPendingCheques: round2(closingBalance - pendingChequeTotal),
    },
    aging,
    transactions,
    pendingCheques,
  }
}

/**
 * Exports Supplier Account Statement to RFC 4180 CSV.
 */
exports.exportSupplierStatementToCsv = (params = {}) => {
  const statement = exports.getSupplierStatement(params)
  const { supplier, period, summary, transactions } = statement

  const lines = [
    ["Date", "Type", "Reference", "Due Date", "Description", "Billed (LKR)", "Paid / Credit (LKR)", "Balance (LKR)"]
      .map(escapeCsv)
      .join(","),
    [
      period.fromDate,
      "Opening",
      "",
      "",
      "Opening Balance Brought Forward",
      "",
      "",
      summary.openingBalance.toFixed(2),
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const tx of transactions) {
    lines.push(
      [
        tx.Date,
        tx.TypeLabel,
        tx.Reference,
        tx.DueDate || "",
        tx.Description,
        tx.Billed > 0.005 ? tx.Billed.toFixed(2) : "",
        tx.Settled > 0.005 ? tx.Settled.toFixed(2) : "",
        tx.RunningBalance.toFixed(2),
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  lines.push(
    [
      period.toDate,
      "Closing",
      "",
      "",
      "Closing Balance & Period Totals",
      summary.totalBilled.toFixed(2),
      summary.totalSettled.toFixed(2),
      summary.closingBalance.toFixed(2),
    ]
      .map(escapeCsv)
      .join(","),
  )

  const safeCode = (supplier.SupplierCode || `SUP-${supplier.SupplierID}`).replace(/[^a-zA-Z0-9_-]/g, "_")
  return {
    filename: `supplier-statement-${safeCode}-${period.fromDate}-to-${period.toDate}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
