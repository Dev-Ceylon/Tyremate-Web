const db = require("../database/connection")
const inquiryBatteriesRepo = require("./inquiryBatteriesRepository")

// "Available to sell" stock: only Default (df) locations count, matching the
// sales-order auto-PO drain logic so inquiry NeedToOrderQty cannot disagree
// with what an SO can actually fulfil.
const AVAILABLE_STOCK_SQL = `
        SELECT sm.TyreId, SUM(sm.Qty) AS AvailableQuantity
        FROM StorageManager sm
        INNER JOIN StorageLocationM sl ON sl.Id = sm.LocationID
        INNER JOIN StorageLocationTypeM slt ON slt.Id = sl.LocationTypeId
        WHERE LOWER(slt.LocationTypeCode) = 'df'
        GROUP BY sm.TyreId
      `

const DELIVERY_READINESS_SQL = `
  COALESCE((
    SELECT COUNT(DISTINCT s_link.SoID)
    FROM (
      SELECT iso.SOID AS SoID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID AS SoID WHERE i.ConvertedSOID IS NOT NULL
    ) s_link
    INNER JOIN SO s_chk ON s_chk.SoID = s_link.SoID
  ), 0) AS LinkedSoCount,
  CASE
    WHEN EXISTS (SELECT 1 FROM InquiryItems ii WHERE ii.InquiryId = i.InquiryID)
      THEN COALESCE((SELECT SUM(ii.Quantity) FROM InquiryItems ii WHERE ii.InquiryId = i.InquiryID), 0)
    WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'battery'
      THEN COALESCE((SELECT SUM(ib.Qty) FROM InquiryBatteries ib WHERE ib.InquiryID = i.InquiryID), 0)
    ELSE COALESCE((SELECT SUM(it.Qty) FROM InquiryTyres it WHERE it.InquiryID = i.InquiryID), 0)
  END AS OrderedQty,
  COALESCE((
    SELECT COUNT(d.ID)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS DeliveryCount,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN 1 ELSE 0 END)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS PendingDeliveryCount,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN 1 ELSE 0 END)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS CompletedDeliveryCount,
  COALESCE((
    SELECT SUM(dl.Qty)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS DeliveredQty,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN dl.Qty ELSE 0 END)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS CompletedDeliveredQty,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN dl.Qty ELSE 0 END)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
      UNION
      SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
    )
  ), 0) AS PendingDeliveryQty,
  CASE WHEN EXISTS (
    SELECT 1
    FROM SODelivery d
    WHERE COALESCE(d.IsCompleted, 1) = 0
      AND d.SoID IN (
        SELECT iso.SOID FROM InquirySO iso WHERE iso.InquiryID = i.InquiryID
        UNION
        SELECT i.ConvertedSOID WHERE i.ConvertedSOID IS NOT NULL
      )
  ) THEN 1 ELSE 0 END AS IsReadyToDeliver
`

const INQUIRY_PAGED_SORT_COLUMNS = {
  InquiryID: "InquiryID",
  Date: "Date",
  CustomerName: "SortCustomerName",
}

exports.getInquiriesPaged = (rawParams = {}) => {
  const params = rawParams && typeof rawParams === "object" ? rawParams : {}
  const {
    category = "all",
    productTypeId = null,
    conversion = "all",
    status = "all",
    delivery = "all",
    date = "",
    search = "",
    page = 1,
    limit = 25,
    sortBy = "InquiryID",
    sortOrder = "DESC",
  } = params

  const safeCategory = ["all", "tyre", "battery", "unified"].includes(category) ? category : "all"
  const safeProductTypeId =
    productTypeId !== null && productTypeId !== undefined && productTypeId !== "" && Number.isInteger(Number(productTypeId))
      ? Number(productTypeId)
      : null
  const safeConversion = ["all", "converted", "unconverted"].includes(conversion) ? conversion : "all"
  const safeStatus = ["all", "pending", "completed"].includes(status) ? status : "all"
  const safeDelivery = ["all", "ready", "not_ready", "delivered"].includes(delivery) ? delivery : "all"
  const safeDate = typeof date === "string" ? date.trim().slice(0, 20) : ""
  const safeSearch = typeof search === "string" ? search.trim().slice(0, 100) : ""
  const safeLimit = Math.max(1, Math.min(Number(limit) || 25, 500))
  const safePage = Math.max(1, Math.floor(Number(page) || 1))
  const safeOffset = (safePage - 1) * safeLimit
  const safeSortOrder = String(sortOrder).toUpperCase() === "ASC" ? "ASC" : "DESC"
  const safeSortCol = Object.prototype.hasOwnProperty.call(INQUIRY_PAGED_SORT_COLUMNS, sortBy)
    ? INQUIRY_PAGED_SORT_COLUMNS[sortBy]
    : "InquiryID"

  const cteSql = `
    WITH base AS (
      SELECT
        i.InquiryID,
        i.Date,
        i.CustomerID,
        i.IsAdminApproved,
        i.Notes,
        i.ConvertedSOID,
        i.SalesRepID,
        COALESCE(i.Category, 'tyre') AS Category,
        COALESCE(i.IsCompleted, 0) AS IsCompleted,
        c.Name AS CustomerName,
        c.CustomerCode,
        wc.ID AS WalkinID,
        wc.CustomerName AS WalkinCustomerName,
        wc.CustomerPhone AS WalkinCustomerPhone,
        wc.CustomerAddress AS WalkinCustomerAddress,
        wc.CustomerEmail AS WalkinCustomerEmail,
        wc.VehicleNumber AS WalkinVehicleNumber,
        wc.TinNo AS WalkinTinNo,
        wc.VatNo AS WalkinVatNo,
        COALESCE(wc.CustomerName, c.Name, '') AS SortCustomerName,
        ${DELIVERY_READINESS_SQL}
      FROM Inquiry i
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      LEFT JOIN InquiryWalkinLink iwl ON iwl.InquiryID = i.InquiryID
      LEFT JOIN WalkinCustomer wc ON wc.ID = iwl.WalkinCustomerID
    )
  `

  const whereParts = []
  const whereParams = []

  if (safeCategory !== "all") {
    whereParts.push("LOWER(Category) = ?")
    whereParams.push(safeCategory)
  }

  if (safeProductTypeId !== null) {
    whereParts.push("EXISTS (SELECT 1 FROM InquiryItems ii WHERE ii.InquiryId = base.InquiryID AND ii.ProductTypeId = ?)")
    whereParams.push(safeProductTypeId)
  }

  if (safeConversion === "converted") {
    whereParts.push("ConvertedSOID IS NOT NULL")
  } else if (safeConversion === "unconverted") {
    whereParts.push("ConvertedSOID IS NULL")
  }

  if (safeStatus === "completed") {
    whereParts.push("IsCompleted = 1")
  } else if (safeStatus === "pending") {
    whereParts.push("IsCompleted = 0")
  }

  const readyCond =
    "(PendingDeliveryCount > 0 OR (IsReadyToDeliver = 1 AND CompletedDeliveryCount = 0 AND DeliveryCount = 0))"
  const deliveredCond = `(NOT ${readyCond} AND (ConvertedSOID IS NOT NULL OR LinkedSoCount > 0 OR DeliveryCount > 0) AND CompletedDeliveryCount > 0 AND (OrderedQty <= 0 OR CompletedDeliveredQty >= OrderedQty))`

  if (safeDelivery === "ready") {
    whereParts.push(readyCond)
  } else if (safeDelivery === "delivered") {
    whereParts.push(deliveredCond)
  } else if (safeDelivery === "not_ready") {
    whereParts.push(`(NOT ${readyCond} AND NOT ${deliveredCond})`)
  }

  if (safeDate) {
    whereParts.push("(Date = ? OR Date LIKE ?)")
    whereParams.push(safeDate, `${safeDate}%`)
  }

  if (safeSearch) {
    const like = `%${safeSearch.toLowerCase()}%`
    whereParts.push(`(
      LOWER(CAST(InquiryID AS TEXT)) LIKE ?
      OR LOWER('#' || CAST(InquiryID AS TEXT)) LIKE ?
      OR LOWER('inq-' || CAST(InquiryID AS TEXT)) LIKE ?
      OR LOWER(COALESCE(CAST(ConvertedSOID AS TEXT), '')) LIKE ?
      OR LOWER(COALESCE(Date, '')) LIKE ?
      OR LOWER(COALESCE(Category, '')) LIKE ?
      OR LOWER(COALESCE(CustomerName, '')) LIKE ?
      OR LOWER(COALESCE(CustomerCode, '')) LIKE ?
      OR LOWER(COALESCE(WalkinCustomerName, '')) LIKE ?
      OR LOWER(COALESCE(Notes, '')) LIKE ?
      OR EXISTS (
        SELECT 1 FROM InquiryTyres it
        INNER JOIN TyreM t ON t.Id = it.TyreID
        WHERE it.InquiryID = base.InquiryID
          AND (
            LOWER(COALESCE(t.Brand, '')) LIKE ?
            OR LOWER(COALESCE(t.Size, '')) LIKE ?
            OR LOWER(COALESCE(t.Pattern, '')) LIKE ?
          )
      )
      OR EXISTS (
        SELECT 1 FROM InquiryBatteries ib
        INNER JOIN BatteryM b ON b.Id = ib.BatteryID
        WHERE ib.InquiryID = base.InquiryID
          AND (
            LOWER(COALESCE(b.Brand, '')) LIKE ?
            OR LOWER(COALESCE(b.Model, '')) LIKE ?
            OR LOWER(COALESCE(b.Capacity, '')) LIKE ?
          )
      )
      OR EXISTS (
        SELECT 1 FROM InquiryItems ii
        INNER JOIN ProductM p ON p.Id = ii.ProductId
        WHERE ii.InquiryId = base.InquiryID
          AND p.SearchText LIKE ?
      )
    )`)
    for (let k = 0; k < 17; k += 1) {
      whereParams.push(like)
    }
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : ""
  const orderBy =
    safeSortCol === "InquiryID"
      ? `ORDER BY InquiryID ${safeSortOrder}`
      : `ORDER BY ${safeSortCol} ${safeSortOrder}, InquiryID DESC`

  const items = db
    .prepare(
      `
      ${cteSql}
      SELECT *
      FROM base
      ${whereSql}
      ${orderBy}
      LIMIT ? OFFSET ?
    `,
    )
    .all(...whereParams, safeLimit, safeOffset)

  const totalCount =
    db
      .prepare(
        `
      ${cteSql}
      SELECT COUNT(*) AS cnt
      FROM base
      ${whereSql}
    `,
      )
      .get(...whereParams)?.cnt ?? 0

  const countRows = db
    .prepare(
      `
      SELECT LOWER(COALESCE(Category, 'tyre')) AS cat, COUNT(*) AS cnt
      FROM Inquiry
      GROUP BY LOWER(COALESCE(Category, 'tyre'))
    `,
    )
    .all()

  let tyreCount = 0
  let batteryCount = 0
  let unifiedCount = 0
  for (const row of countRows) {
    if (row.cat === "battery") batteryCount += Number(row.cnt) || 0
    else if (row.cat === "unified") unifiedCount += Number(row.cnt) || 0
    else tyreCount += Number(row.cnt) || 0
  }
  const categoryCounts = {
    all: tyreCount + batteryCount + unifiedCount,
    tyre: tyreCount,
    battery: batteryCount,
    unified: unifiedCount,
  }

  return {
    items,
    totalCount,
    categoryCounts,
    page: safePage,
    limit: safeLimit,
    offset: safeOffset,
    totalPages: Math.max(1, Math.ceil(totalCount / safeLimit)),
  }
}

exports.getAllInquiries = () => {
  return db.prepare(`
    SELECT
      i.*,
      COALESCE(i.Category, 'tyre') AS Category,
      COALESCE(i.IsCompleted, 0) AS IsCompleted,
      c.Name AS CustomerName,
      c.CustomerCode,
      ${DELIVERY_READINESS_SQL}
    FROM Inquiry i
    LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
  `).all()
}

exports.getInquiryById = (id) => {
  return db.prepare(`
    SELECT
      i.*,
      COALESCE(i.Category, 'tyre') AS Category,
      COALESCE(i.IsCompleted, 0) AS IsCompleted,
      c.Name AS CustomerName,
      c.CustomerCode,
      ${DELIVERY_READINESS_SQL}
    FROM Inquiry i
    LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
    WHERE i.InquiryID = ?
  `).get(id)
}

exports.getInquiryByReminderId = (reminderId) => {
  return db
    .prepare(`
      SELECT i.*, COALESCE(i.Category, 'tyre') AS Category, COALESCE(i.IsCompleted, 0) AS IsCompleted, c.Name AS CustomerName, c.CustomerCode, i.Notes AS InquiryNotes
      FROM Inquiry i
      INNER JOIN InquiryReminder ir ON ir.InquiryID = i.InquiryID
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      WHERE ir.ReminderID = ?
    `)
    .get(reminderId)
}

exports.getInquiryTyresByInquiryId = (inquiryId) => {
  return db.prepare(`
    SELECT 
      it.*, 
      t.Size, 
      t.Pattern, 
      t.Brand,
      t.DiscountOffered,
      COALESCE(stock.AvailableQuantity, 0) AS AvailableQuantity
    FROM InquiryTyres it
    INNER JOIN TyreM t ON t.Id = it.TyreID
    LEFT JOIN (
        ${AVAILABLE_STOCK_SQL}
    ) stock ON stock.TyreId = it.TyreID
    WHERE it.InquiryID = ?
    ORDER BY it.ID DESC
  `).all(inquiryId)
}

exports.getInquiryBatteriesByInquiryId = (inquiryId) => {
  return inquiryBatteriesRepo.getInquiryBatteriesByInquiryId(inquiryId)
}

exports.createInquiry = (data) => {
  const category = (data.Category || "tyre").toLowerCase()
  const isCompleted = data.IsCompleted ? 1 : 0
  const result = db
    .prepare(
      `INSERT INTO Inquiry (Date, Category, CustomerID, Notes, IsAdminApproved, ConvertedSOID, IsCompleted, SalesRepID)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(data.Date, category, data.CustomerID, data.Notes, data.IsAdminApproved, data.ConvertedSOID, isCompleted, data.SalesRepID || null)
  return result.lastInsertRowid
}

exports.createInquiryTyre = (data) => {
  return db
    .prepare(
      `INSERT INTO InquiryTyres (InquiryID, TyreID, Price, Discount, Qty, IsAdminApproved)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.InquiryID,
      data.TyreID,
      data.Price,
      data.Discount,
      data.Qty,
      data.IsAdminApproved
    )
}

exports.createInquiryBattery = (data) => {
  return inquiryBatteriesRepo.createInquiryBattery(data)
}

exports.updateInquiry = (id, data) => {
  const category = (data.Category || "tyre").toLowerCase()
  const isCompleted = data.IsCompleted ? 1 : 0
  const result = db
    .prepare(
      `UPDATE Inquiry
       SET Date = ?, Category = ?, CustomerID = ?, Notes = ?, IsAdminApproved = ?, ConvertedSOID = ?, IsCompleted = ?, SalesRepID = COALESCE(?, SalesRepID)
       WHERE InquiryID = ?`
    )
    .run(
      data.Date,
      category,
      data.CustomerID,
      data.Notes,
      data.IsAdminApproved,
      data.ConvertedSOID,
      isCompleted,
      data.SalesRepID !== undefined ? data.SalesRepID : null,
      id
    )
  return result.changes > 0
}

exports.deleteInquiry = (id) => {
  return db.prepare("DELETE FROM Inquiry WHERE InquiryID = ?").run(id)
}

exports.clearConvertedSOIDBySoId = (soId) => {
  return db
    .prepare("UPDATE Inquiry SET ConvertedSOID = NULL WHERE ConvertedSOID = ?")
    .run(soId)
}

exports.deleteInquiryTyresByInquiryId = (inquiryId) => {
  return db.prepare("DELETE FROM InquiryTyres WHERE InquiryID = ?").run(inquiryId)
}

exports.deleteInquiryBatteriesByInquiryId = (inquiryId) => {
  return inquiryBatteriesRepo.deleteInquiryBatteriesByInquiryId(inquiryId)
}

exports.updateApprovalStatus = (id, isApproved) => {
  return db
    .prepare("UPDATE Inquiry SET IsAdminApproved = ? WHERE InquiryID = ?")
    .run(isApproved ? 1 : 0, id)
}

exports.updateCompletionStatus = (id, isCompleted) => {
  return db
    .prepare("UPDATE Inquiry SET IsCompleted = ? WHERE InquiryID = ?")
    .run(isCompleted ? 1 : 0, id)
}

exports.approveAllTyresForInquiry = (inquiryId) => {
  return db
    .prepare("UPDATE InquiryTyres SET IsAdminApproved = 1 WHERE InquiryID = ?")
    .run(inquiryId)
}

exports.approveAllBatteriesForInquiry = (inquiryId) => {
  return inquiryBatteriesRepo.approveAllBatteriesForInquiry(inquiryId)
}

exports.getInquiriesByReminderIds = (reminderIds) => {
  if (!reminderIds.length) return []
  const placeholders = reminderIds.map(() => "?").join(",")
  return db
    .prepare(`
      SELECT i.*, c.Name AS CustomerName, c.CustomerCode, ir.ReminderID
      FROM Inquiry i
      INNER JOIN InquiryReminder ir ON ir.InquiryID = i.InquiryID
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      WHERE ir.ReminderID IN (${placeholders})
    `)
    .all(...reminderIds)
}

exports.getInquiryTyresByInquiryIds = (inquiryIds) => {
  if (!inquiryIds.length) return []
  const placeholders = inquiryIds.map(() => "?").join(",")
  return db
    .prepare(`
      SELECT
        it.*,
        t.Size,
        t.Pattern,
        t.Brand,
        COALESCE(stock.AvailableQuantity, 0) AS AvailableQuantity
      FROM InquiryTyres it
      INNER JOIN TyreM t ON t.Id = it.TyreID
      LEFT JOIN (
        ${AVAILABLE_STOCK_SQL}
      ) stock ON stock.TyreId = it.TyreID
      WHERE it.InquiryID IN (${placeholders})
      ORDER BY it.ID DESC
    `)
    .all(...inquiryIds)
}

exports.getCustomerContactsByCustomerIds = (customerIds) => {
  if (!customerIds.length) return []
  const placeholders = customerIds.map(() => "?").join(",")
  return db
    .prepare(`
      SELECT CustomerID, PhoneNumber, IsPrimary
      FROM CustomerContact
      WHERE CustomerID IN (${placeholders})
    `)
    .all(...customerIds)
}

exports.getCustomerEmailsByCustomerIds = (customerIds) => {
  if (!customerIds.length) return []
  const placeholders = customerIds.map(() => "?").join(",")
  return db
    .prepare(`
      SELECT CustomerID, EmailAddress, IsPrimary
      FROM CustomerEmail
      WHERE CustomerID IN (${placeholders})
    `)
    .all(...customerIds)
}