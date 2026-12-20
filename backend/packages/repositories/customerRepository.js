const db = require("../database/connection")

exports.getAllCustomers = () => {
  return db
    .prepare(`
      SELECT
        CustomerID,
        CustomerCode,
        Name,
        TinNo,
        VatNo,
        NoOfInquiries,
        NoOfActualOrders,
        TotalPurchasedValue,
        Birthday,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason,
        -- Primary (else first) phone and address for the list view, like suppliers.
        (SELECT cc.PhoneNumber FROM CustomerContact cc WHERE cc.CustomerID = CustomerM.CustomerID ORDER BY cc.IsPrimary DESC, cc.ID ASC LIMIT 1) AS Contact,
        (SELECT TRIM(COALESCE(ca.AddressLine1, '') || CASE WHEN ca.City IS NOT NULL AND ca.City <> '' THEN ', ' || ca.City ELSE '' END, ', ')
           FROM CustomerAddress ca WHERE ca.CustomerID = CustomerM.CustomerID ORDER BY ca.IsPrimary DESC, ca.ID ASC LIMIT 1) AS Address,
        (SELECT COALESCE(SUM(inv.BalanceDue), 0)
           FROM Invoice inv
           INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
           WHERE inv.CustomerID = CustomerM.CustomerID
             AND inv.IsCreditNote = 0
             AND ist.StatusCode NOT IN ('paid', 'can')
             AND inv.BalanceDue > 0) AS OutstandingBalance,
        (SELECT COALESCE(SUM(inv.BalanceDue), 0)
           FROM Invoice inv
           INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
           WHERE inv.CustomerID = CustomerM.CustomerID
             AND inv.IsCreditNote = 0
             AND ist.StatusCode NOT IN ('paid', 'can')
             AND inv.BalanceDue > 0
             AND inv.DueDate IS NOT NULL
             AND inv.DueDate < date('now', 'localtime')) AS OverdueBalance
      FROM CustomerM
      ORDER BY CustomerID DESC
    `)
    .all()
}

exports.searchCustomers = ({ searchTerm = "", limit = 50, offset = 0 } = {}) => {
  const parsedLimit = Number(limit)
  const safeLimit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.max(1, Math.min(Math.floor(parsedLimit), 100))
      : 50

  const parsedOffset = Number(offset)
  const safeOffset = Number.isFinite(parsedOffset) && parsedOffset > 0
    ? Math.floor(parsedOffset)
    : 0

  const tokens = String(searchTerm ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)

  const params = []
  const whereGroups = []

  for (const token of tokens) {
    const pattern = `%${token}%`
    params.push(pattern, pattern, pattern, pattern, pattern)
    whereGroups.push(`(
      CustomerM.CustomerCode LIKE ?
      OR CustomerM.Name LIKE ?
      OR CustomerM.TinNo LIKE ?
      OR CustomerM.VatNo LIKE ?
      OR EXISTS (
        SELECT 1 FROM CustomerContact cc
        WHERE cc.CustomerID = CustomerM.CustomerID
          AND cc.PhoneNumber LIKE ?
      )
    )`)
  }

  const whereClause = whereGroups.length > 0 ? `WHERE ${whereGroups.join(" AND ")}` : ""

  const countRow = db
    .prepare(`SELECT COUNT(*) AS totalCount FROM CustomerM ${whereClause}`)
    .get(...params)

  const items = db
    .prepare(`
      SELECT
        CustomerID,
        CustomerCode,
        Name,
        TinNo,
        VatNo,
        NoOfInquiries,
        NoOfActualOrders,
        TotalPurchasedValue,
        Birthday,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason,
        (SELECT cc.PhoneNumber FROM CustomerContact cc WHERE cc.CustomerID = CustomerM.CustomerID ORDER BY cc.IsPrimary DESC, cc.ID ASC LIMIT 1) AS Contact,
        (SELECT TRIM(COALESCE(ca.AddressLine1, '') || CASE WHEN ca.City IS NOT NULL AND ca.City <> '' THEN ', ' || ca.City ELSE '' END, ', ')
           FROM CustomerAddress ca WHERE ca.CustomerID = CustomerM.CustomerID ORDER BY ca.IsPrimary DESC, ca.ID ASC LIMIT 1) AS Address,
        (SELECT COALESCE(SUM(inv.BalanceDue), 0)
           FROM Invoice inv
           INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
           WHERE inv.CustomerID = CustomerM.CustomerID
             AND inv.IsCreditNote = 0
             AND ist.StatusCode NOT IN ('paid', 'can')
             AND inv.BalanceDue > 0) AS OutstandingBalance,
        (SELECT COALESCE(SUM(inv.BalanceDue), 0)
           FROM Invoice inv
           INNER JOIN InvoiceStatusM ist ON ist.Id = inv.StatusId
           WHERE inv.CustomerID = CustomerM.CustomerID
             AND inv.IsCreditNote = 0
             AND ist.StatusCode NOT IN ('paid', 'can')
             AND inv.BalanceDue > 0
             AND inv.DueDate IS NOT NULL
             AND inv.DueDate < date('now', 'localtime')) AS OverdueBalance
      FROM CustomerM
      ${whereClause}
      ORDER BY CustomerID DESC
      LIMIT ? OFFSET ?
    `)
    .all(...params, safeLimit, safeOffset)

  return {
    items,
    totalCount: Number(countRow?.totalCount ?? 0),
  }
}

exports.getCustomerById = (customerId) => {
  return db
    .prepare(`
      SELECT
        CustomerID,
        CustomerCode,
        Name,
        TinNo,
        VatNo,
        NoOfInquiries,
        NoOfActualOrders,
        TotalPurchasedValue,
        Birthday,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason
      FROM CustomerM
      WHERE CustomerID = ?
    `)
    .get(customerId)
}

exports.getCustomerByCode = (customerCode) => {
  return db
    .prepare(`
      SELECT
        CustomerID,
        CustomerCode,
        Name,
        TinNo,
        VatNo,
        NoOfInquiries,
        NoOfActualOrders,
        TotalPurchasedValue,
        Birthday,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason
      FROM CustomerM
      WHERE CustomerCode = ?
    `)
    .get(customerCode)
}

exports.createCustomer = (customer) => {
  const result = db
    .prepare(`
      INSERT INTO CustomerM (
        CustomerCode,
        Name,
        TinNo,
        VatNo,
        NoOfInquiries,
        NoOfActualOrders,
        TotalPurchasedValue,
        Birthday,
        CreditLimit,
        CreditPeriodDays,
        CreditHold,
        CreditHoldReason
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      customer.CustomerCode,
      customer.Name,
      customer.TinNo,
      customer.VatNo,
      customer.NoOfInquiries,
      customer.NoOfActualOrders,
      customer.TotalPurchasedValue,
      customer.Birthday,
      customer.CreditLimit ?? null,
      customer.CreditPeriodDays ?? 0,
      customer.CreditHold ? 1 : 0,
      customer.CreditHoldReason ?? null
    )

  return exports.getCustomerById(result.lastInsertRowid)
}

exports.updateCustomer = (customerId, customer) => {
  const result = db
    .prepare(`
      UPDATE CustomerM
      SET
        CustomerCode = ?,
        Name = ?,
        TinNo = ?,
        VatNo = ?,
        Birthday = ?,
        CreditLimit = ?,
        CreditPeriodDays = ?,
        CreditHold = ?,
        CreditHoldReason = ?
      WHERE CustomerID = ?
    `)
    .run(
      customer.CustomerCode,
      customer.Name,
      customer.TinNo,
      customer.VatNo,
      customer.Birthday,
      customer.CreditLimit ?? null,
      customer.CreditPeriodDays ?? 0,
      customer.CreditHold ? 1 : 0,
      customer.CreditHoldReason ?? null,
      customerId
    )

  if (result.changes === 0) {
    return null
  }

  return exports.getCustomerById(customerId)
}

exports.deleteCustomerContactsByCustomerId = (customerId) => {
  return db
    .prepare("DELETE FROM CustomerContact WHERE CustomerID = ?")
    .run(customerId)
}

exports.deleteCustomerEmailsByCustomerId = (customerId) => {
  return db
    .prepare("DELETE FROM CustomerEmail WHERE CustomerID = ?")
    .run(customerId)
}

exports.deleteCustomerAddressesByCustomerId = (customerId) => {
  return db
    .prepare("DELETE FROM CustomerAddress WHERE CustomerID = ?")
    .run(customerId)
}

exports.hasCustomerSalesOrders = (customerId) => {
  const row = db
    .prepare("SELECT 1 FROM SoCustomer WHERE CustomerID = ? LIMIT 1")
    .get(customerId)
  return !!row
}

exports.hasCustomerInquiries = (customerId) => {
  const row = db
    .prepare("SELECT 1 FROM Inquiry WHERE CustomerID = ? LIMIT 1")
    .get(customerId)
  return !!row
}

exports.hasCustomerDAGs = (customerId) => {
  const row = db
    .prepare("SELECT 1 FROM DAG WHERE CustomerID = ? LIMIT 1")
    .get(customerId)
  return !!row
}

exports.deleteCustomer = (customerId) => {
  return db
    .prepare("DELETE FROM CustomerM WHERE CustomerID = ?")
    .run(customerId)
}

exports.createCustomerContact = (contact) => {
  return db
    .prepare(`
      INSERT INTO CustomerContact (CustomerID, PhoneNumber, IsPrimary)
      VALUES (?, ?, ?)
    `)
    .run(contact.CustomerID, contact.PhoneNumber, contact.IsPrimary)
}

exports.createCustomerEmail = (email) => {
  return db
    .prepare(`
      INSERT INTO CustomerEmail (CustomerID, EmailAddress, IsPrimary)
      VALUES (?, ?, ?)
    `)
    .run(email.CustomerID, email.EmailAddress, email.IsPrimary)
}

exports.createCustomerAddress = (address) => {
  return db
    .prepare(`
      INSERT INTO CustomerAddress (
        CustomerID,
        AddressType,
        AddressLine1,
        AddressLine2,
        City,
        State,
        PostalCode,
        IsPrimary
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      address.CustomerID,
      address.AddressType,
      address.AddressLine1,
      address.AddressLine2,
      address.City,
      address.State,
      address.PostalCode,
      address.IsPrimary
    )
}

exports.getCustomerContactsByCustomerId = (customerId) => {
  return db
    .prepare(`
      SELECT PhoneNumber, IsPrimary
      FROM CustomerContact
      WHERE CustomerID = ?
    `)
    .all(customerId)
}

exports.getCustomerEmailsByCustomerId = (customerId) => {
  return db
    .prepare(`
      SELECT EmailAddress, IsPrimary
      FROM CustomerEmail
      WHERE CustomerID = ?
    `)
    .all(customerId)
}

exports.getCustomerAddressesByCustomerId = (customerId) => {
  return db
    .prepare(`
      SELECT AddressType, AddressLine1, AddressLine2, City, State, PostalCode, IsPrimary
      FROM CustomerAddress
      WHERE CustomerID = ?
    `)
    .all(customerId)
}

exports.getNextCustomerCode = () => {
  const row = db
    .prepare("SELECT MAX(CustomerID) AS MaxId FROM CustomerM")
    .get()

  const nextNumber = (row?.MaxId ?? 0) + 1
  return `CUS${String(nextNumber).padStart(5, "0")}`
}
