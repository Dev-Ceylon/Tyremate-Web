const db = require("../database/connection")
const apRepo = require("../repositories/supplierPayablesRepository")
const {
  AP_AGING_BUCKETS,
  AP_AGING_BUCKET_LABELS,
  DEFAULT_SUPPLIER_CREDIT_TERM_DAYS,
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

const normalizeAsOfDate = (value) => {
  if (value && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim()
  }
  return localToday()
}

const diffDaysUtc = (laterIso, earlierIso) => {
  if (!laterIso || !earlierIso) return 0
  const [y1, m1, d1] = laterIso.split("-").map(Number)
  const [y2, m2, d2] = earlierIso.split("-").map(Number)
  const t1 = Date.UTC(y1, m1 - 1, d1)
  const t2 = Date.UTC(y2, m2 - 1, d2)
  return Math.floor((t1 - t2) / 86400000)
}

const addDaysIso = (isoDate, days) => {
  const [y, m, d] = isoDate.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + days)
  return [
    dt.getUTCFullYear(),
    String(dt.getUTCMonth() + 1).padStart(2, "0"),
    String(dt.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

const classifyAgingBucket = (daysPastDue) => {
  const days = Number(daysPastDue) || 0
  if (days <= 0) return "current"
  if (days <= 30) return "1_30"
  if (days <= 60) return "31_60"
  if (days <= 90) return "61_90"
  return "90_plus"
}

const BUCKET_LABELS = {
  current: "Current",
  "1_30": "1-30 Days",
  "31_60": "31-60 Days",
  "61_90": "61-90 Days",
  "90_plus": "90+ Days",
}

const escapeCsv = (value) => {
  const str = value === null || value === undefined ? "" : String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const pct = (part, total) => {
  if (!total || total <= 0) return 0
  return round2((part / total) * 100)
}

const loadSupplierMetadataMap = () => {
  const rows = db
    .prepare(
      `SELECT
         s.SupplierID,
         s.SupplierCode,
         s.Name,
         (SELECT sc.PhoneNumber FROM SupplierContact sc WHERE sc.SupplierID = s.SupplierID ORDER BY sc.IsPrimary DESC, sc.ID ASC LIMIT 1) AS Phone,
         COALESCE(scp.CreditTermDays, ${DEFAULT_SUPPLIER_CREDIT_TERM_DAYS}) AS CreditTermDays,
         scp.CreditLimit,
         COALESCE(scp.OpeningBalance, 0) AS OpeningBalance,
         COALESCE((
           SELECT SUM(sp.Amount) FROM SupplierPayment sp
           WHERE sp.SupplierID = s.SupplierID AND sp.Status = 'PENDING'
         ), 0) AS PendingChequeTotal
       FROM SupplierM s
       LEFT JOIN SupplierCreditProfile scp ON scp.SupplierID = s.SupplierID`,
    )
    .all()

  const map = new Map()
  for (const r of rows) {
    map.set(Number(r.SupplierID), {
      SupplierID: Number(r.SupplierID),
      SupplierCode: r.SupplierCode || `SUP-${r.SupplierID}`,
      SupplierName: r.Name || "Supplier",
      SupplierPhone: r.Phone || "",
      CreditTermDays: Number(r.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS),
      CreditLimit:
        r.CreditLimit === null || r.CreditLimit === undefined ? null : round2(r.CreditLimit),
      OpeningBalance: round2(r.OpeningBalance),
      PendingChequeTotal: round2(r.PendingChequeTotal),
    })
  }
  return map
}

/**
 * Generates the Accounts Payable (AP) Aging Report grouped by supplier with
 * bill-level drill-down and 5 standard aging buckets:
 *   Current (<= 0d), 1-30d, 31-60d, 61-90d, 90+d.
 */
exports.getApAgingReport = (params = {}) => {
  const asOfDate = normalizeAsOfDate(params.asOfDate)
  const search = typeof params.search === "string" ? params.search.trim().toLowerCase() : ""
  const bucketFilter = typeof params.bucket === "string" ? params.bucket : "all"
  const category = typeof params.category === "string" ? params.category : "all"
  const onlyOverdue = Boolean(params.onlyOverdue)
  const sortBy = typeof params.sortBy === "string" ? params.sortBy : "totalOverdue"
  const sortOrder = params.sortOrder === "asc" ? "asc" : "desc"
  const supplierId =
    params.supplierId !== undefined && params.supplierId !== null && params.supplierId !== ""
      ? Number(params.supplierId)
      : null

  const openBills = apRepo.getOpenBillsForAging({ asOfDate, supplierId, category })
  const supplierMeta = loadSupplierMetadataMap()

  const in7Days = addDaysIso(asOfDate, 7)
  const in14Days = addDaysIso(asOfDate, 14)

  const groupMap = new Map()
  let dueWithin7Days = 0
  let dueWithin14Days = 0

  for (const bill of openBills) {
    const balance = round2(bill.BalanceDue)
    if (balance <= 0.005) continue

    const daysPastDue = diffDaysUtc(asOfDate, bill.DueDate)
    const bucket = classifyAgingBucket(daysPastDue)

    if (bill.DueDate >= asOfDate && bill.DueDate <= in7Days) {
      dueWithin7Days = round2(dueWithin7Days + balance)
    }
    if (bill.DueDate >= asOfDate && bill.DueDate <= in14Days) {
      dueWithin14Days = round2(dueWithin14Days + balance)
    }

    const sid = Number(bill.SupplierID)
    let entry = groupMap.get(sid)
    if (!entry) {
      const meta = supplierMeta.get(sid) || {
        SupplierID: sid,
        SupplierCode: bill.SupplierCode || `SUP-${sid}`,
        SupplierName: bill.SupplierName || "Supplier",
        SupplierPhone: "",
        CreditTermDays: DEFAULT_SUPPLIER_CREDIT_TERM_DAYS,
        CreditLimit: null,
        OpeningBalance: 0,
        PendingChequeTotal: 0,
      }
      entry = {
        SupplierID: sid,
        SupplierCode: meta.SupplierCode,
        SupplierName: meta.SupplierName,
        SupplierPhone: meta.SupplierPhone,
        CreditTermDays: meta.CreditTermDays,
        CreditLimit: meta.CreditLimit,
        PendingChequeTotal: meta.PendingChequeTotal,
        BillCount: 0,
        OverdueBillCount: 0,
        MaxDaysPastDue: 0,
        OldestDueDate: null,
        Current: 0,
        Days1To30: 0,
        Days31To60: 0,
        Days61To90: 0,
        Days90Plus: 0,
        TotalOverdue: 0,
        TotalPayable: 0,
        NetExposureAfterPdc: 0,
        CreditUtilizationPercent: null,
        IsOverLimit: false,
        Bills: [],
      }
      groupMap.set(sid, entry)
    }

    entry.BillCount += 1
    entry.TotalPayable = round2(entry.TotalPayable + balance)

    if (bucket === "current") {
      entry.Current = round2(entry.Current + balance)
    } else if (bucket === "1_30") {
      entry.Days1To30 = round2(entry.Days1To30 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueBillCount += 1
    } else if (bucket === "31_60") {
      entry.Days31To60 = round2(entry.Days31To60 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueBillCount += 1
    } else if (bucket === "61_90") {
      entry.Days61To90 = round2(entry.Days61To90 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueBillCount += 1
    } else {
      entry.Days90Plus = round2(entry.Days90Plus + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueBillCount += 1
    }

    if (daysPastDue > entry.MaxDaysPastDue) {
      entry.MaxDaysPastDue = daysPastDue
    }
    if (!entry.OldestDueDate || bill.DueDate < entry.OldestDueDate) {
      entry.OldestDueDate = bill.DueDate
    }

    entry.Bills.push({
      BillID: Number(bill.ID),
      BillNo: bill.BillNo,
      SupplierInvoiceNo: bill.SupplierInvoiceNo || "",
      GRNNumber: bill.GRNNumber || "",
      POID: bill.POID ? Number(bill.POID) : null,
      Category: bill.Category,
      BillDate: bill.BillDate,
      DueDate: bill.DueDate,
      Status: bill.Status,
      TotalAmount: round2(bill.TotalAmount),
      ClearedPaidAmount: round2(bill.ClearedPaidAmount),
      PendingChequeAmount: round2(bill.PendingChequeAmount),
      DebitNoteAmount: round2(bill.DebitNoteAmount),
      BalanceDue: balance,
      DaysPastDue: Math.max(0, daysPastDue),
      Bucket: bucket,
      BucketLabel: BUCKET_LABELS[bucket],
    })
  }

  let suppliers = Array.from(groupMap.values()).map((entry) => {
    const netAfterPdc = Math.max(0, round2(entry.TotalPayable - entry.PendingChequeTotal))
    const utilization =
      entry.CreditLimit !== null && entry.CreditLimit > 0
        ? round2((entry.TotalPayable / entry.CreditLimit) * 100)
        : null
    const isOverLimit = entry.CreditLimit !== null && entry.TotalPayable > entry.CreditLimit + 0.005

    return {
      ...entry,
      NetExposureAfterPdc: netAfterPdc,
      CreditUtilizationPercent: utilization,
      IsOverLimit: isOverLimit,
    }
  })

  // Unfiltered totals for top KPI strip (across all matching suppliers before search/bucket chip filters)
  const summaryTotals = {
    totalPayable: 0,
    totalCurrent: 0,
    totalOverdue: 0,
    days1To30: 0,
    days31To60: 0,
    days61To90: 0,
    days90Plus: 0,
    totalPendingCheques: 0,
    dueWithin7Days,
    dueWithin14Days,
    supplierCount: suppliers.length,
    overdueSupplierCount: 0,
    openBillCount: 0,
    overdueBillCount: 0,
  }

  const bucketCounts = { current: 0, "1_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0 }

  for (const s of suppliers) {
    summaryTotals.totalPayable = round2(summaryTotals.totalPayable + s.TotalPayable)
    summaryTotals.totalCurrent = round2(summaryTotals.totalCurrent + s.Current)
    summaryTotals.totalOverdue = round2(summaryTotals.totalOverdue + s.TotalOverdue)
    summaryTotals.days1To30 = round2(summaryTotals.days1To30 + s.Days1To30)
    summaryTotals.days31To60 = round2(summaryTotals.days31To60 + s.Days31To60)
    summaryTotals.days61To90 = round2(summaryTotals.days61To90 + s.Days61To90)
    summaryTotals.days90Plus = round2(summaryTotals.days90Plus + s.Days90Plus)
    summaryTotals.totalPendingCheques = round2(
      summaryTotals.totalPendingCheques + s.PendingChequeTotal,
    )
    summaryTotals.openBillCount += s.BillCount
    summaryTotals.overdueBillCount += s.OverdueBillCount
    if (s.TotalOverdue > 0.005) summaryTotals.overdueSupplierCount += 1

    for (const b of s.Bills) {
      bucketCounts[b.Bucket] = (bucketCounts[b.Bucket] || 0) + 1
    }
  }

  // Apply search / overdue / bucket filters to supplier list
  if (search) {
    suppliers = suppliers.filter(
      (s) =>
        s.SupplierName.toLowerCase().includes(search) ||
        s.SupplierCode.toLowerCase().includes(search) ||
        s.Bills.some(
          (b) =>
            b.BillNo.toLowerCase().includes(search) ||
            b.SupplierInvoiceNo.toLowerCase().includes(search) ||
            b.GRNNumber.toLowerCase().includes(search),
        ),
    )
  }

  if (onlyOverdue) {
    suppliers = suppliers.filter((s) => s.TotalOverdue > 0.005)
  }

  if (bucketFilter && bucketFilter !== "all") {
    suppliers = suppliers.filter((s) => {
      if (bucketFilter === "overdue") return s.TotalOverdue > 0.005
      if (bucketFilter === "current") return s.Current > 0.005
      if (bucketFilter === "1_30") return s.Days1To30 > 0.005
      if (bucketFilter === "31_60") return s.Days31To60 > 0.005
      if (bucketFilter === "61_90") return s.Days61To90 > 0.005
      if (bucketFilter === "90_plus") return s.Days90Plus > 0.005
      return true
    })
  }

  // Sort supplier rows
  const dir = sortOrder === "asc" ? 1 : -1
  suppliers.sort((a, b) => {
    if (sortBy === "supplierName") return a.SupplierName.localeCompare(b.SupplierName) * dir
    if (sortBy === "totalPayable") return (a.TotalPayable - b.TotalPayable) * dir
    if (sortBy === "maxDaysPastDue") return (a.MaxDaysPastDue - b.MaxDaysPastDue) * dir
    if (a.TotalOverdue !== b.TotalOverdue) return (a.TotalOverdue - b.TotalOverdue) * dir
    return (a.TotalPayable - b.TotalPayable) * dir
  })

  const buckets = [
    {
      key: "current",
      code: AP_AGING_BUCKETS.CURRENT,
      label: AP_AGING_BUCKET_LABELS.CURRENT,
      amount: summaryTotals.totalCurrent,
      sharePercent: pct(summaryTotals.totalCurrent, summaryTotals.totalPayable),
      billCount: bucketCounts.current,
    },
    {
      key: "1_30",
      code: AP_AGING_BUCKETS.DAYS_1_30,
      label: AP_AGING_BUCKET_LABELS.DAYS_1_30,
      amount: summaryTotals.days1To30,
      sharePercent: pct(summaryTotals.days1To30, summaryTotals.totalPayable),
      billCount: bucketCounts["1_30"],
    },
    {
      key: "31_60",
      code: AP_AGING_BUCKETS.DAYS_31_60,
      label: AP_AGING_BUCKET_LABELS.DAYS_31_60,
      amount: summaryTotals.days31To60,
      sharePercent: pct(summaryTotals.days31To60, summaryTotals.totalPayable),
      billCount: bucketCounts["31_60"],
    },
    {
      key: "61_90",
      code: AP_AGING_BUCKETS.DAYS_61_90,
      label: AP_AGING_BUCKET_LABELS.DAYS_61_90,
      amount: summaryTotals.days61To90,
      sharePercent: pct(summaryTotals.days61To90, summaryTotals.totalPayable),
      billCount: bucketCounts["61_90"],
    },
    {
      key: "90_plus",
      code: AP_AGING_BUCKETS.DAYS_90_PLUS,
      label: AP_AGING_BUCKET_LABELS.DAYS_90_PLUS,
      amount: summaryTotals.days90Plus,
      sharePercent: pct(summaryTotals.days90Plus, summaryTotals.totalPayable),
      billCount: bucketCounts["90_plus"],
    },
  ]

  return {
    asOfDate,
    filters: {
      search,
      bucket: bucketFilter,
      category,
      onlyOverdue,
      supplierId,
      sortBy,
      sortOrder,
    },
    summary: {
      ...summaryTotals,
      buckets,
    },
    suppliers,
  }
}

/**
 * Exports AP Aging Report to RFC 4180 CSV.
 */
exports.exportApAgingToCsv = (params = {}) => {
  const report = exports.getApAgingReport(params)
  const lines = [
    [
      "Supplier Code",
      "Supplier Name",
      "Credit Terms (Days)",
      "Credit Limit (LKR)",
      "Open Bills",
      "Overdue Bills",
      "Max Days Past Due",
      "Current (LKR)",
      "1-30 Days (LKR)",
      "31-60 Days (LKR)",
      "61-90 Days (LKR)",
      "90+ Days (LKR)",
      "Total Overdue (LKR)",
      "Total Payable (LKR)",
      "Pending PDCs (LKR)",
      "Utilization (%)",
    ]
      .map(escapeCsv)
      .join(","),
  ]

  for (const s of report.suppliers) {
    lines.push(
      [
        s.SupplierCode,
        s.SupplierName,
        s.CreditTermDays,
        s.CreditLimit !== null ? s.CreditLimit.toFixed(2) : "Unlimited",
        s.BillCount,
        s.OverdueBillCount,
        s.MaxDaysPastDue,
        s.Current.toFixed(2),
        s.Days1To30.toFixed(2),
        s.Days31To60.toFixed(2),
        s.Days61To90.toFixed(2),
        s.Days90Plus.toFixed(2),
        s.TotalOverdue.toFixed(2),
        s.TotalPayable.toFixed(2),
        s.PendingChequeTotal.toFixed(2),
        s.CreditUtilizationPercent !== null ? s.CreditUtilizationPercent.toFixed(2) : "",
      ]
        .map(escapeCsv)
        .join(","),
    )
  }

  return {
    filename: `ap-aging-report-${report.asOfDate}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
