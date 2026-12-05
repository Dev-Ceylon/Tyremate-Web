const db = require("../database/connection")

/**
 * Fetches full customer profile (including primary contact, primary address,
 * credit terms, and available store credit) for the Customer Account Statement.
 */
exports.getCustomerStatementProfile = (customerId) => {
  return db
    .prepare(`
      SELECT
        c.CustomerID,
        c.CustomerCode,
        c.Name,
        c.TinNo,
        c.VatNo,
        c.CreditLimit,
        COALESCE(c.CreditPeriodDays, 0) AS CreditPeriodDays,
        COALESCE(c.CreditHold, 0) AS CreditHold,
        c.CreditHoldReason,
        COALESCE(
          (SELECT ct.PhoneNumber FROM CustomerContact ct WHERE ct.CustomerID = c.CustomerID ORDER BY ct.IsPrimary DESC, ct.ID ASC LIMIT 1),
          ''
        ) AS Phone,
        COALESCE(
          (SELECT ce.EmailAddress FROM CustomerEmail ce WHERE ce.CustomerID = c.CustomerID ORDER BY ce.IsPrimary DESC, ce.ID ASC LIMIT 1),
          ''
        ) AS Email,
        COALESCE(
          (SELECT TRIM(
            COALESCE(ca.AddressLine1, '')
            || CASE WHEN ca.AddressLine2 IS NOT NULL AND ca.AddressLine2 <> '' THEN ', ' || ca.AddressLine2 ELSE '' END
            || CASE WHEN ca.City IS NOT NULL AND ca.City <> '' THEN ', ' || ca.City ELSE '' END,
            ', '
          )
          FROM CustomerAddress ca
          WHERE ca.CustomerID = c.CustomerID
          ORDER BY ca.IsPrimary DESC, ca.ID ASC
          LIMIT 1),
          ''
        ) AS Address,
        COALESCE(cc.AvailableAmount, 0) AS AvailableStoreCredit
      FROM CustomerM c
      LEFT JOIN CustomerCreditM cc ON cc.CustomerID = c.CustomerID
      WHERE c.CustomerID = ?
    `)
    .get(customerId)
}

/**
 * Fetches all non-cancelled invoices and invoice credit notes for a customer
 * up to `toDate` (inclusive), ordered chronologically.
 */
exports.getStatementInvoices = (customerId, toDate) => {
  return db
    .prepare(`
      SELECT
        i.InvoiceID,
        i.InvoiceNumber,
        i.InvoiceDate,
        i.DueDate,
        COALESCE(i.DueDate, i.InvoiceDate) AS EffectiveDueDate,
        src.SourceCode AS SourceType,
        src.SourceName AS SourceName,
        i.SourceID,
        i.Total,
        i.AmountPaid,
        i.BalanceDue,
        st.StatusCode AS Status,
        i.IsCreditNote,
        i.CreditNoteOf,
        orig.InvoiceNumber AS CreditNoteOfNumber,
        i.Notes
      FROM Invoice i
      INNER JOIN InvoiceStatusM st ON st.Id = i.StatusId
      INNER JOIN InvoiceSourceM src ON src.Id = i.SourceTypeId
      LEFT JOIN Invoice orig ON orig.InvoiceID = i.CreditNoteOf
      WHERE i.CustomerID = ?
        AND st.StatusCode <> 'can'
        AND i.InvoiceDate <= ?
      ORDER BY i.InvoiceDate ASC, i.InvoiceID ASC
    `)
    .all(customerId, toDate)
}

/**
 * Fetches all invoice-linked payments for a customer's non-cancelled invoices,
 * including method details (Cash, Bank Transfer, Cheque + cleared status).
 */
exports.getStatementInvoicePayments = (customerId, toDate) => {
  return db
    .prepare(`
      SELECT
        ipl.ID AS LinkID,
        ipl.InvoiceID,
        inv.InvoiceNumber,
        inv.InvoiceDate,
        ipl.PaymentID,
        ipl.AmountApplied,
        COALESCE(DATE(ipl.CreatedDateTime), inv.InvoiceDate) AS PaymentDate,
        CASE
          WHEN cp.ID IS NOT NULL THEN 'Cash'
          WHEN btp.ID IS NOT NULL THEN 'Bank Transfer'
          WHEN chq.ID IS NOT NULL THEN 'Cheque'
          ELSE 'Payment'
        END AS PaymentMethod,
        chq.ChequeNumber,
        chq.ChequeDate,
        chq.BankName AS ChequeBankName,
        CASE
          WHEN chq.ID IS NOT NULL THEN COALESCE(chq.Collected, 0)
          ELSE 1
        END AS IsSettled
      FROM InvoicePaymentLink ipl
      INNER JOIN Invoice inv ON inv.InvoiceID = ipl.InvoiceID
      INNER JOIN InvoiceStatusM st ON st.Id = inv.StatusId
      LEFT JOIN CashPayments cp ON cp.PaymentID = ipl.PaymentID
      LEFT JOIN BankTransferPayments btp ON btp.PaymentID = ipl.PaymentID
      LEFT JOIN ChequePayments chq ON chq.PaymentID = ipl.PaymentID
      WHERE inv.CustomerID = ?
        AND inv.IsCreditNote = 0
        AND st.StatusCode <> 'can'
        AND COALESCE(DATE(ipl.CreatedDateTime), inv.InvoiceDate) <= ?
      ORDER BY PaymentDate ASC, ipl.ID ASC
    `)
    .all(customerId, toDate)
}
