-- Supplier Payables (AP), Credit Terms, Partial/Multi-Bill Payments, PDCs & Debit Notes

CREATE TABLE IF NOT EXISTS SupplierCreditProfile (
  SupplierID INTEGER PRIMARY KEY,
  CreditTermDays INTEGER NOT NULL DEFAULT 30 CHECK (CreditTermDays >= 0),
  CreditLimit REAL CHECK (CreditLimit IS NULL OR CreditLimit >= 0),
  OpeningBalance REAL NOT NULL DEFAULT 0,
  OpeningBalanceDate TEXT,
  Notes TEXT,
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (SupplierID) REFERENCES SupplierM(SupplierID) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS SupplierBill (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  BillNo TEXT NOT NULL UNIQUE,
  SupplierID INTEGER NOT NULL,
  POID INTEGER,
  GoodsReceiptID INTEGER,
  Category TEXT NOT NULL DEFAULT 'tyre' CHECK (Category IN ('tyre', 'battery', 'general')),
  SupplierInvoiceNo TEXT,
  BillDate TEXT NOT NULL,
  DueDate TEXT NOT NULL,
  Subtotal REAL NOT NULL DEFAULT 0 CHECK (Subtotal >= 0),
  TaxAmount REAL NOT NULL DEFAULT 0 CHECK (TaxAmount >= 0),
  DiscountAmount REAL NOT NULL DEFAULT 0 CHECK (DiscountAmount >= 0),
  OtherCharges REAL NOT NULL DEFAULT 0 CHECK (OtherCharges >= 0),
  TotalAmount REAL NOT NULL DEFAULT 0 CHECK (TotalAmount >= 0),
  Status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (Status IN ('UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED')),
  Notes TEXT,
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  CancelledBy TEXT,
  CancelledAt TEXT,
  CancelReason TEXT,
  FOREIGN KEY (SupplierID) REFERENCES SupplierM(SupplierID),
  FOREIGN KEY (POID) REFERENCES PO(ID),
  FOREIGN KEY (GoodsReceiptID) REFERENCES POGoodsReceipts(ID)
);

CREATE TABLE IF NOT EXISTS SupplierBillLine (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  BillID INTEGER NOT NULL,
  GoodsReceiptLineID INTEGER,
  TyreID INTEGER,
  BatteryID INTEGER,
  Description TEXT NOT NULL,
  Qty INTEGER NOT NULL CHECK (Qty > 0),
  UnitPrice REAL NOT NULL DEFAULT 0 CHECK (UnitPrice >= 0),
  DiscountPct REAL NOT NULL DEFAULT 0 CHECK (DiscountPct >= 0 AND DiscountPct <= 100),
  LineTotal REAL NOT NULL DEFAULT 0 CHECK (LineTotal >= 0),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (BillID) REFERENCES SupplierBill(ID) ON DELETE CASCADE,
  FOREIGN KEY (GoodsReceiptLineID) REFERENCES POGoodsReceiptLines(ID),
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id)
);

CREATE TABLE IF NOT EXISTS SupplierPayment (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PaymentNo TEXT NOT NULL UNIQUE,
  SupplierID INTEGER NOT NULL,
  PaymentDate TEXT NOT NULL,
  PaymentMethod TEXT NOT NULL CHECK (PaymentMethod IN ('CASH', 'BANK_TRANSFER', 'CHEQUE')),
  Amount REAL NOT NULL CHECK (Amount > 0),
  Status TEXT NOT NULL DEFAULT 'CLEARED' CHECK (Status IN ('CLEARED', 'PENDING', 'BOUNCED', 'CANCELLED')),
  BankDetailsID INTEGER,
  ReferenceNo TEXT,
  ChequeNumber TEXT,
  ChequeDate TEXT,
  BankName TEXT,
  ClearedAt TEXT,
  ClearedBy TEXT,
  Notes TEXT,
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  CancelledBy TEXT,
  CancelledAt TEXT,
  CancelReason TEXT,
  FOREIGN KEY (SupplierID) REFERENCES SupplierM(SupplierID),
  FOREIGN KEY (BankDetailsID) REFERENCES Bankdetails(ID)
);

CREATE TABLE IF NOT EXISTS SupplierPaymentAllocation (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PaymentID INTEGER NOT NULL,
  BillID INTEGER NOT NULL,
  AllocatedAmount REAL NOT NULL CHECK (AllocatedAmount > 0),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (PaymentID) REFERENCES SupplierPayment(ID) ON DELETE CASCADE,
  FOREIGN KEY (BillID) REFERENCES SupplierBill(ID),
  UNIQUE (PaymentID, BillID)
);

CREATE TABLE IF NOT EXISTS SupplierDebitNote (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  DebitNoteNo TEXT NOT NULL UNIQUE,
  SupplierID INTEGER NOT NULL,
  BillID INTEGER,
  DebitNoteDate TEXT NOT NULL,
  Amount REAL NOT NULL CHECK (Amount > 0),
  Reason TEXT NOT NULL,
  Status TEXT NOT NULL DEFAULT 'APPLIED' CHECK (Status IN ('APPLIED', 'CANCELLED')),
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  CancelledBy TEXT,
  CancelledAt TEXT,
  CancelReason TEXT,
  FOREIGN KEY (SupplierID) REFERENCES SupplierM(SupplierID),
  FOREIGN KEY (BillID) REFERENCES SupplierBill(ID)
);

-- Prevent double-billing the same GRN while allowing re-billing if a mistaken bill is cancelled
CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_bill_active_grn
  ON SupplierBill (GoodsReceiptID)
  WHERE GoodsReceiptID IS NOT NULL AND Status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS idx_supplier_bill_supplier_status_due
  ON SupplierBill (SupplierID, Status, DueDate);
CREATE INDEX IF NOT EXISTS idx_supplier_bill_po
  ON SupplierBill (POID);
CREATE INDEX IF NOT EXISTS idx_supplier_bill_date
  ON SupplierBill (BillDate);
CREATE INDEX IF NOT EXISTS idx_supplier_bill_line_bill
  ON SupplierBillLine (BillID);

CREATE INDEX IF NOT EXISTS idx_supplier_payment_supplier_status
  ON SupplierPayment (SupplierID, Status, PaymentDate);
CREATE INDEX IF NOT EXISTS idx_supplier_payment_cheque_date
  ON SupplierPayment (Status, ChequeDate);
CREATE INDEX IF NOT EXISTS idx_supplier_payment_alloc_bill
  ON SupplierPaymentAllocation (BillID);
CREATE INDEX IF NOT EXISTS idx_supplier_payment_alloc_payment
  ON SupplierPaymentAllocation (PaymentID);

CREATE INDEX IF NOT EXISTS idx_supplier_debit_note_supplier
  ON SupplierDebitNote (SupplierID, Status, DebitNoteDate);
CREATE INDEX IF NOT EXISTS idx_supplier_debit_note_bill
  ON SupplierDebitNote (BillID);
