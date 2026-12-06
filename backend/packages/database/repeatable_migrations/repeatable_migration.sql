-- Repeatable migration: Customer Credit Limits, Overdue Enforcement & AR Aging support.
-- Safe with PRAGMA foreign_keys = ON across sql.js, better-sqlite3, and remote Turso/libSQL.

-- 1. Backfill CustomerM credit profile columns on existing databases
ALTER TABLE CustomerM ADD COLUMN CreditLimit REAL DEFAULT NULL CHECK (CreditLimit IS NULL OR CreditLimit >= 0);
ALTER TABLE CustomerM ADD COLUMN CreditPeriodDays INTEGER NOT NULL DEFAULT 0 CHECK (CreditPeriodDays >= 0);
ALTER TABLE CustomerM ADD COLUMN CreditHold INTEGER NOT NULL DEFAULT 0 CHECK (CreditHold IN (0, 1));
ALTER TABLE CustomerM ADD COLUMN CreditHoldReason TEXT;

-- 2. Backfill SOPolicyViolation.CustomerID and rebuild SOPolicyViolation with nullable TyreID
--    so order-level credit breaches (Tyre & Battery SOs) unify cleanly in the deviations queue.
ALTER TABLE SOPolicyViolation ADD COLUMN CustomerID INTEGER;

DROP TABLE IF EXISTS SOPolicyViolationDOT_migrated;
DROP TABLE IF EXISTS SOPolicyViolation_migrated;

CREATE TABLE SOPolicyViolation_migrated (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  SoID INTEGER NOT NULL,
  SoTyreID INTEGER,
  TyreID INTEGER,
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
  Id, SoID, SoTyreID, TyreID, CustomerID, ViolationTypeCode, Qty, Price,
  MaxDiscountAllowed, AppliedDiscount, DiscountExcess, Details,
  IsApproved, ApproveNote, ApprovedBy, ApprovedDateTime, ResponsibleUser, CreatedDateTime
)
SELECT
  Id, SoID, SoTyreID, TyreID, CustomerID, ViolationTypeCode, Qty, Price,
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
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_type ON SOPolicyViolation (ViolationTypeCode);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_tyre ON SOPolicyViolation (TyreID);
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
