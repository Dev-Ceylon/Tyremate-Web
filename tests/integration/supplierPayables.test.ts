import { beforeEach, describe, expect, it } from "vitest"
import { createRequire } from "node:module"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

const nodeRequire = createRequire(import.meta.url)

describe("Phase 1 — Supplier Payables (AP) Schema, Credit Terms, Constants & Repositories", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("persists supplier credit terms, computes live payables, enforces partial unique GRN index & CHECK constraints, and supports full AP repository CRUD", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const apConstants = nodeRequire("../../backend/packages/constants/supplierPayablesConstants")
    const apRepo = nodeRequire("../../backend/packages/repositories/supplierPayablesRepository")
    const counterRepo = nodeRequire("../../backend/packages/repositories/stockDocumentCounterRepository")

    // 1. Constants & document counters
    expect(apConstants.AP_DOC_PREFIXES).toEqual({
      BILL: "BILL",
      PAYMENT: "SPAY",
      DEBIT_NOTE: "SDN",
    })
    expect(apConstants.isValidBillCategory("tyre")).toBe(true)
    expect(apConstants.isValidPaymentMethod("CHEQUE")).toBe(true)
    expect(apConstants.isValidPaymentStatus("PENDING")).toBe(true)
    expect(counterRepo.nextDocumentNumber("BILL", 2026)).toBe("BILL-2026-00001")
    expect(counterRepo.nextDocumentNumber("SPAY", 2026)).toBe("SPAY-2026-00001")
    expect(counterRepo.nextDocumentNumber("SDN", 2026)).toBe("SDN-2026-00001")

    // 2. Supplier Master credit terms & opening balance via suppliers:create / suppliers:update
    const supplier = await backend.invoke("suppliers:create", {
      SupplierCode: "",
      Name: "Lanka Tyre Importers Ltd",
      TinNo: "TIN-AP-001",
      VatNo: "VAT-AP-001",
      CreditTermDays: 45,
      CreditLimit: 2500000,
      OpeningBalance: 150000,
      OpeningBalanceDate: "2026-01-01",
      CreditNotes: "Net 45 agreed with distributor",
    })

    expect(supplier.CreditTermDays).toBe(45)
    expect(supplier.CreditLimit).toBe(2500000)
    expect(supplier.OpeningBalance).toBe(150000)
    expect(supplier.OpeningBalanceDate).toBe("2026-01-01")
    expect(supplier.OutstandingPayable).toBe(150000)

    // Updating supplier without credit fields preserves existing credit profile
    const updatedWithoutCredit = await backend.invoke("suppliers:update", supplier.SupplierID, {
      SupplierCode: supplier.SupplierCode,
      Name: "Lanka Tyre Importers (Pvt) Ltd",
      TinNo: "TIN-AP-001",
      VatNo: "VAT-AP-001",
    })
    expect(updatedWithoutCredit.Name).toBe("Lanka Tyre Importers (Pvt) Ltd")
    expect(updatedWithoutCredit.CreditTermDays).toBe(45)
    expect(updatedWithoutCredit.CreditLimit).toBe(2500000)
    expect(updatedWithoutCredit.OpeningBalance).toBe(150000)

    // Negative CreditTermDays rejected by validation
    await expect(
      backend.invoke("suppliers:update", supplier.SupplierID, {
        SupplierCode: supplier.SupplierCode,
        Name: updatedWithoutCredit.Name,
        CreditTermDays: -5,
      }),
    ).rejects.toThrow(/CreditTermDays/i)

    // 3. Seed branch, storage location, tyre, PO, and posted GRN to verify unbilled GRN queries
    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-AP-1",
      BranchName: "AP Main Branch",
    })
    const locTypes = await backend.invoke("storageLocationTypes:getAll")
    const loc = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-AP-1",
      LocationName: "AP Tyre Warehouse",
      BranchId: branch.Id,
      LocationTypeId: locTypes[0].Id,
      Capacity: 500,
    })
    const tyre = await backend.invoke("tyres:create", {
      Brand: "Bridgestone",
      Size: "215/60R16",
      Pattern: "Turanza",
      PurchasedPrice: 25000,
      ActualSellingPrice: 34000,
      MRP_WithVAT: 34000,
      DiscountOffered: 10,
    })
    await backend.invoke("tyreSuppliers:create", {
      tyreId: tyre.Id,
      supplierId: supplier.SupplierID,
      price: 25000,
    })

    // Seed PO + POTyres + PoTyresSuppliers + POGoodsReceipts + POGoodsReceiptLines directly
    const statusRow = backend.db
      .prepare("SELECT Id FROM StatusM WHERE lower(StatusCode) = 'arr' OR lower(StatusCode) = 'com' LIMIT 1")
      .get()
    const poRes = backend.db
      .prepare("INSERT INTO PO (StatusID, Category, IsAdminApproved, IsSupplierApproved, Date) VALUES (?, 'tyre', 1, 1, '2026-11-01')")
      .run(statusRow.Id)
    const poId = Number(poRes.lastInsertRowid)
    const poTyreRes = backend.db
      .prepare("INSERT INTO POTyres (POID, TyreID, Price, Discount, Qty, IsAdminApproved, StatusID) VALUES (?, ?, 25000, 10, 20, 1, ?)")
      .run(poId, tyre.Id, statusRow.Id)
    const poTyreId = Number(poTyreRes.lastInsertRowid)
    const allocRes = backend.db
      .prepare("INSERT INTO PoTyresSuppliers (PoTyresID, Qty, SupplierID, IsApproved, ExpectedDeliveryDate) VALUES (?, 20, ?, 1, '2026-11-05')")
      .run(poTyreId, supplier.SupplierID)
    const poTyresSupplierId = Number(allocRes.lastInsertRowid)

    const grnRes = backend.db
      .prepare("INSERT INTO POGoodsReceipts (GRNNumber, POID, SupplierID, ReceiptDate, DeliveryNoteNumber, Status, CreatedBy) VALUES ('GRN-0000001', ?, ?, '2026-11-05', 'DN-998', 'Posted', 'admin')")
      .run(poId, supplier.SupplierID)
    const grnId = Number(grnRes.lastInsertRowid)
    const grnLineRes = backend.db
      .prepare(
        `INSERT INTO POGoodsReceiptLines (
           GoodsReceiptID, PoTyresID, PoTyresSupplierID, LocationID,
           DispatchedQty, ReceivedQty, AcceptedQty, DamagedQty, ShortageQty, OverReceiptQty
         ) VALUES (?, ?, ?, ?, 20, 20, 18, 2, 0, 0)`,
      )
      .run(grnId, poTyreId, poTyresSupplierId, loc.Id)
    const grnLineId = Number(grnLineRes.lastInsertRowid)

    // Unbilled GRNs should price 18 accepted units x 25,000 x (1 - 10%) = 405,000
    const unbilled = apRepo.getUnbilledGoodsReceipts({ supplierId: supplier.SupplierID })
    expect(unbilled).toHaveLength(1)
    expect(unbilled[0].GoodsReceiptID).toBe(grnId)
    expect(unbilled[0].TotalAcceptedQty).toBe(18)
    expect(unbilled[0].EstimatedAmount).toBe(405000)
    expect(unbilled[0].CreditTermDays).toBe(45)

    const grnDetail = apRepo.getGoodsReceiptForBilling(grnId)
    expect(grnDetail.Lines).toHaveLength(1)
    expect(grnDetail.Lines[0].AcceptedQty).toBe(18)
    expect(grnDetail.Lines[0].UnitPrice).toBe(25000)
    expect(grnDetail.Lines[0].DiscountPct).toBe(10)

    // 4. Create Supplier Bill linked to GRN & verify duplicate active GRN is blocked
    const billId = apRepo.createBill({
      BillNo: "BILL-2026-00002",
      SupplierID: supplier.SupplierID,
      POID: poId,
      GoodsReceiptID: grnId,
      Category: "tyre",
      SupplierInvoiceNo: "IMP-INV-8821",
      BillDate: "2026-11-05",
      DueDate: "2026-12-01",
      Subtotal: 405000,
      TaxAmount: 0,
      DiscountAmount: 0,
      OtherCharges: 5000,
      TotalAmount: 410000,
      Status: "UNPAID",
      Notes: "Includes unloading charge",
      CreatedBy: "admin",
    })
    apRepo.createBillLine({
      BillID: billId,
      GoodsReceiptLineID: grnLineId,
      TyreID: tyre.Id,
      Description: "Bridgestone 215/60R16 Turanza",
      Qty: 18,
      UnitPrice: 25000,
      DiscountPct: 10,
      LineTotal: 405000,
    })

    // GRN is no longer unbilled
    expect(apRepo.getUnbilledGoodsReceipts({ supplierId: supplier.SupplierID })).toHaveLength(0)

    // Duplicate active bill for same GRN must fail unique index
    expect(() =>
      apRepo.createBill({
        BillNo: "BILL-2026-00003",
        SupplierID: supplier.SupplierID,
        GoodsReceiptID: grnId,
        Category: "tyre",
        BillDate: "2026-11-05",
        DueDate: "2026-12-20",
        TotalAmount: 410000,
        Status: "UNPAID",
      }),
    ).toThrow(/UNIQUE constraint/i)

    // 5. Partial cleared Bank Transfer (150,000) + Pending PDC Cheque (100,000) + Debit Note (10,000)
    const payClearedId = apRepo.createPayment({
      PaymentNo: "SPAY-2026-00002",
      SupplierID: supplier.SupplierID,
      PaymentDate: "2026-11-15",
      PaymentMethod: "BANK_TRANSFER",
      Amount: 150000,
      Status: "CLEARED",
      ReferenceNo: "SLIP-4491",
      ClearedAt: "2026-11-15 10:00:00",
      ClearedBy: "admin",
      CreatedBy: "admin",
    })
    apRepo.createPaymentAllocation({
      PaymentID: payClearedId,
      BillID: billId,
      AllocatedAmount: 150000,
    })
    apRepo.updateBillStatus(billId, "PARTIALLY_PAID")

    const payPdcId = apRepo.createPayment({
      PaymentNo: "SPAY-2026-00003",
      SupplierID: supplier.SupplierID,
      PaymentDate: "2026-11-20",
      PaymentMethod: "CHEQUE",
      Amount: 100000,
      Status: "PENDING",
      ChequeNumber: "CHQ-771002",
      ChequeDate: "2026-12-20",
      BankName: "Commercial Bank",
      CreatedBy: "admin",
    })
    apRepo.createPaymentAllocation({
      PaymentID: payPdcId,
      BillID: billId,
      AllocatedAmount: 100000,
    })

    apRepo.createDebitNote({
      DebitNoteNo: "SDN-2026-00002",
      SupplierID: supplier.SupplierID,
      BillID: billId,
      DebitNoteDate: "2026-11-22",
      Amount: 10000,
      Reason: "Price rebate on 2 tyres",
      Status: "APPLIED",
      CreatedBy: "admin",
    })

    const bill = apRepo.getBillById(billId)
    expect(bill.ClearedPaidAmount).toBe(150000)
    expect(bill.PendingChequeAmount).toBe(100000)
    expect(bill.DebitNoteAmount).toBe(10000)
    // BalanceDue excludes pending PDC until cleared: 410,000 - 150,000 - 10,000 = 250,000
    expect(bill.BalanceDue).toBe(250000)
    // UnallocatedBalance also deducts pending PDC: 250,000 - 100,000 = 150,000
    expect(bill.UnallocatedBalance).toBe(150000)
    expect(bill.Lines).toHaveLength(1)
    expect(bill.Allocations).toHaveLength(2)
    expect(bill.DebitNotes).toHaveLength(1)

    // Summary & Exposure totals as of 2026-12-08 (DueDate 2026-12-01 is overdue)
    const totals = apRepo.getSupplierPayableTotals(supplier.SupplierID, "2026-12-08")
    expect(totals.TotalBilled).toBe(410000)
    expect(totals.TotalClearedPaid).toBe(150000)
    expect(totals.TotalPendingCheques).toBe(100000)
    expect(totals.TotalDebitNotes).toBe(10000)
    expect(totals.OpenBillBalance).toBe(250000)
    expect(totals.OverdueBalance).toBe(250000)
    // NetPayableBalance = OpeningBalance (150,000) + OpenBillBalance (250,000) = 400,000
    expect(totals.NetPayableBalance).toBe(400000)

    // Supplier master live OutstandingPayable matches NetPayableBalance (400,000)
    const refreshedSupplier = await backend.invoke("suppliers:getById", supplier.SupplierID)
    expect(refreshedSupplier.OutstandingPayable).toBe(400000)

    const summary = apRepo.getBillSummary({ asOfDate: "2026-12-08" })
    expect(summary.totalCount).toBe(1)
    expect(summary.partiallyPaidCount).toBe(1)
    expect(summary.overdueCount).toBe(1)
    expect(summary.totalOpenPayable).toBe(250000)
    expect(summary.totalOverduePayable).toBe(250000)
    expect(summary.totalPendingCheques).toBe(100000)

    // 6. CHECK constraints reject invalid bill status & zero payment amount
    expect(() =>
      apRepo.createBill({
        BillNo: "BILL-2026-99999",
        SupplierID: supplier.SupplierID,
        Category: "tyre",
        BillDate: "2026-12-01",
        DueDate: "2026-12-31",
        TotalAmount: 1000,
        Status: "BOGUS_STATUS",
      }),
    ).toThrow(/CHECK constraint/i)

    expect(() =>
      apRepo.createPayment({
        PaymentNo: "SPAY-2026-99999",
        SupplierID: supplier.SupplierID,
        PaymentDate: "2026-12-01",
        PaymentMethod: "CASH",
        Amount: 0,
        Status: "CLEARED",
      }),
    ).toThrow(/CHECK constraint/i)
  })
})

async function seedSupplierWithPostedGrn(backend: any) {
  const supplier = await backend.invoke("suppliers:create", {
    SupplierCode: "",
    Name: "Ceylon Battery & Tyre Importers",
    CreditTermDays: 30,
    CreditLimit: 3000000,
    OpeningBalance: 0,
  })
  const branch = await backend.invoke("branches:create", {
    BranchCode: "BR-AP2-1",
    BranchName: "Colombo Central",
  })
  const locTypes = await backend.invoke("storageLocationTypes:getAll")
  const loc = await backend.invoke("storageLocations:create", {
    LocationCode: "LOC-AP2-1",
    LocationName: "Central Tyre Store",
    BranchId: branch.Id,
    LocationTypeId: locTypes[0].Id,
    Capacity: 500,
  })
  const tyre = await backend.invoke("tyres:create", {
    Brand: "CEAT",
    Size: "195/65R15",
    Pattern: "SecuraDrive",
    PurchasedPrice: 20000,
    ActualSellingPrice: 27000,
    MRP_WithVAT: 27000,
    DiscountOffered: 10,
  })
  const statusRow = backend.db
    .prepare("SELECT Id FROM StatusM WHERE lower(StatusCode) = 'arr' OR lower(StatusCode) = 'com' LIMIT 1")
    .get()
  const poRes = backend.db
    .prepare("INSERT INTO PO (StatusID, Category, IsAdminApproved, IsSupplierApproved, Date) VALUES (?, 'tyre', 1, 1, '2026-11-01')")
    .run(statusRow.Id)
  const poId = Number(poRes.lastInsertRowid)
  const poTyreRes = backend.db
    .prepare("INSERT INTO POTyres (POID, TyreID, Price, Discount, Qty, IsAdminApproved, StatusID) VALUES (?, ?, 20000, 10, 15, 1, ?)")
    .run(poId, tyre.Id, statusRow.Id)
  const poTyreId = Number(poTyreRes.lastInsertRowid)
  const allocRes = backend.db
    .prepare("INSERT INTO PoTyresSuppliers (PoTyresID, Qty, SupplierID, IsApproved, ExpectedDeliveryDate) VALUES (?, 15, ?, 1, '2026-11-05')")
    .run(poTyreId, supplier.SupplierID)
  const poTyresSupplierId = Number(allocRes.lastInsertRowid)

  const grnRes = backend.db
    .prepare("INSERT INTO POGoodsReceipts (GRNNumber, POID, SupplierID, ReceiptDate, DeliveryNoteNumber, Status, CreatedBy) VALUES ('GRN-0000101', ?, ?, '2026-11-10', 'DN-501', 'Posted', 'admin')")
    .run(poId, supplier.SupplierID)
  const grnId = Number(grnRes.lastInsertRowid)
  backend.db
    .prepare(
      `INSERT INTO POGoodsReceiptLines (
         GoodsReceiptID, PoTyresID, PoTyresSupplierID, LocationID,
         DispatchedQty, ReceivedQty, AcceptedQty, DamagedQty, ShortageQty, OverReceiptQty
       ) VALUES (?, ?, ?, ?, 15, 15, 10, 5, 0, 0)`,
    )
    .run(grnId, poTyreId, poTyresSupplierId, loc.Id)

  return { supplier, poId, grnId, tyre }
}

describe("Phase 2 — Supplier Bills, Auto-GRN Billing & Payment Allocation Engine", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("converts posted GRNs to bills using accepted qty, prevents duplicate billing, and allows re-billing after cancellation", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { supplier, grnId } = await seedSupplierWithPostedGrn(backend)

    // Unbilled GRN shows 10 accepted units x 20,000 x 0.90 = 180,000
    const unbilledBefore = await backend.invoke("supplierPayables:getUnbilledGrns", {
      supplierId: supplier.SupplierID,
    })
    expect(unbilledBefore).toHaveLength(1)
    expect(unbilledBefore[0].EstimatedAmount).toBe(180000)

    // Create bill from GRN (DueDate auto-calculated: 2026-11-10 + 30 days = 2026-12-10)
    const bill1 = await backend.invoke("supplierPayables:createBillFromGrn", {
      GoodsReceiptID: grnId,
      SupplierInvoiceNo: "IMP-2026-771",
      OtherCharges: 5000,
      Notes: "Port handling included",
    })
    expect(bill1.BillNo).toBe("BILL-2026-00001")
    expect(bill1.BillDate).toBe("2026-11-10")
    expect(bill1.DueDate).toBe("2026-12-10")
    expect(bill1.Subtotal).toBe(180000)
    expect(bill1.OtherCharges).toBe(5000)
    expect(bill1.TotalAmount).toBe(185000)
    expect(bill1.Status).toBe("UNPAID")
    expect(bill1.Lines).toHaveLength(1)
    expect(bill1.Lines[0].Qty).toBe(10)

    // Duplicate GRN billing rejected
    await expect(
      backend.invoke("supplierPayables:createBillFromGrn", { GoodsReceiptID: grnId }),
    ).rejects.toThrow(/already billed/i)

    // Cancel mistaken bill (requires reason >= 3 chars)
    await expect(
      backend.invoke("supplierPayables:cancelBill", bill1.ID, { reason: "No" }),
    ).rejects.toThrow(/cancellation reason/i)

    const cancelled = await backend.invoke("supplierPayables:cancelBill", bill1.ID, {
      reason: "Wrong invoice number entered",
    })
    expect(cancelled.Status).toBe("CANCELLED")
    expect(cancelled.BalanceDue).toBe(0)

    // GRN is unbilled again and can be cleanly re-billed
    const unbilledAfterCancel = await backend.invoke("supplierPayables:getUnbilledGrns", {
      supplierId: supplier.SupplierID,
    })
    expect(unbilledAfterCancel).toHaveLength(1)

    const rebilled = await backend.invoke("supplierPayables:createBillFromGrn", {
      GoodsReceiptID: grnId,
      SupplierInvoiceNo: "IMP-2026-772",
    })
    expect(rebilled.BillNo).toBe("BILL-2026-00002")
    expect(rebilled.TotalAmount).toBe(180000)
  })

  it("handles multi-bill partial payments, FIFO auto-allocation, PDC clearance & bounce, debit notes, overpayment guards & CSV exports", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login("admin", "1234")

    const { supplier, grnId } = await seedSupplierWithPostedGrn(backend)

    // Bill 1 from GRN: 180,000 due 2026-12-10
    const bill1 = await backend.invoke("supplierPayables:createBillFromGrn", {
      GoodsReceiptID: grnId,
      SupplierInvoiceNo: "INV-A01",
    })

    // Bill 2 direct freight/stock bill: 120,000 due 2026-12-25
    const bill2 = await backend.invoke("supplierPayables:createDirectBill", {
      SupplierID: supplier.SupplierID,
      Category: "general",
      SupplierInvoiceNo: "INV-A02",
      BillDate: "2026-11-25",
      DueDate: "2026-12-25",
      Lines: [
        { Description: "Container freight & clearing", Qty: 1, UnitPrice: 120000 },
      ],
    })
    expect(bill2.BillNo).toBe("BILL-2026-00002")
    expect(bill2.TotalAmount).toBe(120000)

    // Overpayment guard: allocating 200,000 against 180,000 bill rejected
    await expect(
      backend.invoke("supplierPayables:recordPayment", {
        SupplierID: supplier.SupplierID,
        PaymentMethod: "BANK_TRANSFER",
        Amount: 200000,
        Allocations: [{ BillID: bill1.ID, AllocatedAmount: 200000 }],
      }),
    ).rejects.toThrow(/exceeds available balance/i)

    // 1. Multi-bill Bank Transfer of 200,000: settles Bill 1 (180,000 -> PAID) + 20,000 on Bill 2 (PARTIALLY_PAID, 100,000 left)
    const multiPay = await backend.invoke("supplierPayables:recordPayment", {
      SupplierID: supplier.SupplierID,
      PaymentDate: "2026-12-01",
      PaymentMethod: "BANK_TRANSFER",
      Amount: 200000,
      ReferenceNo: "HNB-TXN-901",
      Allocations: [
        { BillID: bill1.ID, AllocatedAmount: 180000 },
        { BillID: bill2.ID, AllocatedAmount: 20000 },
      ],
    })
    expect(multiPay.PaymentNo).toBe("SPAY-2026-00001")
    expect(multiPay.Status).toBe("CLEARED")
    expect(multiPay.AllocatedAmount).toBe(200000)
    expect(multiPay.Allocations).toHaveLength(2)

    const b1AfterPay = await backend.invoke("supplierPayables:getBillById", bill1.ID)
    const b2AfterPay = await backend.invoke("supplierPayables:getBillById", bill2.ID)
    expect(b1AfterPay.Status).toBe("PAID")
    expect(b1AfterPay.BalanceDue).toBe(0)
    expect(b2AfterPay.Status).toBe("PARTIALLY_PAID")
    expect(b2AfterPay.BalanceDue).toBe(100000)

    // Cannot cancel Bill 1 while active payment exists
    await expect(
      backend.invoke("supplierPayables:cancelBill", bill1.ID, { reason: "Attempt cancel paid" }),
    ).rejects.toThrow(/active cleared or pending/i)

    // 2. Apply Debit Note of 15,000 on Bill 2 -> BalanceDue drops 100,000 -> 85,000
    const dn = await backend.invoke("supplierPayables:createDebitNote", {
      SupplierID: supplier.SupplierID,
      BillID: bill2.ID,
      DebitNoteDate: "2026-12-02",
      Amount: 15000,
      Reason: "Freight overcharge adjustment",
    })
    expect(dn.DebitNoteNo).toBe("SDN-2026-00001")

    const b2AfterDn = await backend.invoke("supplierPayables:getBillById", bill2.ID)
    expect(b2AfterDn.DebitNoteAmount).toBe(15000)
    expect(b2AfterDn.BalanceDue).toBe(85000)

    // 3. Issue PDC Cheque for remaining 85,000 using FIFO autoAllocate
    const pdc = await backend.invoke("supplierPayables:recordPayment", {
      SupplierID: supplier.SupplierID,
      PaymentDate: "2026-12-03",
      PaymentMethod: "CHEQUE",
      Amount: 85000,
      ChequeNumber: "CHQ-88201",
      ChequeDate: "2026-12-20",
      BankName: "Sampath Bank",
      autoAllocate: true,
    })
    expect(pdc.Status).toBe("PENDING")
    expect(pdc.AllocatedAmount).toBe(85000)
    expect(pdc.Allocations[0].BillID).toBe(bill2.ID)

    // While PENDING, Bill 2 still has BalanceDue 85,000, PendingChequeAmount 85,000, UnallocatedBalance 0
    const b2WhilePdc = await backend.invoke("supplierPayables:getBillById", bill2.ID)
    expect(b2WhilePdc.Status).toBe("PARTIALLY_PAID")
    expect(b2WhilePdc.BalanceDue).toBe(85000)
    expect(b2WhilePdc.PendingChequeAmount).toBe(85000)
    expect(b2WhilePdc.UnallocatedBalance).toBe(0)

    // Clear the PDC -> Bill 2 becomes PAID
    const clearedPdc = await backend.invoke("supplierPayables:clearCheque", pdc.ID, {
      clearedDate: "2026-12-20",
    })
    expect(clearedPdc.Status).toBe("CLEARED")

    const b2Paid = await backend.invoke("supplierPayables:getBillById", bill2.ID)
    expect(b2Paid.Status).toBe("PAID")
    expect(b2Paid.BalanceDue).toBe(0)

    // Bounce the cheque -> Bill 2 automatically reopens to PARTIALLY_PAID (85,000 due)
    const bouncedPdc = await backend.invoke("supplierPayables:bounceOrCancelPayment", pdc.ID, {
      status: "BOUNCED",
      reason: "Cheque returned by bank due to signature mismatch",
    })
    expect(bouncedPdc.Status).toBe("BOUNCED")

    const b2Reopened = await backend.invoke("supplierPayables:getBillById", bill2.ID)
    expect(b2Reopened.Status).toBe("PARTIALLY_PAID")
    expect(b2Reopened.BalanceDue).toBe(85000)
    expect(b2Reopened.UnallocatedBalance).toBe(85000)

    // 4. CSV Exports
    const billsCsv = await backend.invoke("supplierPayables:exportBillsCsv", {})
    expect(billsCsv.filename).toContain("supplier-bills-")
    expect(billsCsv.csvContent).toContain("BILL-2026-00001")
    expect(billsCsv.csvContent).toContain("BILL-2026-00002")

    const paymentsCsv = await backend.invoke("supplierPayables:exportPaymentsCsv", {})
    expect(paymentsCsv.filename).toContain("supplier-payments-")
    expect(paymentsCsv.csvContent).toContain("SPAY-2026-00001")
    expect(paymentsCsv.csvContent).toContain("CHQ-88201")
    expect(paymentsCsv.csvContent).toContain("BOUNCED")
  })
})
