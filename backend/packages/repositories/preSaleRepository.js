const db = require("../database/connection")

const DELIVERY_READINESS_SQL = `
  COALESCE((
    SELECT COUNT(DISTINCT s_link.SoID)
    FROM (
      SELECT pso.SOID AS SoID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID AS SoID WHERE ps.ConvertedSOID IS NOT NULL
    ) s_link
    INNER JOIN SO s_chk ON s_chk.SoID = s_link.SoID
  ), 0) AS LinkedSoCount,
  COALESCE((SELECT SUM(psi.Quantity) FROM PreSaleItems psi WHERE psi.PreSaleId = ps.PreSaleID), 0) AS OrderedQty,
  COALESCE((
    SELECT COUNT(d.ID)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS DeliveryCount,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN 1 ELSE 0 END)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS PendingDeliveryCount,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN 1 ELSE 0 END)
    FROM SODelivery d
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS CompletedDeliveryCount,
  COALESCE((
    SELECT SUM(dl.Qty)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS DeliveredQty,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN dl.Qty ELSE 0 END)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS CompletedDeliveredQty,
  COALESCE((
    SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN dl.Qty ELSE 0 END)
    FROM SODeliveryLine dl
    INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
    WHERE d.SoID IN (
      SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
      UNION
      SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
    )
  ), 0) AS PendingDeliveryQty,
  CASE WHEN EXISTS (
    SELECT 1
    FROM SODelivery d
    WHERE COALESCE(d.IsCompleted, 1) = 0
      AND d.SoID IN (
        SELECT pso.SOID FROM PreSaleSO pso WHERE pso.PreSaleID = ps.PreSaleID
        UNION
        SELECT ps.ConvertedSOID WHERE ps.ConvertedSOID IS NOT NULL
      )
  ) THEN 1 ELSE 0 END AS IsReadyToDeliver
`

const PRESALE_PAGED_SORT_COLUMNS = {
  PreSaleID: "PreSaleID",
  InquiryID: "PreSaleID",
  Date: "Date",
  CustomerName: "SortCustomerName",
}

exports.getPreSalesPaged = (rawParams = {}) => {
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
    sortBy = "PreSaleID",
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
  const safeSortCol = Object.prototype.hasOwnProperty.call(PRESALE_PAGED_SORT_COLUMNS, sortBy)
    ? PRESALE_PAGED_SORT_COLUMNS[sortBy]
    : "PreSaleID"

  const cteSql = `
    WITH base AS (
      SELECT
        ps.PreSaleID,
        ps.PreSaleID AS InquiryID,
        ps.Date,
        ps.CustomerID,
        ps.IsAdminApproved,
        ps.Notes,
        ps.ConvertedSOID,
        ps.SalesRepID,
        COALESCE(ps.Category, 'unified') AS Category,
        COALESCE(ps.IsCompleted, 0) AS IsCompleted,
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
      FROM PreSale ps
      LEFT JOIN CustomerM c ON c.CustomerID = ps.CustomerID
      LEFT JOIN PreSaleWalkinLink pwl ON pwl.PreSaleID = ps.PreSaleID
      LEFT JOIN WalkinCustomer wc ON wc.ID = pwl.WalkinCustomerID
    )
  `

  const whereParts = []
  const whereParams = []

  if (safeCategory !== "all") {
    whereParts.push("LOWER(Category) = ?")
    whereParams.push(safeCategory)
  }

  if (safeProductTypeId !== null) {
    whereParts.push("EXISTS (SELECT 1 FROM PreSaleItems psi WHERE psi.PreSaleId = base.PreSaleID AND psi.ProductTypeId = ?)")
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
      LOWER(CAST(PreSaleID AS TEXT)) LIKE ?
      OR LOWER('#' || CAST(PreSaleID AS TEXT)) LIKE ?
      OR LOWER('ps-' || CAST(PreSaleID AS TEXT)) LIKE ?
      OR LOWER(COALESCE(CAST(ConvertedSOID AS TEXT), '')) LIKE ?
      OR LOWER(COALESCE(Date, '')) LIKE ?
      OR LOWER(COALESCE(Category, '')) LIKE ?
      OR LOWER(COALESCE(CustomerName, '')) LIKE ?
      OR LOWER(COALESCE(CustomerCode, '')) LIKE ?
      OR LOWER(COALESCE(WalkinCustomerName, '')) LIKE ?
      OR LOWER(COALESCE(Notes, '')) LIKE ?
      OR EXISTS (
        SELECT 1 FROM PreSaleItems psi
        INNER JOIN ProductM p ON p.Id = psi.ProductId
        WHERE psi.PreSaleId = base.PreSaleID
          AND p.SearchText LIKE ?
      )
    )`)
    for (let k = 0; k < 11; k += 1) {
      whereParams.push(like)
    }
  }

  const whereSql = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : ""
  const orderBy =
    safeSortCol === "PreSaleID"
      ? `ORDER BY PreSaleID ${safeSortOrder}`
      : `ORDER BY ${safeSortCol} ${safeSortOrder}, PreSaleID DESC`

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
      SELECT LOWER(COALESCE(Category, 'unified')) AS cat, COUNT(*) AS cnt
      FROM PreSale
      GROUP BY LOWER(COALESCE(Category, 'unified'))
    `,
    )
    .all()

  let tyreCount = 0
  let batteryCount = 0
  let unifiedCount = 0
  for (const row of countRows) {
    if (row.cat === "battery") batteryCount += Number(row.cnt) || 0
    else if (row.cat === "tyre") tyreCount += Number(row.cnt) || 0
    else unifiedCount += Number(row.cnt) || 0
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

exports.getAllPreSales = () => {
  return db
    .prepare(`
      SELECT
        ps.*,
        ps.PreSaleID AS InquiryID,
        COALESCE(ps.Category, 'unified') AS Category,
        COALESCE(ps.IsCompleted, 0) AS IsCompleted,
        c.Name AS CustomerName,
        c.CustomerCode,
        ${DELIVERY_READINESS_SQL}
      FROM PreSale ps
      LEFT JOIN CustomerM c ON c.CustomerID = ps.CustomerID
    `)
    .all()
}

exports.getPreSaleById = (id) => {
  return db
    .prepare(`
      SELECT
        ps.*,
        ps.PreSaleID AS InquiryID,
        COALESCE(ps.Category, 'unified') AS Category,
        COALESCE(ps.IsCompleted, 0) AS IsCompleted,
        c.Name AS CustomerName,
        c.CustomerCode,
        ${DELIVERY_READINESS_SQL}
      FROM PreSale ps
      LEFT JOIN CustomerM c ON c.CustomerID = ps.CustomerID
      WHERE ps.PreSaleID = ?
    `)
    .get(id)
}

exports.getPreSaleByReminderId = (reminderId) => {
  return db
    .prepare(`
      SELECT
        ps.*,
        ps.PreSaleID AS InquiryID,
        COALESCE(ps.Category, 'unified') AS Category,
        COALESCE(ps.IsCompleted, 0) AS IsCompleted,
        c.Name AS CustomerName,
        c.CustomerCode,
        ps.Notes AS PreSaleNotes
      FROM PreSale ps
      INNER JOIN PreSaleReminder pr ON pr.PreSaleID = ps.PreSaleID
      LEFT JOIN CustomerM c ON c.CustomerID = ps.CustomerID
      WHERE pr.ReminderID = ?
    `)
    .get(reminderId)
}

exports.createPreSale = (data) => {
  const category = (data.Category || "unified").toLowerCase()
  const isCompleted = data.IsCompleted ? 1 : 0
  const result = db
    .prepare(
      `INSERT INTO PreSale (Date, Category, CustomerID, Notes, IsAdminApproved, ConvertedSOID, IsCompleted, SalesRepID)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      data.Date,
      category,
      data.CustomerID,
      data.Notes,
      data.IsAdminApproved,
      data.ConvertedSOID,
      isCompleted,
      data.SalesRepID || null
    )
  return result.lastInsertRowid
}

exports.updatePreSale = (id, data) => {
  const category = (data.Category || "unified").toLowerCase()
  const isCompleted = data.IsCompleted ? 1 : 0
  const result = db
    .prepare(
      `UPDATE PreSale
       SET Date = ?, Category = ?, CustomerID = ?, Notes = ?, IsAdminApproved = ?, ConvertedSOID = ?, IsCompleted = ?, SalesRepID = COALESCE(?, SalesRepID)
       WHERE PreSaleID = ?`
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

exports.deletePreSale = (id) => {
  return db.prepare("DELETE FROM PreSale WHERE PreSaleID = ?").run(id)
}

exports.clearConvertedSOIDBySoId = (soId) => {
  return db
    .prepare("UPDATE PreSale SET ConvertedSOID = NULL WHERE ConvertedSOID = ?")
    .run(soId)
}

exports.updateApprovalStatus = (id, isApproved) => {
  return db
    .prepare("UPDATE PreSale SET IsAdminApproved = ? WHERE PreSaleID = ?")
    .run(isApproved ? 1 : 0, id)
}

exports.updateCompletionStatus = (id, isCompleted) => {
  return db
    .prepare("UPDATE PreSale SET IsCompleted = ? WHERE PreSaleID = ?")
    .run(isCompleted ? 1 : 0, id)
}
