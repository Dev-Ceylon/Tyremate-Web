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
