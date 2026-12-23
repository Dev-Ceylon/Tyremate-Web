const db = require("../database/connection")

const SO_DATE_EXPR = "substr(COALESCE(s.Date, s.CreatedDateTime), 1, 10)"
const INQ_DATE_EXPR = "substr(i.Date, 1, 10)"

const SO_IS_APPROVED_SQL = "(s.IsAdminApproved = 1 OR LOWER(COALESCE(s.Category, 'tyre')) = 'unified')"

const SO_REP_ATTRIBUTION_SQL = `
  (
    s.SalesRepID = ?
    OR EXISTS (
      SELECT 1 FROM Inquiry i_attr
      WHERE i_attr.ConvertedSOID = s.SoID AND i_attr.SalesRepID = ?
    )
    OR EXISTS (
      SELECT 1 FROM InquirySO iso_attr
      INNER JOIN Inquiry i_attr2 ON i_attr2.InquiryID = iso_attr.InquiryID
      WHERE iso_attr.SOID = s.SoID AND i_attr2.SalesRepID = ?
    )
  )
`

const SO_NET_REVENUE_SQL = `
  CASE
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(si.LineTotal) FROM SOItems si WHERE si.SOId = s.SoID), 0)
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(sb.Price * sb.Qty * (1 - COALESCE(sb.Discount, 0) / 100.0)) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
    ELSE
      COALESCE((SELECT SUM(st.Price * st.Qty * (1 - COALESCE(st.Discount, 0) / 100.0)) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
  END
`

const SO_GROSS_REVENUE_SQL = `
  CASE
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(si.UnitPrice * si.Quantity) FROM SOItems si WHERE si.SOId = s.SoID), 0)
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(sb.Price * sb.Qty) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
    ELSE
      COALESCE((SELECT SUM(st.Price * st.Qty) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
  END
`

const SO_DISCOUNT_SQL = `
  CASE
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(si.UnitPrice * si.Quantity * (COALESCE(si.DiscountPercent, 0) / 100.0)) FROM SOItems si WHERE si.SOId = s.SoID), 0)
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(sb.Price * sb.Qty * (COALESCE(sb.Discount, 0) / 100.0)) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
    ELSE
      COALESCE((SELECT SUM(st.Price * st.Qty * (COALESCE(st.Discount, 0) / 100.0)) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
  END
`

const SO_UNITS_SQL = `
  CASE
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(si.Quantity) FROM SOItems si WHERE si.SOId = s.SoID), 0)
    WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(sb.Qty) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
    ELSE
      COALESCE((SELECT SUM(st.Qty) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
  END
`

const SO_SETTLED_SQL = `
  COALESCE((
    SELECT SUM(
      COALESCE(MAX(0, cp.AmountReceived - COALESCE(cp.BalanceToReturn, 0)), 0) +
      COALESCE(btp.Amount, 0) +
      CASE WHEN chp.ID IS NOT NULL AND chp.Collected = 1 THEN COALESCE(chp.Amount, 0) ELSE 0 END
    )
    FROM SOPayments sp
    LEFT JOIN CashPayments cp ON cp.PaymentID = sp.PaymentID
    LEFT JOIN BankTransferPayments btp ON btp.PaymentID = sp.PaymentID
    LEFT JOIN ChequePayments chp ON chp.PaymentID = sp.PaymentID
    WHERE sp.SoID = s.SoID
  ), 0)
`

const SO_CASH_SQL = `
  COALESCE((
    SELECT SUM(MAX(0, cp.AmountReceived - COALESCE(cp.BalanceToReturn, 0)))
    FROM SOPayments sp
    INNER JOIN CashPayments cp ON cp.PaymentID = sp.PaymentID
    WHERE sp.SoID = s.SoID
  ), 0)
`

const SO_BANK_SQL = `
  COALESCE((
    SELECT SUM(btp.Amount)
    FROM SOPayments sp
    INNER JOIN BankTransferPayments btp ON btp.PaymentID = sp.PaymentID
    WHERE sp.SoID = s.SoID
  ), 0)
`

const SO_CHEQUE_COLLECTED_SQL = `
  COALESCE((
    SELECT SUM(chp.Amount)
    FROM SOPayments sp
    INNER JOIN ChequePayments chp ON chp.PaymentID = sp.PaymentID
    WHERE sp.SoID = s.SoID AND chp.Collected = 1
  ), 0)
`

const SO_CHEQUE_PENDING_SQL = `
  COALESCE((
    SELECT SUM(chp.Amount)
    FROM SOPayments sp
    INNER JOIN ChequePayments chp ON chp.PaymentID = sp.PaymentID
    WHERE sp.SoID = s.SoID AND COALESCE(chp.Collected, 0) = 0
  ), 0)
`

const INQ_NET_REVENUE_SQL = `
  CASE
    WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(ii.LineTotal) FROM InquiryItems ii WHERE ii.InquiryID = i.InquiryID), 0)
    WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(ib.Price * ib.Qty * (1 - COALESCE(ib.Discount, 0) / 100.0)) FROM InquiryBatteries ib WHERE ib.InquiryID = i.InquiryID), 0)
    ELSE
      COALESCE((SELECT SUM(it.Price * it.Qty * (1 - COALESCE(it.Discount, 0) / 100.0)) FROM InquiryTyres it WHERE it.InquiryID = i.InquiryID), 0)
  END
`

const INQ_UNITS_SQL = `
  CASE
    WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'unified' THEN
      COALESCE((SELECT SUM(ii.Quantity) FROM InquiryItems ii WHERE ii.InquiryID = i.InquiryID), 0)
    WHEN LOWER(COALESCE(i.Category, 'tyre')) = 'battery' THEN
      COALESCE((SELECT SUM(ib.Qty) FROM InquiryBatteries ib WHERE ib.InquiryID = i.InquiryID), 0)
    ELSE
      COALESCE((SELECT SUM(it.Qty) FROM InquiryTyres it WHERE it.InquiryID = i.InquiryID), 0)
  END
`

const INQ_HAS_APPROVED_SO_SQL = `
  EXISTS (
    SELECT 1
    FROM SO s_chk
    WHERE (
      s_chk.SoID = i.ConvertedSOID
      OR EXISTS (
        SELECT 1 FROM InquirySO iso_chk
        WHERE iso_chk.InquiryID = i.InquiryID AND iso_chk.SOID = s_chk.SoID
      )
    )
    AND (s_chk.IsAdminApproved = 1 OR LOWER(COALESCE(s_chk.Category, 'tyre')) = 'unified')
  )
`

const INQ_HAS_ANY_SO_SQL = `
  (
    i.ConvertedSOID IS NOT NULL
    OR EXISTS (SELECT 1 FROM InquirySO iso_any WHERE iso_any.InquiryID = i.InquiryID)
  )
`

function buildCategoryClause(columnExpr, category) {
  if (!category || category === "all") {
    return { clause: "", params: [] }
  }
  return {
    clause: `AND LOWER(COALESCE(${columnExpr}, 'tyre')) = ?`,
    params: [String(category).toLowerCase()],
  }
}

exports.getRepById = (repId) => {
  return db
    .prepare(`
      SELECT id, username, displayName, isActive
      FROM users
      WHERE id = ?
    `)
    .get(Number(repId))
}

/**
 * Aggregated SO revenue, units, discount, category split, and collection figures
 * for a sales rep over [fromDate, toDate].
 */
exports.getRepSalesMetrics = ({ repId, fromDate, toDate, category = "all" }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("s.Category", category)
  const params = [id, id, id, fromDate, toDate, ...cat.params]

  const row = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN 1 ELSE 0 END), 0) AS approvedOrders,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} AND s.IsCompleted = 1 THEN 1 ELSE 0 END), 0) AS completedOrders,
        COALESCE(SUM(CASE WHEN NOT ${SO_IS_APPROVED_SQL} THEN 1 ELSE 0 END), 0) AS draftOrders,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_NET_REVENUE_SQL}) ELSE 0 END), 0) AS approvedRevenue,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_GROSS_REVENUE_SQL}) ELSE 0 END), 0) AS grossRevenue,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_DISCOUNT_SQL}) ELSE 0 END), 0) AS totalDiscount,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_UNITS_SQL}) ELSE 0 END), 0) AS unitsSold,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} AND LOWER(COALESCE(s.Category, 'tyre')) != 'battery' THEN (${SO_NET_REVENUE_SQL}) ELSE 0 END), 0) AS tyreRevenue,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} AND LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN (${SO_NET_REVENUE_SQL}) ELSE 0 END), 0) AS batteryRevenue,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} AND LOWER(COALESCE(s.Category, 'tyre')) != 'battery' THEN (${SO_UNITS_SQL}) ELSE 0 END), 0) AS tyreUnits,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} AND LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN (${SO_UNITS_SQL}) ELSE 0 END), 0) AS batteryUnits,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_SETTLED_SQL}) ELSE 0 END), 0) AS settledCollections,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_CASH_SQL}) ELSE 0 END), 0) AS cashCollected,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_BANK_SQL}) ELSE 0 END), 0) AS bankCollected,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_CHEQUE_COLLECTED_SQL}) ELSE 0 END), 0) AS chequeCollected,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN (${SO_CHEQUE_PENDING_SQL}) ELSE 0 END), 0) AS pendingChequeAmount,
        COALESCE(SUM(CASE WHEN ${SO_IS_APPROVED_SQL} THEN MAX(0, (${SO_NET_REVENUE_SQL}) - (${SO_SETTLED_SQL})) ELSE 0 END), 0) AS outstandingReceivables
      FROM SO s
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_DATE_EXPR} BETWEEN ? AND ?
        ${cat.clause}
    `)
    .get(...params)

  return {
    approvedOrders: Number(row?.approvedOrders) || 0,
    completedOrders: Number(row?.completedOrders) || 0,
    draftOrders: Number(row?.draftOrders) || 0,
    approvedRevenue: Number(row?.approvedRevenue) || 0,
    grossRevenue: Number(row?.grossRevenue) || 0,
    totalDiscount: Number(row?.totalDiscount) || 0,
    unitsSold: Number(row?.unitsSold) || 0,
    tyreRevenue: Number(row?.tyreRevenue) || 0,
    batteryRevenue: Number(row?.batteryRevenue) || 0,
    tyreUnits: Number(row?.tyreUnits) || 0,
    batteryUnits: Number(row?.batteryUnits) || 0,
    settledCollections: Number(row?.settledCollections) || 0,
    cashCollected: Number(row?.cashCollected) || 0,
    bankCollected: Number(row?.bankCollected) || 0,
    chequeCollected: Number(row?.chequeCollected) || 0,
    pendingChequeAmount: Number(row?.pendingChequeAmount) || 0,
    outstandingReceivables: Number(row?.outstandingReceivables) || 0,
  }
}

/**
 * Aggregated inquiry funnel and non-double-counted pending pipeline figures
 * for a sales rep over [fromDate, toDate].
 */
exports.getRepInquiryMetrics = ({ repId, fromDate, toDate, category = "all" }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("i.Category", category)
  const params = [id, fromDate, toDate, ...cat.params]

  const row = db
    .prepare(`
      SELECT
        COUNT(DISTINCT i.InquiryID) AS totalInquiries,
        COALESCE(SUM(CASE WHEN ${INQ_HAS_ANY_SO_SQL} THEN 1 ELSE 0 END), 0) AS convertedInquiries,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 1 THEN 1 ELSE 0 END), 0) AS completedInquiries,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 0 AND NOT ${INQ_HAS_APPROVED_SO_SQL} THEN 1 ELSE 0 END), 0) AS pendingInquiryCount,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 0 AND NOT ${INQ_HAS_APPROVED_SO_SQL} THEN (${INQ_NET_REVENUE_SQL}) ELSE 0 END), 0) AS pendingInquiryAmount,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 0 AND NOT ${INQ_HAS_APPROVED_SO_SQL} THEN (${INQ_UNITS_SQL}) ELSE 0 END), 0) AS pendingInquiryQty
      FROM Inquiry i
      WHERE i.SalesRepID = ?
        AND ${INQ_DATE_EXPR} BETWEEN ? AND ?
        ${cat.clause}
    `)
    .get(...params)

  return {
    totalInquiries: Number(row?.totalInquiries) || 0,
    convertedInquiries: Number(row?.convertedInquiries) || 0,
    completedInquiries: Number(row?.completedInquiries) || 0,
    pendingInquiryCount: Number(row?.pendingInquiryCount) || 0,
    pendingInquiryAmount: Number(row?.pendingInquiryAmount) || 0,
    pendingInquiryQty: Number(row?.pendingInquiryQty) || 0,
  }
}

/**
 * Delivery execution metrics for orders attributed to a sales rep over [fromDate, toDate].
 */
exports.getRepDeliveryMetrics = ({ repId, fromDate, toDate, category = "all" }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("s.Category", category)
  const params = [id, id, id, fromDate, toDate, ...cat.params]

  const row = db
    .prepare(`
      SELECT
        COUNT(DISTINCT d.ID) AS totalDeliveries,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN 1 ELSE 0 END), 0) AS completedDeliveries,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN 1 ELSE 0 END), 0) AS pendingDeliveries,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN COALESCE((SELECT SUM(dl.Qty) FROM SODeliveryLine dl WHERE dl.SODeliveryID = d.ID), 0) ELSE 0 END), 0) AS deliveredUnits
      FROM SODelivery d
      INNER JOIN SO s ON s.SoID = d.SoID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND substr(COALESCE(d.DeliveryDate, s.Date, s.CreatedDateTime), 1, 10) BETWEEN ? AND ?
        ${cat.clause}
    `)
    .get(...params)

  return {
    totalDeliveries: Number(row?.totalDeliveries) || 0,
    completedDeliveries: Number(row?.completedDeliveries) || 0,
    pendingDeliveries: Number(row?.pendingDeliveries) || 0,
    deliveredUnits: Number(row?.deliveredUnits) || 0,
  }
}

/**
 * Policy deviation metrics (over-max discount & other violations) linked to
 * a sales rep's SOs or inquiries within [fromDate, toDate].
 */
exports.getRepViolationMetrics = ({ repId, fromDate, toDate }) => {
  const id = Number(repId)
  const row = db
    .prepare(`
      SELECT
        COUNT(DISTINCT v.Id) AS totalViolations,
        COALESCE(SUM(CASE WHEN LOWER(COALESCE(v.ViolationTypeCode, '')) = 'ovmx' THEN 1 ELSE 0 END), 0) AS discountViolations,
        COALESCE(SUM(CASE WHEN COALESCE(v.IsApproved, 0) = 1 THEN 1 ELSE 0 END), 0) AS approvedViolations,
        COALESCE(SUM(CASE WHEN COALESCE(v.IsApproved, 0) = 0 THEN 1 ELSE 0 END), 0) AS pendingViolations,
        COALESCE(AVG(CASE WHEN LOWER(COALESCE(v.ViolationTypeCode, '')) = 'ovmx' AND v.DiscountExcess IS NOT NULL THEN v.DiscountExcess END), 0) AS avgDiscountExcess
      FROM SOPolicyViolation v
      LEFT JOIN SO s ON s.SoID = v.SoID
      LEFT JOIN Inquiry i ON i.InquiryID = v.InquiryID
      WHERE (
        i.SalesRepID = ?
        OR (s.SoID IS NOT NULL AND ${SO_REP_ATTRIBUTION_SQL})
      )
      AND substr(COALESCE(v.CreatedDateTime, s.Date, i.Date), 1, 10) BETWEEN ? AND ?
    `)
    .get(id, id, id, id, fromDate, toDate)

  return {
    totalViolations: Number(row?.totalViolations) || 0,
    discountViolations: Number(row?.discountViolations) || 0,
    approvedViolations: Number(row?.approvedViolations) || 0,
    pendingViolations: Number(row?.pendingViolations) || 0,
    avgDiscountExcess: Number(row?.avgDiscountExcess) || 0,
  }
}

/**
 * Time-series buckets (day, week, or month) combining approved revenue (tyres + batteries)
 * and pending inquiry pipeline for trend charts.
 */
exports.getRepTimeSeries = ({ repId, fromDate, toDate, interval = "day", category = "all" }) => {
  const id = Number(repId)
  const soCat = buildCategoryClause("s.Category", category)
  const inqCat = buildCategoryClause("i.Category", category)

  const soBucketExpr =
    interval === "month"
      ? `substr(${SO_DATE_EXPR}, 1, 7)`
      : interval === "week"
        ? `date(${SO_DATE_EXPR}, 'weekday 0', '-6 days')`
        : SO_DATE_EXPR

  const inqBucketExpr =
    interval === "month"
      ? `substr(${INQ_DATE_EXPR}, 1, 7)`
      : interval === "week"
        ? `date(${INQ_DATE_EXPR}, 'weekday 0', '-6 days')`
        : INQ_DATE_EXPR

  const salesRows = db
    .prepare(`
      SELECT
        ${soBucketExpr} AS periodKey,
        COUNT(DISTINCT s.SoID) AS orderCount,
        COALESCE(SUM(${SO_NET_REVENUE_SQL}), 0) AS actualRevenue,
        COALESCE(SUM(CASE WHEN LOWER(COALESCE(s.Category, 'tyre')) != 'battery' THEN (${SO_NET_REVENUE_SQL}) ELSE 0 END), 0) AS tyreRevenue,
        COALESCE(SUM(CASE WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery' THEN (${SO_NET_REVENUE_SQL}) ELSE 0 END), 0) AS batteryRevenue,
        COALESCE(SUM(${SO_UNITS_SQL}), 0) AS unitsSold
      FROM SO s
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_IS_APPROVED_SQL}
        AND ${SO_DATE_EXPR} BETWEEN ? AND ?
        ${soCat.clause}
      GROUP BY periodKey
      ORDER BY periodKey ASC
    `)
    .all(id, id, id, fromDate, toDate, ...soCat.params)

  const inquiryRows = db
    .prepare(`
      SELECT
        ${inqBucketExpr} AS periodKey,
        COUNT(DISTINCT i.InquiryID) AS inquiryCount,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 0 AND NOT ${INQ_HAS_APPROVED_SO_SQL} THEN (${INQ_NET_REVENUE_SQL}) ELSE 0 END), 0) AS pendingInquiryAmount
      FROM Inquiry i
      WHERE i.SalesRepID = ?
        AND ${INQ_DATE_EXPR} BETWEEN ? AND ?
        ${inqCat.clause}
      GROUP BY periodKey
      ORDER BY periodKey ASC
    `)
    .all(id, fromDate, toDate, ...inqCat.params)

  const byKey = new Map()
  for (const row of salesRows) {
    if (!row.periodKey) continue
    byKey.set(row.periodKey, {
      periodKey: row.periodKey,
      orderCount: Number(row.orderCount) || 0,
      actualRevenue: Number(row.actualRevenue) || 0,
      tyreRevenue: Number(row.tyreRevenue) || 0,
      batteryRevenue: Number(row.batteryRevenue) || 0,
      unitsSold: Number(row.unitsSold) || 0,
      inquiryCount: 0,
      pendingInquiryAmount: 0,
    })
  }

  for (const row of inquiryRows) {
    if (!row.periodKey) continue
    const existing = byKey.get(row.periodKey) || {
      periodKey: row.periodKey,
      orderCount: 0,
      actualRevenue: 0,
      tyreRevenue: 0,
      batteryRevenue: 0,
      unitsSold: 0,
      inquiryCount: 0,
      pendingInquiryAmount: 0,
    }
    existing.inquiryCount = Number(row.inquiryCount) || 0
    existing.pendingInquiryAmount = Number(row.pendingInquiryAmount) || 0
    byKey.set(row.periodKey, existing)
  }

  return Array.from(byKey.values()).sort((a, b) => a.periodKey.localeCompare(b.periodKey))
}

/**
 * Daily buckets across [fromDate, toDate] for the interactive performance calendar heatmap.
 */
exports.getRepCalendarDays = ({ repId, fromDate, toDate, category = "all" }) => {
  const id = Number(repId)
  const soCat = buildCategoryClause("s.Category", category)
  const inqCat = buildCategoryClause("i.Category", category)

  const salesDays = db
    .prepare(`
      SELECT
        ${SO_DATE_EXPR} AS date,
        COUNT(DISTINCT s.SoID) AS orderCount,
        COALESCE(SUM(${SO_NET_REVENUE_SQL}), 0) AS approvedRevenue,
        COALESCE(SUM(${SO_UNITS_SQL}), 0) AS unitsSold
      FROM SO s
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_IS_APPROVED_SQL}
        AND ${SO_DATE_EXPR} BETWEEN ? AND ?
        ${soCat.clause}
      GROUP BY date
    `)
    .all(id, id, id, fromDate, toDate, ...soCat.params)

  const inquiryDays = db
    .prepare(`
      SELECT
        ${INQ_DATE_EXPR} AS date,
        COUNT(DISTINCT i.InquiryID) AS inquiryCount,
        COALESCE(SUM(CASE WHEN COALESCE(i.IsCompleted, 0) = 0 AND NOT ${INQ_HAS_APPROVED_SO_SQL} THEN (${INQ_NET_REVENUE_SQL}) ELSE 0 END), 0) AS pendingInquiryAmount
      FROM Inquiry i
      WHERE i.SalesRepID = ?
        AND ${INQ_DATE_EXPR} BETWEEN ? AND ?
        ${inqCat.clause}
      GROUP BY date
    `)
    .all(id, fromDate, toDate, ...inqCat.params)

  const deliveryDays = db
    .prepare(`
      SELECT
        substr(COALESCE(d.CompletedAt, d.DeliveryDate), 1, 10) AS date,
        COUNT(DISTINCT d.ID) AS completedDeliveries
      FROM SODelivery d
      INNER JOIN SO s ON s.SoID = d.SoID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND COALESCE(d.IsCompleted, 1) = 1
        AND substr(COALESCE(d.CompletedAt, d.DeliveryDate), 1, 10) BETWEEN ? AND ?
        ${soCat.clause}
      GROUP BY date
    `)
    .all(id, id, id, fromDate, toDate, ...soCat.params)

  const byDate = new Map()
  const ensure = (date) => {
    if (!byDate.has(date)) {
      byDate.set(date, {
        date,
        orderCount: 0,
        approvedRevenue: 0,
        unitsSold: 0,
        inquiryCount: 0,
        pendingInquiryAmount: 0,
        completedDeliveries: 0,
      })
    }
    return byDate.get(date)
  }

  for (const r of salesDays) {
    if (!r.date) continue
    const d = ensure(r.date)
    d.orderCount = Number(r.orderCount) || 0
    d.approvedRevenue = Number(r.approvedRevenue) || 0
    d.unitsSold = Number(r.unitsSold) || 0
  }

  for (const r of inquiryDays) {
    if (!r.date) continue
    const d = ensure(r.date)
    d.inquiryCount = Number(r.inquiryCount) || 0
    d.pendingInquiryAmount = Number(r.pendingInquiryAmount) || 0
  }

  for (const r of deliveryDays) {
    if (!r.date) continue
    const d = ensure(r.date)
    d.completedDeliveries = Number(r.completedDeliveries) || 0
  }

  return byDate
}

/**
 * Detailed orders, inquiries, and completed deliveries for a single calendar date.
 */
exports.getRepDayActivity = ({ repId, date, category = "all" }) => {
  const id = Number(repId)
  const soCat = buildCategoryClause("s.Category", category)
  const inqCat = buildCategoryClause("i.Category", category)

  const orders = db
    .prepare(`
      SELECT
        s.SoID,
        ${SO_DATE_EXPR} AS Date,
        LOWER(COALESCE(s.Category, 'tyre')) AS Category,
        s.IsAdminApproved,
        s.IsCompleted,
        s.IsPaymentCompleted,
        COALESCE(c.Name, wc.CustomerName, 'Walk-in Customer') AS CustomerName,
        (${SO_NET_REVENUE_SQL}) AS NetTotal,
        (${SO_SETTLED_SQL}) AS SettledAmount,
        (${SO_UNITS_SQL}) AS Units
      FROM SO s
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer wc ON wc.ID = swl.WalkinCustomerID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_DATE_EXPR} = ?
        ${soCat.clause}
      GROUP BY s.SoID
      ORDER BY s.SoID DESC
    `)
    .all(id, id, id, date, ...soCat.params)

  const inquiries = db
    .prepare(`
      SELECT
        i.InquiryID,
        ${INQ_DATE_EXPR} AS Date,
        LOWER(COALESCE(i.Category, 'tyre')) AS Category,
        i.ConvertedSOID,
        COALESCE(i.IsCompleted, 0) AS IsCompleted,
        COALESCE(c.Name, wc.CustomerName, 'Walk-in Customer') AS CustomerName,
        (${INQ_NET_REVENUE_SQL}) AS EstimatedTotal,
        (${INQ_UNITS_SQL}) AS Units,
        i.Notes
      FROM Inquiry i
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      LEFT JOIN InquiryWalkinLink iwl ON iwl.InquiryID = i.InquiryID
      LEFT JOIN WalkinCustomer wc ON wc.ID = iwl.WalkinCustomerID
      WHERE i.SalesRepID = ?
        AND ${INQ_DATE_EXPR} = ?
        ${inqCat.clause}
      GROUP BY i.InquiryID
      ORDER BY i.InquiryID DESC
    `)
    .all(id, date, ...inqCat.params)

  const deliveries = db
    .prepare(`
      SELECT
        d.ID AS DeliveryID,
        d.SoID,
        d.DeliveryDate,
        d.CompletedAt,
        d.GatePassNo,
        COALESCE(d.IsCompleted, 1) AS IsCompleted,
        COALESCE(c.Name, wc.CustomerName, 'Walk-in Customer') AS CustomerName,
        COALESCE((SELECT SUM(dl.Qty) FROM SODeliveryLine dl WHERE dl.SODeliveryID = d.ID), 0) AS Units,
        COALESCE((SELECT SUM(dl.Amount) FROM SODeliveryLine dl WHERE dl.SODeliveryID = d.ID), 0) AS Amount
      FROM SODelivery d
      INNER JOIN SO s ON s.SoID = d.SoID
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer wc ON wc.ID = swl.WalkinCustomerID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND substr(COALESCE(d.CompletedAt, d.DeliveryDate), 1, 10) = ?
        ${soCat.clause}
      GROUP BY d.ID
      ORDER BY d.ID DESC
    `)
    .all(id, id, id, date, ...soCat.params)

  return { orders, inquiries, deliveries }
}

/**
 * Top customers served by a sales rep over [fromDate, toDate].
 */
exports.getRepTopCustomers = ({ repId, fromDate, toDate, category = "all", limit = 10 }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("s.Category", category)
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10))

  return db
    .prepare(`
      SELECT
        CASE WHEN sc.CustomerID IS NOT NULL THEN sc.CustomerID ELSE NULL END AS CustomerID,
        CASE WHEN sc.CustomerID IS NOT NULL THEN COALESCE(c.Name, 'Customer #' || sc.CustomerID)
             ELSE COALESCE(wc.CustomerName, 'Walk-in Customer') END AS CustomerName,
        c.CustomerCode,
        CASE WHEN sc.CustomerID IS NULL THEN 1 ELSE 0 END AS IsWalkin,
        COUNT(DISTINCT s.SoID) AS orderCount,
        COALESCE(SUM(${SO_UNITS_SQL}), 0) AS unitsSold,
        COALESCE(SUM(${SO_NET_REVENUE_SQL}), 0) AS revenue,
        COALESCE(SUM(${SO_SETTLED_SQL}), 0) AS settledAmount,
        COALESCE(SUM(MAX(0, (${SO_NET_REVENUE_SQL}) - (${SO_SETTLED_SQL}))), 0) AS outstandingAmount
      FROM SO s
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer wc ON wc.ID = swl.WalkinCustomerID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_IS_APPROVED_SQL}
        AND ${SO_DATE_EXPR} BETWEEN ? AND ?
        ${cat.clause}
      GROUP BY
        CASE WHEN sc.CustomerID IS NOT NULL THEN 'C:' || sc.CustomerID ELSE 'W:' || COALESCE(wc.CustomerName, 'Walk-in') END
      ORDER BY revenue DESC
      LIMIT ?
    `)
    .all(id, id, id, fromDate, toDate, ...cat.params, safeLimit)
}

/**
 * Recent sales orders attributed to a sales rep over [fromDate, toDate].
 */
exports.getRepRecentOrders = ({ repId, fromDate, toDate, category = "all", limit = 25 }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("s.Category", category)
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25))

  return db
    .prepare(`
      SELECT
        s.SoID,
        ${SO_DATE_EXPR} AS Date,
        LOWER(COALESCE(s.Category, 'tyre')) AS Category,
        s.IsAdminApproved,
        s.IsCompleted,
        s.IsPaymentCompleted,
        COALESCE(c.Name, wc.CustomerName, 'Walk-in Customer') AS CustomerName,
        c.CustomerCode,
        (${SO_NET_REVENUE_SQL}) AS NetTotal,
        (${SO_DISCOUNT_SQL}) AS TotalDiscount,
        (${SO_SETTLED_SQL}) AS SettledAmount,
        (${SO_UNITS_SQL}) AS Units
      FROM SO s
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer wc ON wc.ID = swl.WalkinCustomerID
      WHERE ${SO_REP_ATTRIBUTION_SQL}
        AND ${SO_DATE_EXPR} BETWEEN ? AND ?
        ${cat.clause}
      GROUP BY s.SoID
      ORDER BY ${SO_DATE_EXPR} DESC, s.SoID DESC
      LIMIT ?
    `)
    .all(id, id, id, fromDate, toDate, ...cat.params, safeLimit)
}

/**
 * Recent inquiries logged by a sales rep over [fromDate, toDate].
 */
exports.getRepRecentInquiries = ({ repId, fromDate, toDate, category = "all", limit = 25 }) => {
  const id = Number(repId)
  const cat = buildCategoryClause("i.Category", category)
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25))

  return db
    .prepare(`
      SELECT
        i.InquiryID,
        ${INQ_DATE_EXPR} AS Date,
        LOWER(COALESCE(i.Category, 'tyre')) AS Category,
        i.ConvertedSOID,
        COALESCE(i.IsCompleted, 0) AS IsCompleted,
        COALESCE(c.Name, wc.CustomerName, 'Walk-in Customer') AS CustomerName,
        (${INQ_NET_REVENUE_SQL}) AS EstimatedTotal,
        (${INQ_UNITS_SQL}) AS Units,
        i.Notes
      FROM Inquiry i
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      LEFT JOIN InquiryWalkinLink iwl ON iwl.InquiryID = i.InquiryID
      LEFT JOIN WalkinCustomer wc ON wc.ID = iwl.WalkinCustomerID
      WHERE i.SalesRepID = ?
        AND ${INQ_DATE_EXPR} BETWEEN ? AND ?
        ${cat.clause}
      GROUP BY i.InquiryID
      ORDER BY ${INQ_DATE_EXPR} DESC, i.InquiryID DESC
      LIMIT ?
    `)
    .all(id, fromDate, toDate, ...cat.params, safeLimit)
}

/**
 * Policy deviations associated with a sales rep's SOs or inquiries over [fromDate, toDate].
 */
exports.getRepPolicyDeviations = ({ repId, fromDate, toDate, limit = 25 }) => {
  const id = Number(repId)
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 25))

  return db
    .prepare(`
      SELECT
        v.Id,
        v.SoID,
        v.InquiryID,
        v.ViolationTypeCode,
        v.Qty,
        v.Price,
        v.MaxDiscountAllowed,
        v.AppliedDiscount,
        v.DiscountExcess,
        COALESCE(v.IsApproved, 0) AS IsApproved,
        v.ApproveNote,
        v.ApprovedBy,
        v.CreatedDateTime
      FROM SOPolicyViolation v
      LEFT JOIN SO s ON s.SoID = v.SoID
      LEFT JOIN Inquiry i ON i.InquiryID = v.InquiryID
      WHERE (
        i.SalesRepID = ?
        OR (s.SoID IS NOT NULL AND ${SO_REP_ATTRIBUTION_SQL})
      )
      AND substr(COALESCE(v.CreatedDateTime, s.Date, i.Date), 1, 10) BETWEEN ? AND ?
      ORDER BY v.Id DESC
      LIMIT ?
    `)
    .all(id, id, id, id, fromDate, toDate, safeLimit)
}
