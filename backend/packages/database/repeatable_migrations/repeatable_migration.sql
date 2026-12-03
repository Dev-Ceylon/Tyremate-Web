-- Repeatable migrations: backfills columns, tables, and indexes for existing databases
-- where initial migration files have already been applied and marked in schema_migrations.
-- Statements here are executed on database startup. Column additions that already exist
-- are safely ignored when SQLite reports "duplicate column name".

-- Backfill Category column on SO (Sales Orders)
ALTER TABLE SO ADD COLUMN Category TEXT NOT NULL DEFAULT 'tyre';

-- Backfill Category column on Inquiry
ALTER TABLE Inquiry ADD COLUMN Category TEXT NOT NULL DEFAULT 'tyre';

-- Backfill IsCompleted column on Inquiry
ALTER TABLE Inquiry ADD COLUMN IsCompleted INTEGER NOT NULL DEFAULT 0;

-- Backfill InquiryBatteries table & indexes if missing on older DBs
CREATE TABLE IF NOT EXISTS InquiryBatteries (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  InquiryID INTEGER NOT NULL,
  BatteryID INTEGER NOT NULL,
  Price REAL NOT NULL DEFAULT 0,
  Discount REAL NOT NULL DEFAULT 0,
  Qty INTEGER NOT NULL DEFAULT 1,
  IsAdminApproved INTEGER NOT NULL DEFAULT 0 CHECK (IsAdminApproved IN (0, 1)),
  FOREIGN KEY (InquiryID) REFERENCES Inquiry(InquiryID),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id)
);
CREATE INDEX IF NOT EXISTS idx_inquiry_batteries_inquiry ON InquiryBatteries (InquiryID);
CREATE INDEX IF NOT EXISTS idx_inquiry_batteries_battery ON InquiryBatteries (BatteryID);

-- Backfill IsAdvance column on SOPayments
ALTER TABLE SOPayments ADD COLUMN IsAdvance INTEGER NOT NULL DEFAULT 0;

-- Backfill SupplierTypeID on SupplierM
ALTER TABLE SupplierM ADD COLUMN SupplierTypeID INTEGER;

-- Backfill GatePass columns on SODelivery
ALTER TABLE SODelivery ADD COLUMN GatePassIssuedAt DATETIME;
ALTER TABLE SODelivery ADD COLUMN GatePassIssuedBy INTEGER;
ALTER TABLE SODelivery ADD COLUMN GatePassPaymentOverride INTEGER NOT NULL DEFAULT 0;
ALTER TABLE SODelivery ADD COLUMN GatePassPaymentOverrideShortfall REAL NOT NULL DEFAULT 0;

-- Backfill BatchCode on POGoodsReceiptBatches
ALTER TABLE POGoodsReceiptBatches ADD COLUMN BatchCode TEXT;

-- Backfill DAG contractor approvals & walk-in links (referenced in zz_dag.sql)
CREATE TABLE IF NOT EXISTS DAGContractorApprovals (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  DAGID INTEGER NOT NULL,
  ContractorID INTEGER NOT NULL,
  ApprovalStatus TEXT CHECK (ApprovalStatus IN ('approved', 'rejected')),
  ApprovedDateTime TEXT,
  CapturedBy INTEGER,
  FOREIGN KEY (DAGID) REFERENCES DAG(ID),
  FOREIGN KEY (ContractorID) REFERENCES ContractorM(ID)
);

CREATE INDEX IF NOT EXISTS idx_dag_contractor_approvals_dag
  ON DAGContractorApprovals (DAGID, ID DESC);

CREATE TABLE IF NOT EXISTS DAGWalkinLink (
  DAGID INTEGER NOT NULL UNIQUE,
  WalkinCustomerID INTEGER NOT NULL,
  PRIMARY KEY (DAGID, WalkinCustomerID),
  FOREIGN KEY (DAGID) REFERENCES DAG(ID) ON DELETE CASCADE,
  FOREIGN KEY (WalkinCustomerID) REFERENCES WalkinCustomer(ID) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_dag_walkin_link_wc ON DAGWalkinLink(WalkinCustomerID);

-- Backfill DAG invoice source if missing on older DBs
INSERT OR IGNORE INTO InvoiceSourceM (SourceCode, SourceName) VALUES ('dag', 'DAG Retreading');

-- Backfill SalesRepID on SO
ALTER TABLE SO ADD COLUMN SalesRepID INTEGER;
CREATE INDEX IF NOT EXISTS idx_so_sales_rep ON SO (SalesRepID);

-- Backfill SalesRepID on Inquiry
ALTER TABLE Inquiry ADD COLUMN SalesRepID INTEGER;
CREATE INDEX IF NOT EXISTS idx_inquiry_sales_rep ON Inquiry (SalesRepID);

-- Backfill SalesTargets table & indexes for existing DBs
CREATE TABLE IF NOT EXISTS SalesTargets (
  TargetID INTEGER PRIMARY KEY AUTOINCREMENT,
  SalesRepID INTEGER NOT NULL,
  PeriodType TEXT NOT NULL CHECK (PeriodType IN ('monthly', 'annually')),
  StartDate TEXT NOT NULL,
  EndDate TEXT NOT NULL,
  TargetAmount REAL NOT NULL DEFAULT 0,
  TargetQty INTEGER NOT NULL DEFAULT 0,
  Category TEXT NOT NULL DEFAULT 'all' CHECK (Category IN ('all', 'tyre', 'battery')),
  Notes TEXT,
  CreatedBy INTEGER,
  CreatedAt DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  UpdatedAt DATETIME NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (SalesRepID) REFERENCES users(id),
  FOREIGN KEY (CreatedBy) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_sales_targets_rep ON SalesTargets (SalesRepID, PeriodType, StartDate);
CREATE INDEX IF NOT EXISTS idx_sales_targets_period ON SalesTargets (PeriodType, StartDate, EndDate);
CREATE UNIQUE INDEX IF NOT EXISTS uq_sales_targets_rep_period ON SalesTargets (SalesRepID, PeriodType, StartDate, Category);

-- Backfill Battery Sales Return support across SalesReturn, SalesReturnLine,
-- SalesReturnStockMovement, QuarantineStock, QuarantineMovement, and CreditNoteLineM.
-- Safe with PRAGMA foreign_keys = ON across sql.js, better-sqlite3, and remote libSQL.
ALTER TABLE SalesReturn ADD COLUMN Category TEXT NOT NULL DEFAULT 'tyre' CHECK (Category IN ('tyre', 'battery'));

ALTER TABLE SalesReturnLine ADD COLUMN SoBatteryID INTEGER REFERENCES SoBatteries(ID);
ALTER TABLE SalesReturnLine ADD COLUMN BatteryID INTEGER REFERENCES BatteryM(Id);
ALTER TABLE SalesReturnLine ADD COLUMN BatteryAllocationID INTEGER REFERENCES SoBatteryStorageAllocation(Id);
ALTER TABLE SalesReturnLine ADD COLUMN BatteryStorageManagerID INTEGER REFERENCES BatteryStorageManager(Id);
ALTER TABLE SalesReturnLine ADD COLUMN BatteryStorageManagerBatchID INTEGER REFERENCES BatteryStorageManagerBatch(Id);

ALTER TABLE SalesReturnStockMovement ADD COLUMN BatteryID INTEGER REFERENCES BatteryM(Id);
ALTER TABLE SalesReturnStockMovement ADD COLUMN BatteryStorageManagerID INTEGER;
ALTER TABLE SalesReturnStockMovement ADD COLUMN BatteryStorageManagerBatchID INTEGER;

DROP TABLE IF EXISTS WarrantyClaim_migrated;
DROP TABLE IF EXISTS SalesReturnStockMovement_migrated;
DROP TABLE IF EXISTS SalesReturnLine_migrated;

CREATE TABLE SalesReturnLine_migrated (
  SalesReturnLineID INTEGER PRIMARY KEY AUTOINCREMENT,
  SalesReturnID INTEGER NOT NULL,
  SoTyreID INTEGER,
  TyreID INTEGER,
  SoBatteryID INTEGER,
  BatteryID INTEGER,
  SerialNo TEXT,
  ReturnedQty INTEGER NOT NULL CHECK(ReturnedQty > 0),
  UnitPrice REAL NOT NULL,
  Discount REAL NOT NULL DEFAULT 0,
  LineAmount REAL NOT NULL,
  ReturnReason TEXT,
  AllocationID INTEGER,
  StorageManagerID INTEGER,
  StorageManagerBatchID INTEGER,
  BatteryAllocationID INTEGER,
  BatteryStorageManagerID INTEGER,
  BatteryStorageManagerBatchID INTEGER,
  ConditionId INTEGER,
  DispositionId INTEGER,
  Inspected INTEGER NOT NULL DEFAULT 0 CHECK(Inspected IN (0,1)),
  Approved INTEGER NOT NULL DEFAULT 0 CHECK(Approved IN (0,1)),
  InspectionNotes TEXT,
  FOREIGN KEY (SalesReturnID) REFERENCES SalesReturn(SalesReturnID) ON DELETE CASCADE,
  FOREIGN KEY (ConditionId) REFERENCES SalesReturnConditionM(Id),
  FOREIGN KEY (DispositionId) REFERENCES SalesReturnDispositionM(Id),
  FOREIGN KEY (AllocationID) REFERENCES SoTyreStorageAllocation(Id),
  FOREIGN KEY (StorageManagerID) REFERENCES StorageManager(Id),
  FOREIGN KEY (StorageManagerBatchID) REFERENCES StorageManagerBatch(Id),
  FOREIGN KEY (SoTyreID) REFERENCES SoTyres(ID),
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (SoBatteryID) REFERENCES SoBatteries(ID),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id),
  FOREIGN KEY (BatteryAllocationID) REFERENCES SoBatteryStorageAllocation(Id),
  FOREIGN KEY (BatteryStorageManagerID) REFERENCES BatteryStorageManager(Id),
  FOREIGN KEY (BatteryStorageManagerBatchID) REFERENCES BatteryStorageManagerBatch(Id)
);

INSERT INTO SalesReturnLine_migrated (
  SalesReturnLineID, SalesReturnID, SoTyreID, TyreID, SoBatteryID, BatteryID,
  SerialNo, ReturnedQty, UnitPrice, Discount, LineAmount, ReturnReason,
  AllocationID, StorageManagerID, StorageManagerBatchID,
  BatteryAllocationID, BatteryStorageManagerID, BatteryStorageManagerBatchID,
  ConditionId, DispositionId, Inspected, Approved, InspectionNotes
)
SELECT
  SalesReturnLineID, SalesReturnID, SoTyreID, TyreID, SoBatteryID, BatteryID,
  SerialNo, ReturnedQty, UnitPrice, Discount, LineAmount, ReturnReason,
  AllocationID, StorageManagerID, StorageManagerBatchID,
  BatteryAllocationID, BatteryStorageManagerID, BatteryStorageManagerBatchID,
  ConditionId, DispositionId, Inspected, Approved, InspectionNotes
FROM SalesReturnLine;

CREATE TABLE SalesReturnStockMovement_migrated (
  MovementID INTEGER PRIMARY KEY AUTOINCREMENT,
  SalesReturnID INTEGER NOT NULL,
  SalesReturnLineID INTEGER NOT NULL,
  TyreID INTEGER,
  BatteryID INTEGER,
  StorageManagerID INTEGER,
  StorageManagerBatchID INTEGER,
  BatteryStorageManagerID INTEGER,
  BatteryStorageManagerBatchID INTEGER,
  Qty INTEGER NOT NULL CHECK(Qty > 0),
  MovementType TEXT NOT NULL CHECK(MovementType IN ('RECEIVE_SALEABLE','RECEIVE_QUARANTINE','MOVE_TO_SCRAP','MOVE_TO_SUPPLIER')),
  LocationType TEXT NOT NULL CHECK(LocationType IN ('SALEABLE','QUARANTINE','SCRAP','SUPPLIER_RETURN')),
  MovedBy INTEGER,
  MovedAt DATETIME DEFAULT (datetime('now','localtime')),
  Notes TEXT,
  FOREIGN KEY (SalesReturnID) REFERENCES SalesReturn(SalesReturnID),
  FOREIGN KEY (SalesReturnLineID) REFERENCES SalesReturnLine_migrated(SalesReturnLineID),
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id)
);

INSERT INTO SalesReturnStockMovement_migrated (
  MovementID, SalesReturnID, SalesReturnLineID, TyreID, BatteryID,
  StorageManagerID, StorageManagerBatchID,
  BatteryStorageManagerID, BatteryStorageManagerBatchID,
  Qty, MovementType, LocationType, MovedBy, MovedAt, Notes
)
SELECT
  MovementID, SalesReturnID, SalesReturnLineID, TyreID, BatteryID,
  StorageManagerID, StorageManagerBatchID,
  BatteryStorageManagerID, BatteryStorageManagerBatchID,
  Qty, MovementType, LocationType, MovedBy, MovedAt, Notes
FROM SalesReturnStockMovement;

CREATE TABLE WarrantyClaim_migrated (
  ClaimID INTEGER PRIMARY KEY AUTOINCREMENT,
  ClaimNo TEXT UNIQUE NOT NULL,
  SalesReturnID INTEGER NOT NULL,
  SalesReturnLineID INTEGER NOT NULL,
  SupplierID INTEGER,
  Status TEXT NOT NULL CHECK(Status IN ('SUBMITTED','APPROVED','REJECTED','SETTLED')) DEFAULT 'SUBMITTED',
  ClaimDate DATETIME DEFAULT (datetime('now','localtime')),
  SubmittedBy INTEGER,
  SupplierRefNo TEXT,
  SupplierCreditNoteNo TEXT,
  SettledDate DATETIME,
  SettledAmount REAL,
  Notes TEXT,
  FOREIGN KEY (SalesReturnID) REFERENCES SalesReturn(SalesReturnID),
  FOREIGN KEY (SalesReturnLineID) REFERENCES SalesReturnLine_migrated(SalesReturnLineID),
  FOREIGN KEY (SupplierID) REFERENCES SupplierM(SupplierID)
);

INSERT INTO WarrantyClaim_migrated (
  ClaimID, ClaimNo, SalesReturnID, SalesReturnLineID, SupplierID, Status,
  ClaimDate, SubmittedBy, SupplierRefNo, SupplierCreditNoteNo, SettledDate, SettledAmount, Notes
)
SELECT
  ClaimID, ClaimNo, SalesReturnID, SalesReturnLineID, SupplierID, Status,
  ClaimDate, SubmittedBy, SupplierRefNo, SupplierCreditNoteNo, SettledDate, SettledAmount, Notes
FROM WarrantyClaim;

DROP TABLE WarrantyClaim;
DROP TABLE SalesReturnStockMovement;
DROP TABLE SalesReturnLine;

ALTER TABLE SalesReturnLine_migrated RENAME TO SalesReturnLine;
ALTER TABLE SalesReturnStockMovement_migrated RENAME TO SalesReturnStockMovement;
ALTER TABLE WarrantyClaim_migrated RENAME TO WarrantyClaim;

CREATE INDEX IF NOT EXISTS idx_salesreturnline_return ON SalesReturnLine(SalesReturnID);
CREATE INDEX IF NOT EXISTS idx_salesreturnline_sotyre ON SalesReturnLine(SoTyreID);
CREATE INDEX IF NOT EXISTS idx_salesreturnline_allocation ON SalesReturnLine(AllocationID);
CREATE INDEX IF NOT EXISTS idx_salesreturnline_sobattery ON SalesReturnLine(SoBatteryID);
CREATE INDEX IF NOT EXISTS idx_salesreturnline_battery_allocation ON SalesReturnLine(BatteryAllocationID);

ALTER TABLE QuarantineStock ADD COLUMN BatteryID INTEGER REFERENCES BatteryM(Id);
ALTER TABLE QuarantineStock ADD COLUMN BatteryStorageManagerID INTEGER REFERENCES BatteryStorageManager(Id);
ALTER TABLE QuarantineStock ADD COLUMN BatteryStorageManagerBatchID INTEGER REFERENCES BatteryStorageManagerBatch(Id);

ALTER TABLE QuarantineMovement ADD COLUMN TargetBatteryStorageManagerID INTEGER REFERENCES BatteryStorageManager(Id);
ALTER TABLE QuarantineMovement ADD COLUMN TargetBatteryStorageManagerBatchID INTEGER REFERENCES BatteryStorageManagerBatch(Id);

DROP TABLE IF EXISTS QuarantineMovement_migrated;
DROP TABLE IF EXISTS QuarantineStock_migrated;

CREATE TABLE QuarantineStock_migrated (
  QuarantineID INTEGER PRIMARY KEY AUTOINCREMENT,
  SourceTypeId INTEGER NOT NULL,
  SourceId INTEGER NOT NULL,
  SourceLineId INTEGER,
  TyreID INTEGER,
  BatteryID INTEGER,
  StorageManagerID INTEGER,
  StorageManagerBatchID INTEGER,
  BatteryStorageManagerID INTEGER,
  BatteryStorageManagerBatchID INTEGER,
  SerialNo TEXT,
  Qty INTEGER NOT NULL CHECK(Qty > 0),
  UnitCost REAL DEFAULT 0,
  UnitPrice REAL DEFAULT 0,
  StatusId INTEGER NOT NULL,
  Reason TEXT,
  ReceivedBy INTEGER,
  ReceivedAt DATETIME DEFAULT (datetime('now','localtime')),
  ReleasedBy INTEGER,
  ReleasedAt DATETIME,
  ReleaseRef TEXT,
  Notes TEXT,
  FOREIGN KEY (SourceTypeId) REFERENCES QuarantineSourceM(Id),
  FOREIGN KEY (StatusId) REFERENCES QuarantineStatusM(Id),
  FOREIGN KEY (TyreID) REFERENCES TyreM(Id),
  FOREIGN KEY (BatteryID) REFERENCES BatteryM(Id),
  FOREIGN KEY (StorageManagerID) REFERENCES StorageManager(Id),
  FOREIGN KEY (StorageManagerBatchID) REFERENCES StorageManagerBatch(Id),
  FOREIGN KEY (BatteryStorageManagerID) REFERENCES BatteryStorageManager(Id),
  FOREIGN KEY (BatteryStorageManagerBatchID) REFERENCES BatteryStorageManagerBatch(Id)
);

INSERT INTO QuarantineStock_migrated (
  QuarantineID, SourceTypeId, SourceId, SourceLineId, TyreID, BatteryID,
  StorageManagerID, StorageManagerBatchID,
  BatteryStorageManagerID, BatteryStorageManagerBatchID,
  SerialNo, Qty, UnitCost, UnitPrice, StatusId, Reason,
  ReceivedBy, ReceivedAt, ReleasedBy, ReleasedAt, ReleaseRef, Notes
)
SELECT
  QuarantineID, SourceTypeId, SourceId, SourceLineId, TyreID, BatteryID,
  StorageManagerID, StorageManagerBatchID,
  BatteryStorageManagerID, BatteryStorageManagerBatchID,
  SerialNo, Qty, UnitCost, UnitPrice, StatusId, Reason,
  ReceivedBy, ReceivedAt, ReleasedBy, ReleasedAt, ReleaseRef, Notes
FROM QuarantineStock;

CREATE TABLE QuarantineMovement_migrated (
  MovementID INTEGER PRIMARY KEY AUTOINCREMENT,
  QuarantineID INTEGER NOT NULL,
  FromStatusId INTEGER,
  ToStatusId INTEGER,
  ActionId INTEGER NOT NULL,
  Qty INTEGER NOT NULL CHECK(Qty > 0),
  MovedBy INTEGER,
  MovedAt DATETIME DEFAULT (datetime('now','localtime')),
  Remarks TEXT,
  TargetStorageManagerID INTEGER,
  TargetStorageManagerBatchID INTEGER,
  TargetBatteryStorageManagerID INTEGER,
  TargetBatteryStorageManagerBatchID INTEGER,
  FOREIGN KEY (QuarantineID) REFERENCES QuarantineStock_migrated(QuarantineID),
  FOREIGN KEY (FromStatusId) REFERENCES QuarantineStatusM(Id),
  FOREIGN KEY (ToStatusId) REFERENCES QuarantineStatusM(Id),
  FOREIGN KEY (ActionId) REFERENCES QuarantineMovementActionM(Id),
  FOREIGN KEY (TargetStorageManagerID) REFERENCES StorageManager(Id),
  FOREIGN KEY (TargetStorageManagerBatchID) REFERENCES StorageManagerBatch(Id),
  FOREIGN KEY (TargetBatteryStorageManagerID) REFERENCES BatteryStorageManager(Id),
  FOREIGN KEY (TargetBatteryStorageManagerBatchID) REFERENCES BatteryStorageManagerBatch(Id)
);

INSERT INTO QuarantineMovement_migrated (
  MovementID, QuarantineID, FromStatusId, ToStatusId, ActionId, Qty, MovedBy,
  MovedAt, Remarks, TargetStorageManagerID, TargetStorageManagerBatchID,
  TargetBatteryStorageManagerID, TargetBatteryStorageManagerBatchID
)
SELECT
  MovementID, QuarantineID, FromStatusId, ToStatusId, ActionId, Qty, MovedBy,
  MovedAt, Remarks, TargetStorageManagerID, TargetStorageManagerBatchID,
  TargetBatteryStorageManagerID, TargetBatteryStorageManagerBatchID
FROM QuarantineMovement;

DROP TABLE QuarantineMovement;
DROP TABLE QuarantineStock;

ALTER TABLE QuarantineStock_migrated RENAME TO QuarantineStock;
ALTER TABLE QuarantineMovement_migrated RENAME TO QuarantineMovement;

CREATE INDEX IF NOT EXISTS idx_quarantine_source ON QuarantineStock (SourceTypeId, SourceId);
CREATE INDEX IF NOT EXISTS idx_quarantine_tyre ON QuarantineStock (TyreID);
CREATE INDEX IF NOT EXISTS idx_quarantine_battery ON QuarantineStock (BatteryID);
CREATE INDEX IF NOT EXISTS idx_quarantine_status ON QuarantineStock (StatusId);
CREATE INDEX IF NOT EXISTS idx_quarantinemove_qid ON QuarantineMovement (QuarantineID);

ALTER TABLE CreditNoteLineM ADD COLUMN BatteryID INTEGER REFERENCES BatteryM(Id);
ALTER TABLE CreditNoteLineM ADD COLUMN BatteryAllocationId INTEGER REFERENCES SoBatteryStorageAllocation(Id);
CREATE INDEX IF NOT EXISTS idx_credit_note_line_battery ON CreditNoteLineM (BatteryID);
