const arAgingRepo = require("../repositories/arAgingRepository")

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

/**
 * Generates the Accounts Receivable Aging Report grouped by customer with
 * invoice-level drill-down and 5 standard buckets:
 *   Current (<= 0d), 1-30d, 31-60d, 61-90d, 90+d.
 */
exports.getArAgingReport = (params = {}) => {
  const asOfDate = normalizeAsOfDate(params.asOfDate)
  const search = typeof params.search === "string" ? params.search.trim().toLowerCase() : ""
  const bucketFilter = typeof params.bucket === "string" ? params.bucket : "all"
  const onlyOverdue = Boolean(params.onlyOverdue)
  const onlyCreditHold = Boolean(params.onlyCreditHold)
  const sortBy = typeof params.sortBy === "string" ? params.sortBy : "totalOverdue"
  const sortOrder = params.sortOrder === "asc" ? "asc" : "desc"
  const customerId =
    params.customerId !== undefined && params.customerId !== null && params.customerId !== ""
      ? Number(params.customerId)
      : null

  const rawRows = arAgingRepo.getOpenReceivableInvoices({ asOfDate, customerId })

  // Group open invoices by customer (walk-in invoices grouped under key "walkin:<name>")
  const groupMap = new Map()

  for (const row of rawRows) {
    const balance = round2(row.BalanceDue)
    if (balance <= 0.005) continue

    const daysPastDue = Number(row.DaysPastDue ?? 0)
    const bucket = classifyAgingBucket(daysPastDue)

    const isRegistered = row.CustomerID !== null && row.CustomerID !== undefined
    const groupKey = isRegistered
      ? `cust:${row.CustomerID}`
      : `walkin:${row.WalkinCustomerID ?? row.CustomerName ?? "unknown"}`

    let entry = groupMap.get(groupKey)
    if (!entry) {
      const creditLimit =
        row.CreditLimit === null || row.CreditLimit === undefined ? null : round2(row.CreditLimit)
      entry = {
        GroupKey: groupKey,
        CustomerID: isRegistered ? Number(row.CustomerID) : null,
        CustomerCode: row.CustomerCode || "WALK-IN",
        CustomerName: row.CustomerName || "Walk-in Customer",
        CustomerPhone: row.CustomerPhone || "",
        IsWalkin: !isRegistered,
        CreditLimit: creditLimit,
        CreditPeriodDays: Number(row.CreditPeriodDays ?? 0),
        CreditHold: Number(row.CreditHold ?? 0) === 1 ? 1 : 0,
        CreditHoldReason: row.CreditHoldReason ?? null,
        AvailableStoreCredit: isRegistered ? round2(row.AvailableStoreCredit) : 0,
        InvoiceCount: 0,
        OverdueInvoiceCount: 0,
        MaxDaysPastDue: 0,
        OldestDueDate: null,
        Current: 0,
        Days1To30: 0,
        Days31To60: 0,
        Days61To90: 0,
        Days90Plus: 0,
        TotalOverdue: 0,
        TotalReceivable: 0,
        NetBalance: 0,
        CreditUtilizationPercent: null,
        IsOverLimit: false,
        Invoices: [],
      }
      groupMap.set(groupKey, entry)
    }

    entry.InvoiceCount += 1
    entry.TotalReceivable = round2(entry.TotalReceivable + balance)

    if (bucket === "current") {
      entry.Current = round2(entry.Current + balance)
    } else if (bucket === "1_30") {
      entry.Days1To30 = round2(entry.Days1To30 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueInvoiceCount += 1
    } else if (bucket === "31_60") {
      entry.Days31To60 = round2(entry.Days31To60 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueInvoiceCount += 1
    } else if (bucket === "61_90") {
      entry.Days61To90 = round2(entry.Days61To90 + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueInvoiceCount += 1
    } else {
      entry.Days90Plus = round2(entry.Days90Plus + balance)
      entry.TotalOverdue = round2(entry.TotalOverdue + balance)
      entry.OverdueInvoiceCount += 1
    }

    if (daysPastDue > entry.MaxDaysPastDue) {
      entry.MaxDaysPastDue = daysPastDue
    }
    if (
      row.EffectiveDueDate &&
      (!entry.OldestDueDate || row.EffectiveDueDate < entry.OldestDueDate)
    ) {
      entry.OldestDueDate = row.EffectiveDueDate
    }

    entry.Invoices.push({
      InvoiceID: Number(row.InvoiceID),
      InvoiceNumber: row.InvoiceNumber || `INV-${row.InvoiceID}`,
      InvoiceDate: row.InvoiceDate,
      DueDate: row.DueDate ?? null,
      EffectiveDueDate: row.EffectiveDueDate,
      SourceType: row.SourceType,
      SourceID: row.SourceID ?? null,
      Total: round2(row.Total),
      AmountPaid: round2(row.AmountPaid),
      BalanceDue: balance,
      DaysPastDue: daysPastDue,
      Bucket: bucket,
      BucketLabel: BUCKET_LABELS[bucket],
      Status: row.Status,
    })
  }

  // Finalize per-customer derived metrics
  const allCustomers = Array.from(groupMap.values()).map((c) => {
    const netBalance = Math.max(0, round2(c.TotalReceivable - c.AvailableStoreCredit))
    const creditUtilizationPercent =
      c.CreditLimit !== null && c.CreditLimit > 0 ? pct(netBalance, c.CreditLimit) : null
    const isOverLimit = c.CreditLimit !== null && netBalance > c.CreditLimit + 0.01

    return {
      ...c,
      NetBalance: netBalance,
      CreditUtilizationPercent: creditUtilizationPercent,
      IsOverLimit: isOverLimit,
    }
  })

  // Apply interactive filters
  const filteredCustomers = allCustomers.filter((c) => {
    if (search) {
      const hay = `${c.CustomerCode} ${c.CustomerName} ${c.CustomerPhone}`.toLowerCase()
      const invMatch = c.Invoices.some((inv) =>
        String(inv.InvoiceNumber || "").toLowerCase().includes(search)
      )
      if (!hay.includes(search) && !invMatch) return false
    }
    if (onlyOverdue && c.TotalOverdue <= 0.005) return false
    if (onlyCreditHold && c.CreditHold !== 1) return false
    if (bucketFilter === "current" && c.Current <= 0.005) return false
    if (bucketFilter === "1_30" && c.Days1To30 <= 0.005) return false
    if (bucketFilter === "31_60" && c.Days31To60 <= 0.005) return false
    if (bucketFilter === "61_90" && c.Days61To90 <= 0.005) return false
    if (bucketFilter === "90_plus" && c.Days90Plus <= 0.005) return false
    return true
  })

  // Sort customer rows
  const dir = sortOrder === "asc" ? 1 : -1
  filteredCustomers.sort((a, b) => {
    let cmp = 0
    switch (sortBy) {
      case "customerName":
        cmp = a.CustomerName.localeCompare(b.CustomerName)
        break
      case "current":
        cmp = a.Current - b.Current
        break
      case "days1To30":
        cmp = a.Days1To30 - b.Days1To30
        break
      case "days31To60":
        cmp = a.Days31To60 - b.Days31To60
        break
      case "days61To90":
        cmp = a.Days61To90 - b.Days61To90
        break
      case "days90Plus":
        cmp = a.Days90Plus - b.Days90Plus
        break
      case "maxDaysPastDue":
        cmp = a.MaxDaysPastDue - b.MaxDaysPastDue
        break
      case "totalReceivable":
        cmp = a.TotalReceivable - b.TotalReceivable
        break
      case "totalOverdue":
      default:
        cmp = a.TotalOverdue - b.TotalOverdue
        if (cmp === 0) cmp = a.TotalReceivable - b.TotalReceivable
        break
    }
    if (cmp === 0) return a.CustomerName.localeCompare(b.CustomerName)
    return cmp * dir
  })

  // Compute summary over ALL open receivables (so top KPI cards stay authoritative
  // while filteredTotals reflects the active table filter)
  const aggregate = (list) => {
    let totalReceivable = 0
    let totalOverdue = 0
    let totalStoreCredit = 0
    let invoiceCount = 0
    let overdueCustomerCount = 0
    let creditHoldCustomerCount = 0
    let overLimitCustomerCount = 0
    const bucketAmounts = { current: 0, "1_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0 }
    const bucketCounts = { current: 0, "1_30": 0, "31_60": 0, "61_90": 0, "90_plus": 0 }

    for (const c of list) {
      totalReceivable = round2(totalReceivable + c.TotalReceivable)
      totalOverdue = round2(totalOverdue + c.TotalOverdue)
      totalStoreCredit = round2(totalStoreCredit + c.AvailableStoreCredit)
      invoiceCount += c.InvoiceCount
      if (c.TotalOverdue > 0.005) overdueCustomerCount += 1
      if (c.CreditHold === 1) creditHoldCustomerCount += 1
      if (c.IsOverLimit) overLimitCustomerCount += 1

      bucketAmounts.current = round2(bucketAmounts.current + c.Current)
      bucketAmounts["1_30"] = round2(bucketAmounts["1_30"] + c.Days1To30)
      bucketAmounts["31_60"] = round2(bucketAmounts["31_60"] + c.Days31To60)
      bucketAmounts["61_90"] = round2(bucketAmounts["61_90"] + c.Days61To90)
      bucketAmounts["90_plus"] = round2(bucketAmounts["90_plus"] + c.Days90Plus)

      for (const inv of c.Invoices) {
        bucketCounts[inv.Bucket] += 1
      }
    }

    return {
      totalReceivable,
      totalOverdue,
      overduePercent: pct(totalOverdue, totalReceivable),
      totalStoreCredit,
      netReceivable: Math.max(0, round2(totalReceivable - totalStoreCredit)),
      customerCount: list.length,
      overdueCustomerCount,
      creditHoldCustomerCount,
      overLimitCustomerCount,
      invoiceCount,
      buckets: {
        current: {
          amount: bucketAmounts.current,
          count: bucketCounts.current,
          percent: pct(bucketAmounts.current, totalReceivable),
        },
        days1To30: {
          amount: bucketAmounts["1_30"],
          count: bucketCounts["1_30"],
          percent: pct(bucketAmounts["1_30"], totalReceivable),
        },
        days31To60: {
          amount: bucketAmounts["31_60"],
          count: bucketCounts["31_60"],
          percent: pct(bucketAmounts["31_60"], totalReceivable),
        },
        days61To90: {
          amount: bucketAmounts["61_90"],
          count: bucketCounts["61_90"],
          percent: pct(bucketAmounts["61_90"], totalReceivable),
        },
        days90Plus: {
          amount: bucketAmounts["90_plus"],
          count: bucketCounts["90_plus"],
          percent: pct(bucketAmounts["90_plus"], totalReceivable),
        },
      },
    }
  }

  return {
    asOfDate,
    summary: aggregate(allCustomers),
    filteredSummary: aggregate(filteredCustomers),
    customers: filteredCustomers,
  }
}

/**
 * Exports AR Aging data to CSV in either Customer Summary or Invoice Detail format.
 */
exports.exportArAgingToCsv = (params = {}) => {
  const report = exports.getArAgingReport(params)
  const exportType = params.type === "detailed" ? "detailed" : "summary"
  const lines = []

  if (exportType === "detailed") {
    lines.push(
      [
        "As Of Date",
        "Customer Code",
        "Customer Name",
        "Phone",
        "Invoice Number",
        "Invoice Date",
        "Due Date",
        "Days Past Due",
        "Aging Bucket",
        "Invoice Total (LKR)",
        "Amount Paid (LKR)",
        "Balance Due (LKR)",
      ]
        .map(escapeCsv)
        .join(",")
    )

    let totalInvoiced = 0
    let totalPaid = 0
    let totalBalance = 0

    const bucketFilter = typeof params.bucket === "string" ? params.bucket : "all"

    for (const c of report.customers) {
      for (const inv of c.Invoices) {
        if (bucketFilter !== "all" && inv.Bucket !== bucketFilter) continue
        totalInvoiced = round2(totalInvoiced + inv.Total)
        totalPaid = round2(totalPaid + inv.AmountPaid)
        totalBalance = round2(totalBalance + inv.BalanceDue)
        lines.push(
          [
            report.asOfDate,
            c.CustomerCode,
            c.CustomerName,
            c.CustomerPhone,
            inv.InvoiceNumber,
            inv.InvoiceDate,
            inv.EffectiveDueDate,
            inv.DaysPastDue,
            inv.BucketLabel,
            inv.Total.toFixed(2),
            inv.AmountPaid.toFixed(2),
            inv.BalanceDue.toFixed(2),
          ]
            .map(escapeCsv)
            .join(",")
        )
      }
    }

    lines.push(
      [
        "",
        "",
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        totalInvoiced.toFixed(2),
        totalPaid.toFixed(2),
        totalBalance.toFixed(2),
      ]
        .map(escapeCsv)
        .join(",")
    )

    return {
      filename: `ar-aging-detailed-${report.asOfDate}.csv`,
      csvContent: lines.join("\r\n"),
      mimeType: "text/csv;charset=utf-8",
    }
  }

  // Summary format (one row per customer)
  lines.push(
    [
      "As Of Date",
      "Customer Code",
      "Customer Name",
      "Phone",
      "Credit Limit (LKR)",
      "Credit Terms (Days)",
      "Credit Hold",
      "Current (LKR)",
      "1-30 Days (LKR)",
      "31-60 Days (LKR)",
      "61-90 Days (LKR)",
      "90+ Days (LKR)",
      "Total Overdue (LKR)",
      "Total Receivable (LKR)",
      "Store Credit (LKR)",
      "Net Balance (LKR)",
      "Max Days Past Due",
    ]
      .map(escapeCsv)
      .join(",")
  )

  for (const c of report.customers) {
    lines.push(
      [
        report.asOfDate,
        c.CustomerCode,
        c.CustomerName,
        c.CustomerPhone,
        c.CreditLimit !== null ? c.CreditLimit.toFixed(2) : "Unlimited",
        c.CreditPeriodDays,
        c.CreditHold === 1 ? "Yes" : "No",
        c.Current.toFixed(2),
        c.Days1To30.toFixed(2),
        c.Days31To60.toFixed(2),
        c.Days61To90.toFixed(2),
        c.Days90Plus.toFixed(2),
        c.TotalOverdue.toFixed(2),
        c.TotalReceivable.toFixed(2),
        c.AvailableStoreCredit.toFixed(2),
        c.NetBalance.toFixed(2),
        c.MaxDaysPastDue,
      ]
        .map(escapeCsv)
        .join(",")
    )
  }

  const fs = report.filteredSummary
  lines.push(
    [
      "",
      "",
      "TOTAL",
      "",
      "",
      "",
      "",
      fs.buckets.current.amount.toFixed(2),
      fs.buckets.days1To30.amount.toFixed(2),
      fs.buckets.days31To60.amount.toFixed(2),
      fs.buckets.days61To90.amount.toFixed(2),
      fs.buckets.days90Plus.amount.toFixed(2),
      fs.totalOverdue.toFixed(2),
      fs.totalReceivable.toFixed(2),
      fs.totalStoreCredit.toFixed(2),
      fs.netReceivable.toFixed(2),
      "",
    ]
      .map(escapeCsv)
      .join(",")
  )

  return {
    filename: `ar-aging-summary-${report.asOfDate}.csv`,
    csvContent: lines.join("\r\n"),
    mimeType: "text/csv;charset=utf-8",
  }
}
