const db = require("../database/connection")

/**
 * Fetches all open (unpaid, non-credit-note, non-cancelled) invoices as of `asOfDate`,
 * joined with customer credit terms and available store credit.
 *
 * Invoices dated after `asOfDate` are excluded so historical as-of snapshots remain accurate.
 * Effective due date falls back to InvoiceDate when DueDate is NULL.
 */
exports.getOpenReceivableInvoices = ({ asOfDate, customerId = null } = {}) => {
  const conditions = [
    "i.IsCreditNote = 0",
    "st.StatusCode NOT IN ('paid', 'can')",
    "i.BalanceDue > 0.005",
    "i.InvoiceDate <= ?",
  ]
  const params = [asOfDate, asOfDate]

  if (customerId !== null && customerId !== undefined) {
    conditions.push("i.CustomerID = ?")
    params.push(Number(customerId))
  }

  return db
    .prepare(`
      SELECT
        i.InvoiceID,
        i.InvoiceNumber,
        i.InvoiceDate,
        i.DueDate,
        COALESCE(i.DueDate, i.InvoiceDate) AS EffectiveDueDate,
        CAST(julianday(?) - julianday(COALESCE(i.DueDate, i.InvoiceDate)) AS INTEGER) AS DaysPastDue,
        src.SourceCode AS SourceType,
        i.SourceID,
        i.CustomerID,
        i.WalkinCustomerID,
        COALESCE(c.CustomerCode, 'WALK-IN') AS CustomerCode,
        COALESCE(c.Name, i.CustomerName, 'Walk-in Customer') AS CustomerName,
        COALESCE(
          (SELECT ct.PhoneNumber FROM CustomerContact ct WHERE ct.CustomerID = c.CustomerID ORDER BY ct.IsPrimary DESC, ct.ID ASC LIMIT 1),
          i.CustomerPhone,
          ''
        ) AS CustomerPhone,
        c.CreditLimit,
        COALESCE(c.CreditPeriodDays, 0) AS CreditPeriodDays,
        COALESCE(c.CreditHold, 0) AS CreditHold,
        c.CreditHoldReason,
        COALESCE(cc.AvailableAmount, 0) AS AvailableStoreCredit,
        i.Total,
        i.AmountPaid,
        i.BalanceDue,
        st.StatusCode AS Status
      FROM Invoice i
      INNER JOIN InvoiceStatusM st ON st.Id = i.StatusId
      INNER JOIN InvoiceSourceM src ON src.Id = i.SourceTypeId
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      LEFT JOIN CustomerCreditM cc ON cc.CustomerID = i.CustomerID
      WHERE ${conditions.join(" AND ")}
      ORDER BY DaysPastDue DESC, i.InvoiceDate ASC, i.InvoiceID ASC
    `)
    .all(...params)
}
