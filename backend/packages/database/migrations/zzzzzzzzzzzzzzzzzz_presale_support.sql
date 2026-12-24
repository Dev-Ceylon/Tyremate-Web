-- Dedicated tables for the Pre Sale feature (separate from Inquiry tables).

CREATE TABLE IF NOT EXISTS PreSale (
  PreSaleID INTEGER PRIMARY KEY AUTOINCREMENT,
  Date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Category TEXT NOT NULL DEFAULT 'unified',
  CustomerID INTEGER,
  IsAdminApproved INTEGER NOT NULL DEFAULT 0 CHECK (IsAdminApproved IN (0, 1)),
  Notes TEXT,
  ConvertedSOID INTEGER,
  IsCompleted INTEGER NOT NULL DEFAULT 0 CHECK (IsCompleted IN (0, 1)),
  SalesRepID INTEGER,
  FOREIGN KEY (CustomerID) REFERENCES CustomerM(CustomerID),
  FOREIGN KEY (ConvertedSOID) REFERENCES SO(SoID),
  FOREIGN KEY (SalesRepID) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_presale_sales_rep ON PreSale(SalesRepID);
CREATE INDEX IF NOT EXISTS idx_presale_completed ON PreSale(IsCompleted);

CREATE TABLE IF NOT EXISTS PreSaleWalkinLink (
  PreSaleID INTEGER NOT NULL UNIQUE,
  WalkinCustomerID INTEGER NOT NULL,
  PRIMARY KEY (PreSaleID, WalkinCustomerID),
  FOREIGN KEY (PreSaleID) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (WalkinCustomerID) REFERENCES WalkinCustomer(ID) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_presale_walkin_link_wc ON PreSaleWalkinLink(WalkinCustomerID);

CREATE TABLE IF NOT EXISTS PreSaleItems (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  PreSaleId INTEGER NOT NULL,
  ProductId INTEGER NOT NULL,
  ProductTypeId INTEGER NOT NULL,
  Quantity INTEGER NOT NULL DEFAULT 1 CHECK (Quantity > 0),
  UnitPrice REAL NOT NULL DEFAULT 0 CHECK (UnitPrice >= 0),
  DiscountPercent REAL NOT NULL DEFAULT 0 CHECK (DiscountPercent >= 0 AND DiscountPercent <= 100),
  LineTotal REAL NOT NULL DEFAULT 0 CHECK (LineTotal >= 0),
  Notes TEXT,
  AttributesSnapshotJson TEXT NOT NULL DEFAULT '{}',
  IsAdminApproved INTEGER NOT NULL DEFAULT 0 CHECK (IsAdminApproved IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (PreSaleId) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id)
);

CREATE INDEX IF NOT EXISTS idx_presale_items_presale_id ON PreSaleItems(PreSaleId);
CREATE INDEX IF NOT EXISTS idx_presale_items_product_id ON PreSaleItems(ProductId);
CREATE INDEX IF NOT EXISTS idx_presale_items_type_id ON PreSaleItems(ProductTypeId);

CREATE TABLE IF NOT EXISTS PreSaleReminder (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PreSaleID INTEGER NOT NULL,
  ReminderID INTEGER NOT NULL,
  ReminderDate TEXT NOT NULL,
  ReminderNote TEXT,
  IsDone INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (PreSaleID) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (ReminderID) REFERENCES Reminders(ID)
);

CREATE INDEX IF NOT EXISTS idx_presale_reminder_presale ON PreSaleReminder(PreSaleID);

CREATE TABLE IF NOT EXISTS PreSalePayments (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PreSaleID INTEGER NOT NULL,
  PaymentID INTEGER NOT NULL,
  IsAdvance INTEGER NOT NULL DEFAULT 0,
  CreatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (PreSaleID) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (PaymentID) REFERENCES Payments(ID),
  UNIQUE (PreSaleID, PaymentID)
);

CREATE INDEX IF NOT EXISTS idx_presale_payments_presale ON PreSalePayments(PreSaleID);

CREATE TABLE IF NOT EXISTS PreSaleSO (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PreSaleID INTEGER NOT NULL,
  SOID INTEGER NOT NULL,
  CreatedBy TEXT,
  createdDate DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (PreSaleID) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (SOID) REFERENCES SO(SoID) ON DELETE CASCADE,
  UNIQUE (PreSaleID, SOID)
);

CREATE INDEX IF NOT EXISTS idx_presale_so_presale ON PreSaleSO(PreSaleID);
CREATE INDEX IF NOT EXISTS idx_presale_so_so ON PreSaleSO(SOID);

CREATE TABLE IF NOT EXISTS PreSalePO (
  ID INTEGER PRIMARY KEY AUTOINCREMENT,
  PreSaleID INTEGER NOT NULL,
  POID INTEGER NOT NULL,
  CreatedBy TEXT,
  createdDate DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (PreSaleID) REFERENCES PreSale(PreSaleID) ON DELETE CASCADE,
  FOREIGN KEY (POID) REFERENCES PO(ID) ON DELETE CASCADE,
  UNIQUE (PreSaleID, POID)
);

CREATE INDEX IF NOT EXISTS idx_presale_po_presale ON PreSalePO(PreSaleID);
CREATE INDEX IF NOT EXISTS idx_presale_po_po ON PreSalePO(POID);

ALTER TABLE SOPolicyViolation ADD COLUMN PreSaleID INTEGER;
ALTER TABLE SOPolicyViolation ADD COLUMN PreSaleItemID INTEGER;
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_presale ON SOPolicyViolation(PreSaleID);

-- Real-time sync triggers for PreSale & PreSaleItems
CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_insert
AFTER INSERT ON PreSale
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.PreSaleID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_update
AFTER UPDATE ON PreSale
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.PreSaleID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_delete
AFTER DELETE ON PreSale
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.PreSaleID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_items_insert
AFTER INSERT ON PreSaleItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.PreSaleId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_items_update
AFTER UPDATE ON PreSaleItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.PreSaleId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_presale_items_delete
AFTER DELETE ON PreSaleItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.PreSaleId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;
