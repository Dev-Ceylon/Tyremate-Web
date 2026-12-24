-- Repeatable migration: Customer Credit Limits, Overdue Enforcement & AR Aging support.
-- Safe with PRAGMA foreign_keys = ON across sql.js, better-sqlite3, and remote Turso/libSQL.

-- 1. Backfill CustomerM credit profile columns on existing databases
ALTER TABLE CustomerM ADD COLUMN CreditLimit REAL DEFAULT NULL CHECK (CreditLimit IS NULL OR CreditLimit >= 0);
ALTER TABLE CustomerM ADD COLUMN CreditPeriodDays INTEGER NOT NULL DEFAULT 0 CHECK (CreditPeriodDays >= 0);
ALTER TABLE CustomerM ADD COLUMN CreditHold INTEGER NOT NULL DEFAULT 0 CHECK (CreditHold IN (0, 1));
ALTER TABLE CustomerM ADD COLUMN CreditHoldReason TEXT;

-- 2. Backfill SOPolicyViolation columns (CustomerID, InquiryID, InquiryItemID, BatteryID)
--    and rebuild SOPolicyViolation with nullable SoID & TyreID so order-level credit breaches
--    and inquiry discount violations (Tyres & Batteries) unify cleanly in the deviations queue.
ALTER TABLE SOPolicyViolation ADD COLUMN CustomerID INTEGER;
ALTER TABLE SOPolicyViolation ADD COLUMN InquiryID INTEGER;
ALTER TABLE SOPolicyViolation ADD COLUMN InquiryItemID INTEGER;
ALTER TABLE SOPolicyViolation ADD COLUMN BatteryID INTEGER;

DROP TABLE IF EXISTS SOPolicyViolationDOT_migrated;
DROP TABLE IF EXISTS SOPolicyViolation_migrated;

CREATE TABLE SOPolicyViolation_migrated (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  SoID INTEGER,
  SoTyreID INTEGER,
  InquiryID INTEGER,
  InquiryItemID INTEGER,
  TyreID INTEGER,
  BatteryID INTEGER,
  CustomerID INTEGER,
  ViolationTypeCode TEXT NOT NULL,
  Qty INTEGER NOT NULL DEFAULT 1,
  Price REAL,
  MaxDiscountAllowed REAL,
  AppliedDiscount REAL,
  DiscountExcess REAL,
  Details TEXT,
  IsApproved INTEGER NOT NULL DEFAULT 0 CHECK (IsApproved IN (0, 1)),
  ApproveNote TEXT,
  ApprovedBy TEXT,
  ApprovedDateTime TEXT,
  ResponsibleUser TEXT,
  CreatedDateTime TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

INSERT INTO SOPolicyViolation_migrated (
  Id, SoID, SoTyreID, InquiryID, InquiryItemID, TyreID, BatteryID, CustomerID,
  ViolationTypeCode, Qty, Price,
  MaxDiscountAllowed, AppliedDiscount, DiscountExcess, Details,
  IsApproved, ApproveNote, ApprovedBy, ApprovedDateTime, ResponsibleUser, CreatedDateTime
)
SELECT
  Id, SoID, SoTyreID, InquiryID, InquiryItemID, TyreID, BatteryID, CustomerID,
  ViolationTypeCode, Qty, Price,
  MaxDiscountAllowed, AppliedDiscount, DiscountExcess, Details,
  IsApproved, ApproveNote, ApprovedBy, ApprovedDateTime, ResponsibleUser, CreatedDateTime
FROM SOPolicyViolation;

CREATE TABLE SOPolicyViolationDOT_migrated (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  PolicyViolationID INTEGER NOT NULL,
  DOT TEXT,
  OldestAvailableDOT TEXT,
  StorageManagerID INTEGER,
  StorageManagerBatchID INTEGER,
  Qty INTEGER NOT NULL DEFAULT 1,
  CreatedDateTime TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (PolicyViolationID) REFERENCES SOPolicyViolation_migrated (Id) ON DELETE CASCADE
);

INSERT INTO SOPolicyViolationDOT_migrated (
  Id, PolicyViolationID, DOT, OldestAvailableDOT,
  StorageManagerID, StorageManagerBatchID, Qty, CreatedDateTime
)
SELECT
  Id, PolicyViolationID, DOT, OldestAvailableDOT,
  StorageManagerID, StorageManagerBatchID, Qty, CreatedDateTime
FROM SOPolicyViolationDOT;

DROP TABLE SOPolicyViolationDOT;
DROP TABLE SOPolicyViolation;

ALTER TABLE SOPolicyViolation_migrated RENAME TO SOPolicyViolation;
ALTER TABLE SOPolicyViolationDOT_migrated RENAME TO SOPolicyViolationDOT;

CREATE INDEX IF NOT EXISTS idx_so_policy_violation_soid ON SOPolicyViolation (SoID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_inquiry ON SOPolicyViolation (InquiryID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_type ON SOPolicyViolation (ViolationTypeCode);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_tyre ON SOPolicyViolation (TyreID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_battery ON SOPolicyViolation (BatteryID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_customer ON SOPolicyViolation (CustomerID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_dot_parent ON SOPolicyViolationDOT (PolicyViolationID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_dot_batch ON SOPolicyViolationDOT (StorageManagerBatchID);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_dot_dot ON SOPolicyViolationDOT (DOT);

-- 3. Composite index for fast AR Aging & Overdue Invoice queries
CREATE INDEX IF NOT EXISTS idx_invoice_customer_due ON Invoice (CustomerID, StatusId, DueDate);

-- 4. Inter-Branch Stock Transfers (STN) & Audited Stock Adjustments (idempotent for existing DBs)
CREATE TABLE IF NOT EXISTS StockDocumentCounter (
  DocType TEXT NOT NULL,
  Year INTEGER NOT NULL,
  LastNumber INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (DocType, Year)
);

CREATE TABLE IF NOT EXISTS StockTransfer (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  TransferNo TEXT NOT NULL UNIQUE,
  Category TEXT NOT NULL DEFAULT 'tyre' CHECK (Category IN ('tyre', 'battery')),
  FromBranchID INTEGER NOT NULL,
  ToBranchID INTEGER NOT NULL,
  FromLocationID INTEGER NOT NULL,
  ToLocationID INTEGER NOT NULL,
  Status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (Status IN ('DRAFT', 'IN_TRANSIT', 'RECEIVED', 'PARTIAL_RECEIVED', 'CANCELLED')),
  TransferDate TEXT NOT NULL,
  VehicleNo TEXT,
  DriverName TEXT,
  Notes TEXT,
  CreatedBy TEXT,
  DispatchedBy TEXT,
  DispatchedAt TEXT,
  ReceivedBy TEXT,
  ReceivedAt TEXT,
  CancelledBy TEXT,
  CancelledAt TEXT,
  CancelReason TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (FromBranchID) REFERENCES BranchM(Id),
  FOREIGN KEY (ToBranchID) REFERENCES BranchM(Id)
);

CREATE TABLE IF NOT EXISTS StockTransferLine (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  TransferID INTEGER NOT NULL,
  TyreID INTEGER,
  BatteryID INTEGER,
  SourceStorageManagerID INTEGER,
  SourceBatchID INTEGER,
  DOT TEXT,
  BatchCode TEXT,
  MfgDate TEXT,
  ExpiryDate TEXT,
  RequestedQty INTEGER NOT NULL CHECK (RequestedQty > 0),
  DispatchedQty INTEGER NOT NULL DEFAULT 0 CHECK (DispatchedQty >= 0),
  ReceivedQty INTEGER NOT NULL DEFAULT 0 CHECK (ReceivedQty >= 0),
  VarianceQty INTEGER NOT NULL DEFAULT 0 CHECK (VarianceQty >= 0),
  UnitCost REAL NOT NULL DEFAULT 0 CHECK (UnitCost >= 0),
  VarianceReason TEXT,
  DestinationStorageManagerID INTEGER,
  DestinationBatchID INTEGER,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (TransferID) REFERENCES StockTransfer(ID) ON DELETE CASCADE,
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id)
);

CREATE TABLE IF NOT EXISTS StockAdjustment (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  AdjustmentNo TEXT NOT NULL UNIQUE,
  Category TEXT NOT NULL DEFAULT 'tyre' CHECK (Category IN ('tyre', 'battery')),
  BranchID INTEGER NOT NULL,
  LocationID INTEGER NOT NULL,
  ReasonCode TEXT NOT NULL CHECK (ReasonCode IN ('STOCK_TAKE', 'DAMAGED', 'EXPIRED', 'LOSS_THEFT', 'FOUND', 'CORRECTION')),
  Status TEXT NOT NULL DEFAULT 'PENDING' CHECK (Status IN ('PENDING', 'APPROVED', 'REJECTED')),
  AdjustmentDate TEXT NOT NULL,
  ReferenceNo TEXT,
  Notes TEXT NOT NULL,
  TotalValueImpact REAL NOT NULL DEFAULT 0,
  RequestedBy TEXT,
  ApprovedBy TEXT,
  ApprovedAt TEXT,
  ReviewNote TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (BranchID) REFERENCES BranchM(Id)
);

CREATE TABLE IF NOT EXISTS StockAdjustmentLine (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  AdjustmentID INTEGER NOT NULL,
  TyreID INTEGER,
  BatteryID INTEGER,
  StorageManagerID INTEGER,
  BatchID INTEGER,
  DOT TEXT,
  BatchCode TEXT,
  MfgDate TEXT,
  ExpiryDate TEXT,
  SystemQtyBefore INTEGER NOT NULL DEFAULT 0 CHECK (SystemQtyBefore >= 0),
  AdjustmentQty INTEGER NOT NULL CHECK (AdjustmentQty <> 0),
  SystemQtyAfter INTEGER NOT NULL DEFAULT 0 CHECK (SystemQtyAfter >= 0),
  UnitCost REAL NOT NULL DEFAULT 0 CHECK (UnitCost >= 0),
  LineValueImpact REAL NOT NULL DEFAULT 0,
  LineNote TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (AdjustmentID) REFERENCES StockAdjustment(ID) ON DELETE CASCADE,
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id)
);

CREATE INDEX IF NOT EXISTS idx_stock_transfer_status ON StockTransfer (Status, Category);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_branches ON StockTransfer (FromBranchID, ToBranchID);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_date ON StockTransfer (TransferDate);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_line_parent ON StockTransferLine (TransferID);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_line_tyre ON StockTransferLine (TyreID);
CREATE INDEX IF NOT EXISTS idx_stock_transfer_line_battery ON StockTransferLine (BatteryID);

CREATE INDEX IF NOT EXISTS idx_stock_adjustment_status ON StockAdjustment (Status, Category);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_branch_reason ON StockAdjustment (BranchID, ReasonCode);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_date ON StockAdjustment (AdjustmentDate);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_line_parent ON StockAdjustmentLine (AdjustmentID);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_line_tyre ON StockAdjustmentLine (TyreID);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_line_battery ON StockAdjustmentLine (BatteryID);

INSERT OR IGNORE INTO StorageSourceM (SourceCode, SourceName) VALUES ('transfer', 'Stock Transfer');
INSERT OR IGNORE INTO StorageSourceM (SourceCode, SourceName) VALUES ('adjustment', 'Stock Adjustment');

-- 5. Supplier Payables (AP), Credit Terms, Partial/Multi-Bill Payments, PDCs & Debit Notes (idempotent for existing DBs)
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

-- 6. Linked Inquiry Delivery Completion tracking on SODelivery
ALTER TABLE SODelivery ADD COLUMN IsCompleted INTEGER NOT NULL DEFAULT 1 CHECK (IsCompleted IN (0, 1));
ALTER TABLE SODelivery ADD COLUMN CompletedAt DATETIME;
ALTER TABLE SODelivery ADD COLUMN CompletedBy INTEGER;
ALTER TABLE SODelivery ADD COLUMN CompletedByName TEXT;

CREATE INDEX IF NOT EXISTS idx_so_delivery_completed
  ON SODelivery (SoID, IsCompleted);

-- 7. Inquiry payment links (supports advance inquiry payments prior to SO conversion & direct links)
CREATE TABLE IF NOT EXISTS InquiryPayments (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  InquiryID INTEGER NOT NULL,
  PaymentID INTEGER NOT NULL,
  IsAdvance INTEGER NOT NULL DEFAULT 0,
  CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (InquiryID) REFERENCES Inquiry(InquiryID) ON DELETE CASCADE,
  FOREIGN KEY (PaymentID) REFERENCES Payments(ID),
  UNIQUE (InquiryID, PaymentID)
);

CREATE INDEX IF NOT EXISTS idx_inquiry_payments_inquiry
  ON InquiryPayments (InquiryID);

-- 8. Unified Storage & Stock Operations column extensions (Phase 2)
ALTER TABLE StorageLocationM ADD COLUMN AllowedProductTypeId INTEGER REFERENCES ProductTypeM(Id);
CREATE INDEX IF NOT EXISTS idx_storage_location_type_branch
  ON StorageLocationM (BranchId, AllowedProductTypeId);

ALTER TABLE StockTransfer ADD COLUMN ProductTypeId INTEGER REFERENCES ProductTypeM(Id);
ALTER TABLE StockTransferLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE StockTransferLine ADD COLUMN SourceProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE StockTransferLine ADD COLUMN SourceProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);
ALTER TABLE StockTransferLine ADD COLUMN DestinationProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE StockTransferLine ADD COLUMN DestinationProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);
ALTER TABLE StockTransferLine ADD COLUMN DotOrSerial TEXT;

ALTER TABLE StockAdjustment ADD COLUMN ProductTypeId INTEGER REFERENCES ProductTypeM(Id);
ALTER TABLE StockAdjustmentLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE StockAdjustmentLine ADD COLUMN ProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE StockAdjustmentLine ADD COLUMN ProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);
ALTER TABLE StockAdjustmentLine ADD COLUMN DotOrSerial TEXT;

ALTER TABLE QuarantineStock ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE QuarantineStock ADD COLUMN ProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE QuarantineStock ADD COLUMN ProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);

CREATE INDEX IF NOT EXISTS idx_stock_transfer_line_product ON StockTransferLine (ProductId);
CREATE INDEX IF NOT EXISTS idx_stock_adjustment_line_product ON StockAdjustmentLine (ProductId);
CREATE INDEX IF NOT EXISTS idx_quarantine_stock_product ON QuarantineStock (ProductId);

-- 9. Unified Inquiry & Pre Sale support on SOPolicyViolation
ALTER TABLE SOPolicyViolation ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE SOPolicyViolation ADD COLUMN PreSaleID INTEGER;
ALTER TABLE SOPolicyViolation ADD COLUMN PreSaleItemID INTEGER;
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_product ON SOPolicyViolation (ProductId);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_presale ON SOPolicyViolation (PreSaleID);

-- 10. Unified Sales Order lines on SODeliveryLine & InvoiceLine (Phase 4)
ALTER TABLE SODeliveryLine ADD COLUMN SOItemId INTEGER REFERENCES SOItems(Id);
ALTER TABLE SODeliveryLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE SODeliveryLine ADD COLUMN SOItemStorageAllocationId INTEGER REFERENCES SOItemStorageAllocation(Id);
ALTER TABLE SODeliveryLine ADD COLUMN ProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE SODeliveryLine ADD COLUMN ProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);

ALTER TABLE InvoiceLine ADD COLUMN SOItemId INTEGER REFERENCES SOItems(Id);
ALTER TABLE InvoiceLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE InvoiceLine ADD COLUMN ProductCode TEXT;

CREATE INDEX IF NOT EXISTS idx_so_delivery_line_so_item ON SODeliveryLine (SOItemId);
CREATE INDEX IF NOT EXISTS idx_so_delivery_line_product ON SODeliveryLine (ProductId);
CREATE INDEX IF NOT EXISTS idx_invoice_line_so_item ON InvoiceLine (SOItemId);
CREATE INDEX IF NOT EXISTS idx_invoice_line_product ON InvoiceLine (ProductId);

-- 11. Unified Purchase Orders & GRN line extensions (Phase 5)
ALTER TABLE POGoodsReceiptLines ADD COLUMN POItemId INTEGER REFERENCES POItems(Id);
ALTER TABLE POGoodsReceiptLines ADD COLUMN POItemSupplierId INTEGER REFERENCES POItemSuppliers(Id);
ALTER TABLE POGoodsReceiptLines ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);

ALTER TABLE POGoodsReceiptBatches ADD COLUMN DotOrSerial TEXT;
ALTER TABLE POGoodsReceiptBatches ADD COLUMN ManufactureDate TEXT;
ALTER TABLE POGoodsReceiptBatches ADD COLUMN ExpiryDate TEXT;

CREATE INDEX IF NOT EXISTS idx_po_grn_lines_po_item ON POGoodsReceiptLines (POItemId, GoodsReceiptID);
CREATE INDEX IF NOT EXISTS idx_po_grn_lines_po_item_supplier ON POGoodsReceiptLines (POItemSupplierId, GoodsReceiptID);
CREATE INDEX IF NOT EXISTS idx_po_grn_lines_product ON POGoodsReceiptLines (ProductId);

-- 12. Unified Sales Returns & DAG Product extensions (Phase 6)
ALTER TABLE SalesReturnLine ADD COLUMN SOItemId INTEGER REFERENCES SOItems(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);

CREATE INDEX IF NOT EXISTS idx_sales_return_line_so_item ON SalesReturnLine (SOItemId);
CREATE INDEX IF NOT EXISTS idx_sales_return_line_product ON SalesReturnLine (ProductId);

ALTER TABLE DAGTyres ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
CREATE INDEX IF NOT EXISTS idx_dag_tyres_product_id ON DAGTyres (ProductId);

-- 13. Rebuild POItems without UNIQUE (POId, ProductId) so duplicate product rows are allowed
DROP TABLE IF EXISTS POItems_new;

CREATE TABLE POItems_new (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  POId INTEGER NOT NULL,
  ProductId INTEGER NOT NULL,
  ProductTypeId INTEGER NOT NULL,
  Qty INTEGER NOT NULL DEFAULT 1 CHECK (Qty > 0),
  UnitPrice REAL NOT NULL DEFAULT 0,
  DiscountPercent REAL NOT NULL DEFAULT 0,
  LineTotal REAL NOT NULL DEFAULT 0,
  IsAdminApproved INTEGER NOT NULL DEFAULT 0 CHECK (IsAdminApproved IN (0, 1)),
  StatusId INTEGER,
  Notes TEXT,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UpdatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (POId) REFERENCES PO(ID) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id),
  FOREIGN KEY (StatusId) REFERENCES StatusM(Id)
);

INSERT INTO POItems_new (
  Id, POId, ProductId, ProductTypeId, Qty, UnitPrice, DiscountPercent,
  LineTotal, IsAdminApproved, StatusId, Notes, CreatedAt, UpdatedAt
)
SELECT
  Id, POId, ProductId, ProductTypeId, Qty, UnitPrice, DiscountPercent,
  LineTotal, IsAdminApproved, StatusId, Notes, CreatedAt, UpdatedAt
FROM POItems;

DROP TRIGGER IF EXISTS trg_realtime_po_item_suppliers_insert;
DROP TRIGGER IF EXISTS trg_realtime_po_item_suppliers_update;
DROP TRIGGER IF EXISTS trg_realtime_po_item_suppliers_delete;

DROP TABLE POItems;
ALTER TABLE POItems_new RENAME TO POItems;

CREATE INDEX IF NOT EXISTS idx_po_items_po_id ON POItems (POId);
CREATE INDEX IF NOT EXISTS idx_po_items_product_id ON POItems (ProductId);
CREATE INDEX IF NOT EXISTS idx_po_items_type_id ON POItems (ProductTypeId);

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_insert
AFTER INSERT ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_update
AFTER UPDATE ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_delete
AFTER DELETE ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_insert
AFTER INSERT ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = NEW.POItemId),
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_update
AFTER UPDATE ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = NEW.POItemId),
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_delete
AFTER DELETE ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = OLD.POItemId),
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;
