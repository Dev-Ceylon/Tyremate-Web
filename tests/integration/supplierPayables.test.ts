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
