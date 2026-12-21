const db = require("../database/connection")
const { DEFAULT_SUPPLIER_CREDIT_TERM_DAYS } = require("../constants/supplierPayablesConstants")

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100

const localToday = () => {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

const BILL_SELECT = `
  SELECT
    sb.ID,
    sb.BillNo,
    sb.SupplierID,
    s.SupplierCode,
    s.Name AS SupplierName,
    sb.POID,
    sb.GoodsReceiptID,
    gr.GRNNumber,
    sb.Category,
    sb.SupplierInvoiceNo,
    sb.BillDate,
    sb.DueDate,
    sb.Subtotal,
    sb.TaxAmount,
    sb.DiscountAmount,
    sb.OtherCharges,
    sb.TotalAmount,
    sb.Status,
    sb.Notes,
    sb.CreatedBy,
    sb.CreatedAt,
    sb.CancelledBy,
    sb.CancelledAt,
    sb.CancelReason,
    COALESCE((
      SELECT SUM(spa.AllocatedAmount)
      FROM SupplierPaymentAllocation spa
      INNER JOIN SupplierPayment sp ON sp.ID = spa.PaymentID
      WHERE spa.BillID = sb.ID AND sp.Status = 'CLEARED'
    ), 0) AS ClearedPaidAmount,
    COALESCE((
      SELECT SUM(spa.AllocatedAmount)
      FROM SupplierPaymentAllocation spa
      INNER JOIN SupplierPayment sp ON sp.ID = spa.PaymentID
      WHERE spa.BillID = sb.ID AND sp.Status = 'PENDING'
    ), 0) AS PendingChequeAmount,
    COALESCE((
      SELECT SUM(sdn.Amount)
      FROM SupplierDebitNote sdn
      WHERE sdn.BillID = sb.ID AND sdn.Status = 'APPLIED'
    ), 0) AS DebitNoteAmount,
    (SELECT COUNT(*) FROM SupplierBillLine sbl WHERE sbl.BillID = sb.ID) AS LineCount
  FROM SupplierBill sb
  INNER JOIN SupplierM s ON s.SupplierID = sb.SupplierID
  LEFT JOIN POGoodsReceipts gr ON gr.ID = sb.GoodsReceiptID
`

const decorateBill = (row) => {
  if (!row) return null
  const totalAmount = round2(row.TotalAmount)
  const clearedPaid = round2(row.ClearedPaidAmount)
  const pendingCheque = round2(row.PendingChequeAmount)
  const debitNotes = round2(row.DebitNoteAmount)
  const balanceDue =
    row.Status === "CANCELLED" ? 0 : Math.max(0, round2(totalAmount - clearedPaid - debitNotes))
  const unallocatedBalance =
    row.Status === "CANCELLED"
      ? 0
      : Math.max(0, round2(totalAmount - clearedPaid - pendingCheque - debitNotes))

  return {
    ...row,
    Subtotal: round2(row.Subtotal),
    TaxAmount: round2(row.TaxAmount),
    DiscountAmount: round2(row.DiscountAmount),
    OtherCharges: round2(row.OtherCharges),
    TotalAmount: totalAmount,
    ClearedPaidAmount: clearedPaid,
    PendingChequeAmount: pendingCheque,
    DebitNoteAmount: debitNotes,
    BalanceDue: balanceDue,
    UnallocatedBalance: unallocatedBalance,
    LineCount: Number(row.LineCount ?? 0),
  }
}

// ============================================================================
// 1. Supplier Credit Profile
// ============================================================================

exports.getSupplierCreditProfile = (supplierId) => {
  const row = db
    .prepare(
      `SELECT SupplierID, CreditTermDays, CreditLimit, OpeningBalance, OpeningBalanceDate, Notes, UpdatedAt
       FROM SupplierCreditProfile
       WHERE SupplierID = ?`,
    )
    .get(supplierId)

  if (!row) {
    return {
      SupplierID: Number(supplierId),
      CreditTermDays: DEFAULT_SUPPLIER_CREDIT_TERM_DAYS,
      CreditLimit: null,
      OpeningBalance: 0,
      OpeningBalanceDate: null,
      Notes: null,
      UpdatedAt: null,
    }
  }

  return {
    ...row,
    CreditTermDays: Number(row.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS),
    CreditLimit: row.CreditLimit === null || row.CreditLimit === undefined ? null : round2(row.CreditLimit),
    OpeningBalance: round2(row.OpeningBalance),
  }
}

exports.upsertSupplierCreditProfile = (supplierId, profile = {}) => {
  const existing = db
    .prepare("SELECT SupplierID FROM SupplierCreditProfile WHERE SupplierID = ?")
    .get(supplierId)

  const creditTermDays =
    profile.CreditTermDays === undefined || profile.CreditTermDays === null
      ? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS
      : Number(profile.CreditTermDays)
  const creditLimit =
    profile.CreditLimit === undefined || profile.CreditLimit === null || profile.CreditLimit === ""
      ? null
      : round2(profile.CreditLimit)
  const openingBalance = round2(profile.OpeningBalance ?? 0)
  const openingBalanceDate = profile.OpeningBalanceDate ?? null
  const notes = profile.Notes ?? null

  if (existing) {
    db.prepare(
      `UPDATE SupplierCreditProfile
       SET CreditTermDays = ?,
           CreditLimit = ?,
           OpeningBalance = ?,
           OpeningBalanceDate = ?,
           Notes = ?,
           UpdatedAt = datetime('now', 'localtime')
       WHERE SupplierID = ?`,
    ).run(creditTermDays, creditLimit, openingBalance, openingBalanceDate, notes, supplierId)
  } else {
    db.prepare(
      `INSERT INTO SupplierCreditProfile (
         SupplierID, CreditTermDays, CreditLimit, OpeningBalance, OpeningBalanceDate, Notes
       ) VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(supplierId, creditTermDays, creditLimit, openingBalance, openingBalanceDate, notes)
  }

  return exports.getSupplierCreditProfile(supplierId)
}

// ============================================================================
// 2. Supplier Bills & Lines
// ============================================================================

exports.createBill = (bill) => {
  const res = db
    .prepare(
      `INSERT INTO SupplierBill (
         BillNo, SupplierID, POID, GoodsReceiptID, Category, SupplierInvoiceNo,
         BillDate, DueDate, Subtotal, TaxAmount, DiscountAmount, OtherCharges,
         TotalAmount, Status, Notes, CreatedBy
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      bill.BillNo,
      bill.SupplierID,
      bill.POID ?? null,
      bill.GoodsReceiptID ?? null,
      bill.Category ?? "tyre",
      bill.SupplierInvoiceNo ?? null,
      bill.BillDate,
      bill.DueDate,
      round2(bill.Subtotal),
      round2(bill.TaxAmount),
      round2(bill.DiscountAmount),
      round2(bill.OtherCharges),
      round2(bill.TotalAmount),
      bill.Status ?? "UNPAID",
      bill.Notes ?? null,
      bill.CreatedBy ?? null,
    )
  return Number(res.lastInsertRowid)
}

exports.createBillLine = (line) => {
  const res = db
    .prepare(
      `INSERT INTO SupplierBillLine (
         BillID, GoodsReceiptLineID, TyreID, BatteryID, Description,
         Qty, UnitPrice, DiscountPct, LineTotal
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      line.BillID,
      line.GoodsReceiptLineID ?? null,
      line.TyreID ?? null,
      line.BatteryID ?? null,
      line.Description,
      line.Qty,
      round2(line.UnitPrice),
      round2(line.DiscountPct ?? 0),
      round2(line.LineTotal),
    )
  return Number(res.lastInsertRowid)
}

exports.getBillLinesByBillId = (billId) => {
  return db
    .prepare(
      `SELECT
         sbl.ID,
         sbl.BillID,
         sbl.GoodsReceiptLineID,
         sbl.TyreID,
         sbl.BatteryID,
         sbl.Description,
         sbl.Qty,
         sbl.UnitPrice,
         sbl.DiscountPct,
         sbl.LineTotal,
         sbl.CreatedAt,
         t.Brand AS TyreBrand,
         t.Size AS TyreSize,
         t.Pattern AS TyrePattern,
         b.Brand AS BatteryBrand,
         b.Model AS BatteryModel,
         b.Capacity AS BatteryCapacity,
         b.Voltage AS BatteryVoltage
       FROM SupplierBillLine sbl
       LEFT JOIN TyreM t ON t.Id = sbl.TyreID
       LEFT JOIN BatteryM b ON b.Id = sbl.BatteryID
       WHERE sbl.BillID = ?
       ORDER BY sbl.ID ASC`,
    )
    .all(billId)
}

exports.getPaymentAllocationsByBillId = (billId) => {
  return db
    .prepare(
      `SELECT
         spa.ID,
         spa.PaymentID,
         spa.BillID,
         spa.AllocatedAmount,
         spa.CreatedAt,
         sp.PaymentNo,
         sp.PaymentDate,
         sp.PaymentMethod,
         sp.Status AS PaymentStatus,
         sp.ReferenceNo,
         sp.ChequeNumber,
         sp.ChequeDate,
         sp.BankName
       FROM SupplierPaymentAllocation spa
       INNER JOIN SupplierPayment sp ON sp.ID = spa.PaymentID
       WHERE spa.BillID = ?
       ORDER BY sp.PaymentDate DESC, sp.ID DESC`,
    )
    .all(billId)
}

exports.getDebitNotesByBillId = (billId) => {
  return db
    .prepare(
      `SELECT
         sdn.ID,
         sdn.DebitNoteNo,
         sdn.SupplierID,
         sdn.BillID,
         sdn.DebitNoteDate,
         sdn.Amount,
         sdn.Reason,
         sdn.Status,
         sdn.CreatedBy,
         sdn.CreatedAt,
         sdn.CancelledBy,
         sdn.CancelledAt,
         sdn.CancelReason
       FROM SupplierDebitNote sdn
       WHERE sdn.BillID = ?
       ORDER BY sdn.DebitNoteDate DESC, sdn.ID DESC`,
    )
    .all(billId)
}

exports.getBillById = (billId) => {
  const row = db.prepare(`${BILL_SELECT} WHERE sb.ID = ?`).get(billId)
  if (!row) return null
  return {
    ...decorateBill(row),
    Lines: exports.getBillLinesByBillId(row.ID),
    Allocations: exports.getPaymentAllocationsByBillId(row.ID),
    DebitNotes: exports.getDebitNotesByBillId(row.ID),
  }
}

exports.getActiveBillByGrnId = (goodsReceiptId) => {
  const row = db
    .prepare(`${BILL_SELECT} WHERE sb.GoodsReceiptID = ? AND sb.Status <> 'CANCELLED'`)
    .get(goodsReceiptId)
  return decorateBill(row)
}

exports.getBills = (filters = {}) => {
  const conditions = []
  const params = []
  const asOfDate = filters.asOfDate || localToday()

  if (filters.supplierId) {
    conditions.push("sb.SupplierID = ?")
    params.push(Number(filters.supplierId))
  }
  if (filters.poId) {
    conditions.push("sb.POID = ?")
    params.push(Number(filters.poId))
  }
  if (filters.category && filters.category !== "all") {
    conditions.push("sb.Category = ?")
    params.push(filters.category)
  }
  if (filters.status && filters.status !== "all") {
    if (filters.status === "OVERDUE") {
      conditions.push("sb.Status IN ('UNPAID', 'PARTIALLY_PAID') AND sb.DueDate < ?")
      params.push(asOfDate)
    } else if (filters.status === "OPEN") {
      conditions.push("sb.Status IN ('UNPAID', 'PARTIALLY_PAID')")
    } else {
      conditions.push("sb.Status = ?")
      params.push(filters.status)
    }
  }
  if (filters.overdueOnly) {
    conditions.push("sb.Status IN ('UNPAID', 'PARTIALLY_PAID') AND sb.DueDate < ?")
    params.push(asOfDate)
  }
  if (filters.fromDate) {
    conditions.push("sb.BillDate >= ?")
    params.push(filters.fromDate)
  }
  if (filters.toDate) {
    conditions.push("sb.BillDate <= ?")
    params.push(filters.toDate)
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`
    conditions.push(`(
      LOWER(sb.BillNo) LIKE ?
      OR LOWER(COALESCE(sb.SupplierInvoiceNo, '')) LIKE ?
      OR LOWER(COALESCE(gr.GRNNumber, '')) LIKE ?
      OR LOWER(s.Name) LIKE ?
      OR LOWER(s.SupplierCode) LIKE ?
    )`)
    params.push(q, q, q, q, q)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  const rows = db
    .prepare(`${BILL_SELECT} ${whereClause} ORDER BY sb.BillDate DESC, sb.ID DESC`)
    .all(...params)

  return rows.map(decorateBill)
}

exports.updateBillStatus = (billId, status) => {
  db.prepare("UPDATE SupplierBill SET Status = ? WHERE ID = ?").run(status, billId)
}

exports.markBillCancelled = (billId, { cancelledBy, cancelledAt, cancelReason }) => {
  db.prepare(
    `UPDATE SupplierBill
     SET Status = 'CANCELLED',
         CancelledBy = ?,
         CancelledAt = ?,
         CancelReason = ?
     WHERE ID = ?`,
  ).run(cancelledBy ?? null, cancelledAt, cancelReason ?? null, billId)
}

exports.getBillSummary = (filters = {}) => {
  const bills = exports.getBills({
    supplierId: filters.supplierId,
    category: filters.category,
    asOfDate: filters.asOfDate,
  })
  const asOfDate = filters.asOfDate || localToday()

  let totalCount = 0
  let unpaidCount = 0
  let partiallyPaidCount = 0
  let paidCount = 0
  let cancelledCount = 0
  let overdueCount = 0
  let totalOpenPayable = 0
  let totalOverduePayable = 0
  let totalPendingCheques = 0

  for (const b of bills) {
    totalCount += 1
    if (b.Status === "UNPAID") unpaidCount += 1
    if (b.Status === "PARTIALLY_PAID") partiallyPaidCount += 1
    if (b.Status === "PAID") paidCount += 1
    if (b.Status === "CANCELLED") cancelledCount += 1

    if (b.Status === "UNPAID" || b.Status === "PARTIALLY_PAID") {
      totalOpenPayable += b.BalanceDue
      totalPendingCheques += b.PendingChequeAmount
      if (b.DueDate < asOfDate && b.BalanceDue > 0) {
        overdueCount += 1
        totalOverduePayable += b.BalanceDue
      }
    }
  }

  const unbilledCount = exports.getUnbilledGoodsReceipts({
    supplierId: filters.supplierId,
  }).length

  return {
    totalCount,
    unpaidCount,
    partiallyPaidCount,
    paidCount,
    cancelledCount,
    overdueCount,
    unbilledGrnCount: unbilledCount,
    totalOpenPayable: round2(totalOpenPayable),
    totalOverduePayable: round2(totalOverduePayable),
    totalPendingCheques: round2(totalPendingCheques),
  }
}

// ============================================================================
// 3. Unbilled Posted Goods Receipts (GRNs -> Supplier Bills)
// ============================================================================

exports.getUnbilledGoodsReceipts = (filters = {}) => {
  const conditions = [
    "gr.Status = 'Posted'",
    "NOT EXISTS (SELECT 1 FROM SupplierBill sb WHERE sb.GoodsReceiptID = gr.ID AND sb.Status <> 'CANCELLED')",
  ]
  const params = []

  if (filters.supplierId) {
    conditions.push("gr.SupplierID = ?")
    params.push(Number(filters.supplierId))
  }
  if (filters.poId) {
    conditions.push("gr.POID = ?")
    params.push(Number(filters.poId))
  }

  const rows = db
    .prepare(
      `SELECT
         gr.ID AS GoodsReceiptID,
         gr.GRNNumber,
         gr.POID,
         po.Category,
         gr.SupplierID,
         s.SupplierCode,
         s.Name AS SupplierName,
         COALESCE(scp.CreditTermDays, ${DEFAULT_SUPPLIER_CREDIT_TERM_DAYS}) AS CreditTermDays,
         gr.ReceiptDate,
         gr.DeliveryNoteNumber,
         COUNT(grl.ID) AS LineCount,
         COALESCE(SUM(grl.AcceptedQty), 0) AS TotalAcceptedQty,
         COALESCE(SUM(
           CASE
             WHEN grl.POItemId IS NOT NULL THEN
               grl.AcceptedQty * COALESCE(pis.UnitCost, pi.UnitPrice, 0) * (1 - COALESCE(pi.DiscountPercent, 0) / 100.0)
             WHEN grl.PoBatteriesID IS NOT NULL THEN
               grl.AcceptedQty * COALESCE(pb.Price, 0) * (1 - COALESCE(pb.Discount, 0) / 100.0)
             ELSE
               grl.AcceptedQty * COALESCE(pt.Price, 0) * (1 - COALESCE(pt.Discount, 0) / 100.0)
           END
         ), 0) AS EstimatedAmount
       FROM POGoodsReceipts gr
       INNER JOIN PO po ON po.ID = gr.POID
       INNER JOIN SupplierM s ON s.SupplierID = gr.SupplierID
       LEFT JOIN SupplierCreditProfile scp ON scp.SupplierID = s.SupplierID
       INNER JOIN POGoodsReceiptLines grl ON grl.GoodsReceiptID = gr.ID
       LEFT JOIN POItems pi ON pi.Id = grl.POItemId
       LEFT JOIN POItemSuppliers pis ON pis.Id = grl.POItemSupplierId
       LEFT JOIN POTyres pt ON pt.ID = grl.PoTyresID
       LEFT JOIN POBatteries pb ON pb.ID = grl.PoBatteriesID
       WHERE ${conditions.join(" AND ")}
       GROUP BY gr.ID
       HAVING COALESCE(SUM(grl.AcceptedQty), 0) > 0
       ORDER BY gr.ReceiptDate DESC, gr.ID DESC`,
    )
    .all(...params)

  return rows.map((r) => ({
    ...r,
    CreditTermDays: Number(r.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS),
    LineCount: Number(r.LineCount ?? 0),
    TotalAcceptedQty: Number(r.TotalAcceptedQty ?? 0),
    EstimatedAmount: round2(r.EstimatedAmount),
  }))
}

exports.getGoodsReceiptForBilling = (goodsReceiptId) => {
  const header = db
    .prepare(
      `SELECT
         gr.ID AS GoodsReceiptID,
         gr.GRNNumber,
         gr.POID,
         po.Category,
         gr.SupplierID,
         s.SupplierCode,
         s.Name AS SupplierName,
         COALESCE(scp.CreditTermDays, ${DEFAULT_SUPPLIER_CREDIT_TERM_DAYS}) AS CreditTermDays,
         gr.ReceiptDate,
         gr.DeliveryNoteNumber,
         gr.Status
       FROM POGoodsReceipts gr
       INNER JOIN PO po ON po.ID = gr.POID
       INNER JOIN SupplierM s ON s.SupplierID = gr.SupplierID
       LEFT JOIN SupplierCreditProfile scp ON scp.SupplierID = s.SupplierID
       WHERE gr.ID = ?`,
    )
    .get(goodsReceiptId)

  if (!header) return null

  const lines = db
    .prepare(
      `SELECT
         grl.ID AS GoodsReceiptLineID,
         grl.PoTyresID,
         grl.PoBatteriesID,
         grl.POItemId,
         grl.POItemSupplierId,
         grl.AcceptedQty,
         grl.ReceivedQty,
         grl.DamagedQty,
         pt.TyreID,
         pb.BatteryID,
         COALESCE(grl.ProductId, pi.ProductId) AS ProductId,
         pm.Code AS ProductCode,
         pm.Name AS ProductName,
         pm.Brand AS ProductBrand,
         pm.Model AS ProductModel,
         COALESCE(pis.UnitCost, pi.UnitPrice, pb.Price, pt.Price, 0) AS UnitPrice,
         COALESCE(pi.DiscountPercent, pb.Discount, pt.Discount, 0) AS DiscountPct,
         t.Brand AS TyreBrand,
         t.Size AS TyreSize,
         t.Pattern AS TyrePattern,
         b.Brand AS BatteryBrand,
         b.Model AS BatteryModel,
         b.Capacity AS BatteryCapacity,
         b.Voltage AS BatteryVoltage
       FROM POGoodsReceiptLines grl
       LEFT JOIN POItems pi ON pi.Id = grl.POItemId
       LEFT JOIN POItemSuppliers pis ON pis.Id = grl.POItemSupplierId
       LEFT JOIN ProductM pm ON pm.Id = COALESCE(grl.ProductId, pi.ProductId)
       LEFT JOIN POTyres pt ON pt.ID = grl.PoTyresID
       LEFT JOIN TyreM t ON t.Id = pt.TyreID
       LEFT JOIN POBatteries pb ON pb.ID = grl.PoBatteriesID
       LEFT JOIN BatteryM b ON b.Id = pb.BatteryID
       WHERE grl.GoodsReceiptID = ?
       ORDER BY grl.ID ASC`,
    )
    .all(goodsReceiptId)

  return {
    ...header,
    CreditTermDays: Number(header.CreditTermDays ?? DEFAULT_SUPPLIER_CREDIT_TERM_DAYS),
    Lines: lines,
  }
}

// ============================================================================
// 4. Supplier Payments & Allocations
// ============================================================================

const PAYMENT_SELECT = `
  SELECT
    sp.ID,
    sp.PaymentNo,
    sp.SupplierID,
    s.SupplierCode,
    s.Name AS SupplierName,
    sp.PaymentDate,
    sp.PaymentMethod,
    sp.Amount,
    sp.Status,
    sp.BankDetailsID,
    bd.BankName AS AccountBankName,
    bd.AccountNumber AS AccountNumber,
    sp.ReferenceNo,
    sp.ChequeNumber,
    sp.ChequeDate,
    sp.BankName,
    sp.ClearedAt,
    sp.ClearedBy,
    sp.Notes,
    sp.CreatedBy,
    sp.CreatedAt,
    sp.CancelledBy,
    sp.CancelledAt,
    sp.CancelReason,
    COALESCE((SELECT SUM(spa.AllocatedAmount) FROM SupplierPaymentAllocation spa WHERE spa.PaymentID = sp.ID), 0) AS AllocatedAmount,
    (SELECT COUNT(*) FROM SupplierPaymentAllocation spa WHERE spa.PaymentID = sp.ID) AS AllocationCount
  FROM SupplierPayment sp
  INNER JOIN SupplierM s ON s.SupplierID = sp.SupplierID
  LEFT JOIN Bankdetails bd ON bd.ID = sp.BankDetailsID
`

exports.createPayment = (payment) => {
  const res = db
    .prepare(
      `INSERT INTO SupplierPayment (
         PaymentNo, SupplierID, PaymentDate, PaymentMethod, Amount, Status,
         BankDetailsID, ReferenceNo, ChequeNumber, ChequeDate, BankName,
         ClearedAt, ClearedBy, Notes, CreatedBy
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      payment.PaymentNo,
      payment.SupplierID,
      payment.PaymentDate,
      payment.PaymentMethod,
      round2(payment.Amount),
      payment.Status,
      payment.BankDetailsID ?? null,
      payment.ReferenceNo ?? null,
      payment.ChequeNumber ?? null,
      payment.ChequeDate ?? null,
      payment.BankName ?? null,
      payment.ClearedAt ?? null,
      payment.ClearedBy ?? null,
      payment.Notes ?? null,
      payment.CreatedBy ?? null,
    )
  return Number(res.lastInsertRowid)
}

exports.createPaymentAllocation = ({ PaymentID, BillID, AllocatedAmount }) => {
  const res = db
    .prepare(
      `INSERT INTO SupplierPaymentAllocation (PaymentID, BillID, AllocatedAmount)
       VALUES (?, ?, ?)`,
    )
    .run(PaymentID, BillID, round2(AllocatedAmount))
  return Number(res.lastInsertRowid)
}

exports.getPaymentAllocationsByPaymentId = (paymentId) => {
  return db
    .prepare(
      `SELECT
         spa.ID,
         spa.PaymentID,
         spa.BillID,
         spa.AllocatedAmount,
         spa.CreatedAt,
         sb.BillNo,
         sb.SupplierInvoiceNo,
         sb.BillDate,
         sb.DueDate,
         sb.TotalAmount AS BillTotalAmount,
         sb.Status AS BillStatus
       FROM SupplierPaymentAllocation spa
       INNER JOIN SupplierBill sb ON sb.ID = spa.BillID
       WHERE spa.PaymentID = ?
       ORDER BY sb.DueDate ASC, sb.ID ASC`,
    )
    .all(paymentId)
}

exports.getPaymentById = (paymentId) => {
  const row = db.prepare(`${PAYMENT_SELECT} WHERE sp.ID = ?`).get(paymentId)
  if (!row) return null
  return {
    ...row,
    Amount: round2(row.Amount),
    AllocatedAmount: round2(row.AllocatedAmount),
    UnallocatedAmount: Math.max(0, round2(row.Amount - row.AllocatedAmount)),
    AllocationCount: Number(row.AllocationCount ?? 0),
    Allocations: exports.getPaymentAllocationsByPaymentId(row.ID),
  }
}

exports.getPayments = (filters = {}) => {
  const conditions = []
  const params = []

  if (filters.supplierId) {
    conditions.push("sp.SupplierID = ?")
    params.push(Number(filters.supplierId))
  }
  if (filters.status && filters.status !== "all") {
    conditions.push("sp.Status = ?")
    params.push(filters.status)
  }
  if (filters.paymentMethod && filters.paymentMethod !== "all") {
    conditions.push("sp.PaymentMethod = ?")
    params.push(filters.paymentMethod)
  }
  if (filters.fromDate) {
    conditions.push("sp.PaymentDate >= ?")
    params.push(filters.fromDate)
  }
  if (filters.toDate) {
    conditions.push("sp.PaymentDate <= ?")
    params.push(filters.toDate)
  }
  if (filters.search && String(filters.search).trim()) {
    const q = `%${String(filters.search).trim().toLowerCase()}%`
    conditions.push(`(
      LOWER(sp.PaymentNo) LIKE ?
      OR LOWER(COALESCE(sp.ReferenceNo, '')) LIKE ?
      OR LOWER(COALESCE(sp.ChequeNumber, '')) LIKE ?
      OR LOWER(s.Name) LIKE ?
      OR LOWER(s.SupplierCode) LIKE ?
    )`)
    params.push(q, q, q, q, q)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
  const rows = db
    .prepare(`${PAYMENT_SELECT} ${whereClause} ORDER BY sp.PaymentDate DESC, sp.ID DESC`)
    .all(...params)

  return rows.map((row) => ({
    ...row,
    Amount: round2(row.Amount),
    AllocatedAmount: round2(row.AllocatedAmount),
    UnallocatedAmount: Math.max(0, round2(row.Amount - row.AllocatedAmount)),
    AllocationCount: Number(row.AllocationCount ?? 0),
  }))
}

exports.markPaymentCleared = (paymentId, { clearedBy, clearedAt }) => {
  db.prepare(
    `UPDATE SupplierPayment
     SET Status = 'CLEARED',
         ClearedBy = ?,
         ClearedAt = ?
     WHERE ID = ?`,
  ).run(clearedBy ?? null, clearedAt, paymentId)
}

exports.markPaymentBouncedOrCancelled = (paymentId, { status, cancelledBy, cancelledAt, cancelReason }) => {
  db.prepare(
    `UPDATE SupplierPayment
     SET Status = ?,
         CancelledBy = ?,
         CancelledAt = ?,
         CancelReason = ?
     WHERE ID = ?`,
  ).run(status, cancelledBy ?? null, cancelledAt, cancelReason ?? null, paymentId)
}

// ============================================================================
// 5. Supplier Debit Notes
// ============================================================================

exports.createDebitNote = (note) => {
  const res = db
    .prepare(
      `INSERT INTO SupplierDebitNote (
         DebitNoteNo, SupplierID, BillID, DebitNoteDate, Amount, Reason, Status, CreatedBy
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      note.DebitNoteNo,
      note.SupplierID,
      note.BillID ?? null,
      note.DebitNoteDate,
      round2(note.Amount),
      note.Reason,
      note.Status ?? "APPLIED",
      note.CreatedBy ?? null,
    )
  return Number(res.lastInsertRowid)
}

exports.getDebitNoteById = (id) => {
  return db
    .prepare(
      `SELECT
         sdn.*,
         s.SupplierCode,
         s.Name AS SupplierName,
         sb.BillNo
       FROM SupplierDebitNote sdn
       INNER JOIN SupplierM s ON s.SupplierID = sdn.SupplierID
       LEFT JOIN SupplierBill sb ON sb.ID = sdn.BillID
       WHERE sdn.ID = ?`,
    )
    .get(id)
}

exports.getDebitNotesBySupplierId = (supplierId) => {
  return db
    .prepare(
      `SELECT
         sdn.*,
         sb.BillNo
       FROM SupplierDebitNote sdn
       LEFT JOIN SupplierBill sb ON sb.ID = sdn.BillID
       WHERE sdn.SupplierID = ?
       ORDER BY sdn.DebitNoteDate DESC, sdn.ID DESC`,
    )
    .all(supplierId)
}

exports.markDebitNoteCancelled = (id, { cancelledBy, cancelledAt, cancelReason }) => {
  db.prepare(
    `UPDATE SupplierDebitNote
     SET Status = 'CANCELLED',
         CancelledBy = ?,
         CancelledAt = ?,
         CancelReason = ?
     WHERE ID = ?`,
  ).run(cancelledBy ?? null, cancelledAt, cancelReason ?? null, id)
}

// ============================================================================
// 6. Supplier Exposure & Aging Query Primitives
// ============================================================================

exports.getSupplierPayableTotals = (supplierId, asOfDate = localToday()) => {
  const profile = exports.getSupplierCreditProfile(supplierId)
  const bills = exports.getBills({ supplierId, asOfDate })

  let totalBilled = 0
  let totalClearedPaidOnBills = 0
  let totalPendingCheques = 0
  let totalDebitNotesOnBills = 0
  let openBillBalance = 0
  let overdueBalance = 0
  let openBillCount = 0
  let overdueBillCount = 0

  for (const b of bills) {
    if (b.Status === "CANCELLED") continue
    totalBilled += b.TotalAmount
    totalClearedPaidOnBills += b.ClearedPaidAmount
    totalPendingCheques += b.PendingChequeAmount
    totalDebitNotesOnBills += b.DebitNoteAmount
    if (b.Status === "UNPAID" || b.Status === "PARTIALLY_PAID") {
      openBillBalance += b.BalanceDue
      openBillCount += 1
      if (b.DueDate < asOfDate && b.BalanceDue > 0) {
        overdueBalance += b.BalanceDue
        overdueBillCount += 1
      }
    }
  }

  // Unallocated cleared payments & unlinked debit notes also reduce overall supplier balance
  const unallocatedPaymentsRow = db
    .prepare(
      `SELECT COALESCE(SUM(
         sp.Amount - COALESCE((SELECT SUM(spa.AllocatedAmount) FROM SupplierPaymentAllocation spa WHERE spa.PaymentID = sp.ID), 0)
       ), 0) AS UnallocatedCleared
       FROM SupplierPayment sp
       WHERE sp.SupplierID = ? AND sp.Status = 'CLEARED'`,
    )
    .get(supplierId)

  const unlinkedDebitNotesRow = db
    .prepare(
      `SELECT COALESCE(SUM(Amount), 0) AS UnlinkedDebitNotes
       FROM SupplierDebitNote
       WHERE SupplierID = ? AND BillID IS NULL AND Status = 'APPLIED'`,
    )
    .get(supplierId)

  const unallocatedCleared = round2(unallocatedPaymentsRow?.UnallocatedCleared ?? 0)
  const unlinkedDebitNotes = round2(unlinkedDebitNotesRow?.UnlinkedDebitNotes ?? 0)

  const netPayableBalance = round2(
    profile.OpeningBalance + openBillBalance - unallocatedCleared - unlinkedDebitNotes,
  )

  return {
    SupplierID: Number(supplierId),
    CreditTermDays: profile.CreditTermDays,
    CreditLimit: profile.CreditLimit,
    OpeningBalance: profile.OpeningBalance,
    OpeningBalanceDate: profile.OpeningBalanceDate,
    TotalBilled: round2(totalBilled),
    TotalClearedPaid: round2(totalClearedPaidOnBills + unallocatedCleared),
    TotalPendingCheques: round2(totalPendingCheques),
    TotalDebitNotes: round2(totalDebitNotesOnBills + unlinkedDebitNotes),
    OpenBillBalance: round2(openBillBalance),
    OverdueBalance: round2(overdueBalance),
    NetPayableBalance: netPayableBalance,
    OpenBillCount: openBillCount,
    OverdueBillCount: overdueBillCount,
  }
}

exports.getOpenBillsForAging = (filters = {}) => {
  const conditions = ["sb.Status IN ('UNPAID', 'PARTIALLY_PAID')"]
  const params = []

  if (filters.supplierId) {
    conditions.push("sb.SupplierID = ?")
    params.push(Number(filters.supplierId))
  }
  if (filters.category && filters.category !== "all") {
    conditions.push("sb.Category = ?")
    params.push(filters.category)
  }
  if (filters.asOfDate) {
    conditions.push("sb.BillDate <= ?")
    params.push(filters.asOfDate)
  }

  const rows = db
    .prepare(
      `${BILL_SELECT}
       WHERE ${conditions.join(" AND ")}
       ORDER BY sb.DueDate ASC, sb.ID ASC`,
    )
    .all(...params)

  return rows.map(decorateBill).filter((b) => b.BalanceDue > 0)
}
