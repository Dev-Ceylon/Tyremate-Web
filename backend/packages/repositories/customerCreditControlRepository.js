const db = require("../database/connection")

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

/**
 * Returns the customer's credit terms alongside live unpaid/overdue invoice totals,
 * available store credit, and uninvoiced open SO exposure (net of advance payments).
 */
exports.getCustomerCreditSnapshot = (customerId, asOfDate) => {
  const customer = db
    .prepare(`
      SELECT
        CustomerID,
        CustomerCode,
        Name,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason
      FROM CustomerM
      WHERE CustomerID = ?
    `)
    .get(customerId)

  if (!customer) {
    return null
  }

  const invoiceStats = db
    .prepare(`
      SELECT
        COUNT(*) AS UnpaidInvoiceCount,
        COALESCE(SUM(inv.BalanceDue), 0) AS UnpaidInvoiceBalance,
        SUM(CASE WHEN inv.DueDate IS NOT NULL AND inv.DueDate < ? THEN 1 ELSE 0 END) AS OverdueInvoiceCount,
        COALESCE(SUM(CASE WHEN inv.DueDate IS NOT NULL AND inv.DueDate < ? THEN inv.BalanceDue ELSE 0 END), 0) AS OverdueBalance,
        MIN(CASE WHEN inv.DueDate IS NOT NULL AND inv.DueDate < ? THEN inv.DueDate ELSE NULL END) AS OldestOverdueDueDate,
        MAX(CASE WHEN inv.DueDate IS NOT NULL AND inv.DueDate < ? THEN CAST(julianday(?) - julianday(inv.DueDate) AS INTEGER) ELSE 0 END) AS MaxDaysOverdue
      FROM Invoice inv
      INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
      WHERE inv.CustomerID = ?
        AND inv.IsCreditNote = 0
        AND ist.StatusCode NOT IN ('paid', 'cancelled')
        AND inv.BalanceDue > 0.005
    `)
    .get(asOfDate, asOfDate, asOfDate, asOfDate, asOfDate, customerId)

  const creditRow = db
    .prepare(`
      SELECT COALESCE(AvailableAmount, 0) AS AvailableAmount
      FROM CustomerCreditM
      WHERE CustomerID = ?
    `)
    .get(customerId)

  const uninvoicedSOExposure = exports.getOpenSOExposureByCustomerId(customerId)

  return {
    CustomerID: customer.CustomerID,
    CustomerCode: customer.CustomerCode,
    Name: customer.Name,
    CreditLimit: customer.CreditLimit === null || customer.CreditLimit === undefined ? null : round2(customer.CreditLimit),
    CreditPeriodDays: Number(customer.CreditPeriodDays ?? 0),
    CreditHold: Number(customer.CreditHold ?? 0) === 1 ? 1 : 0,
    CreditHoldReason: customer.CreditHoldReason ?? null,
    UnpaidInvoiceCount: Number(invoiceStats?.UnpaidInvoiceCount ?? 0),
    UnpaidInvoiceBalance: round2(invoiceStats?.UnpaidInvoiceBalance ?? 0),
    OverdueInvoiceCount: Number(invoiceStats?.OverdueInvoiceCount ?? 0),
    OverdueBalance: round2(invoiceStats?.OverdueBalance ?? 0),
    OldestOverdueDueDate: invoiceStats?.OldestOverdueDueDate ?? null,
    MaxDaysOverdue: Number(invoiceStats?.MaxDaysOverdue ?? 0),
    AvailableStoreCredit: round2(creditRow?.AvailableAmount ?? 0),
    UninvoicedSOExposure: round2(uninvoicedSOExposure),
  }
}

/**
 * Computes net credit exposure from approved/open Sales Orders that have not yet
 * been fully invoiced, deducting any already-invoiced totals and unallocated
 * settled advance payments on each SO to avoid double-counting.
 */
exports.getOpenSOExposureByCustomerId = (customerId) => {
  const openSOs = db
    .prepare(`
      SELECT
        s.SoID,
        COALESCE(s.Category, 'tyre') AS Category,
        (
          SELECT COALESCE(SUM(st.Price * st.Qty * (1.0 - COALESCE(st.Discount, 0) / 100.0)), 0)
          FROM SoTyres st
          WHERE st.SoID = s.SoID
        ) AS TyreTotal,
        (
          SELECT COALESCE(SUM(sb.Price * sb.Qty * (1.0 - COALESCE(sb.Discount, 0) / 100.0)), 0)
          FROM SoBatteries sb
          WHERE sb.SoID = s.SoID
        ) AS BatteryTotal,
        (
          SELECT COALESCE(SUM(inv.Total), 0)
          FROM Invoice inv
          INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
          INNER JOIN InvoiceSourceM isrc ON isrc.Id = inv.SourceTypeId
          WHERE inv.IsCreditNote = 0
            AND ist.StatusCode <> 'cancelled'
            AND (
              (isrc.SourceCode = 'so' AND inv.SourceID = s.SoID)
              OR (isrc.SourceCode = 'delivery' AND inv.SourceID IN (SELECT d.ID FROM SODelivery d WHERE d.SoID = s.SoID))
            )
        ) AS InvoicedTotal,
        (
          COALESCE((
            SELECT SUM(COALESCE(cp.AmountReceived, 0) - COALESCE(cp.BalanceToReturn, 0))
            FROM SOPayments sp
            INNER JOIN CashPayments cp ON cp.PaymentID = sp.PaymentID
            WHERE sp.SoID = s.SoID
          ), 0)
          + COALESCE((
            SELECT SUM(COALESCE(btp.Amount, 0))
            FROM SOPayments sp
            INNER JOIN BankTransferPayments btp ON btp.PaymentID = sp.PaymentID
            WHERE sp.SoID = s.SoID
          ), 0)
          + COALESCE((
            SELECT SUM(COALESCE(chq.Amount, 0))
            FROM SOPayments sp
            INNER JOIN ChequePayments chq ON chq.PaymentID = sp.PaymentID
            WHERE sp.SoID = s.SoID
              AND COALESCE(chq.Collected, 0) = 1
          ), 0)
        ) AS SettledSOPayments,
        (
          SELECT COALESCE(SUM(ipl.AmountApplied), 0)
          FROM SOPayments sp
          INNER JOIN InvoicePaymentLink ipl ON ipl.PaymentID = sp.PaymentID
          INNER JOIN Invoice inv ON inv.InvoiceID = ipl.InvoiceID
          INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
          WHERE sp.SoID = s.SoID
            AND ist.StatusCode <> 'cancelled'
        ) AS LinkedPaymentAmount
      FROM SO s
      INNER JOIN SoCustomer sc ON sc.SoID = s.SoID
      WHERE sc.CustomerID = ?
    `)
    .all(customerId)

  let exposure = 0
  for (const row of openSOs) {
    const orderTotal = round2(row.Category === "battery" ? row.BatteryTotal : row.TyreTotal)
    const invoicedTotal = round2(row.InvoicedTotal)
    const uninvoicedPortion = Math.max(0, round2(orderTotal - invoicedTotal))
    if (uninvoicedPortion <= 0.005) continue

    const unallocatedPayments = Math.max(0, round2((row.SettledSOPayments || 0) - (row.LinkedPaymentAmount || 0)))
    const netSOExposure = Math.max(0, round2(uninvoicedPortion - unallocatedPayments))
    exposure = round2(exposure + netSOExposure)
  }

  return exposure
}
