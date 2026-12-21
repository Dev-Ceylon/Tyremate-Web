-- Phase 2: Unified Storage, Locations, Batches & Stock Operations

CREATE TABLE IF NOT EXISTS ProductStorage (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ProductId INTEGER NOT NULL,
  LocationId INTEGER NOT NULL,
  BranchId INTEGER NOT NULL,
  Quantity INTEGER NOT NULL DEFAULT 0 CHECK (Quantity >= 0),
  ReservedQuantity INTEGER NOT NULL DEFAULT 0 CHECK (ReservedQuantity >= 0),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (LocationId) REFERENCES StorageLocationM(Id),
  FOREIGN KEY (BranchId) REFERENCES BranchM(Id),
  UNIQUE (ProductId, LocationId)
);

CREATE TABLE IF NOT EXISTS ProductStorageBatch (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ProductStorageId INTEGER NOT NULL,
  ProductId INTEGER NOT NULL,
  LocationId INTEGER NOT NULL,
  BatchCode TEXT,
  DotOrSerial TEXT,
  ManufactureDate TEXT,
  ExpiryDate TEXT,
  LastRechargedDate TEXT,
  Quantity INTEGER NOT NULL DEFAULT 0 CHECK (Quantity >= 0),
  UnitCost REAL NOT NULL DEFAULT 0 CHECK (UnitCost >= 0),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ProductStorageId) REFERENCES ProductStorage(Id) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (LocationId) REFERENCES StorageLocationM(Id)
);

CREATE INDEX IF NOT EXISTS idx_product_storage_prod_loc ON ProductStorage (ProductId, LocationId);
CREATE INDEX IF NOT EXISTS idx_product_storage_branch ON ProductStorage (BranchId, ProductId);
CREATE INDEX IF NOT EXISTS idx_product_batch_storage ON ProductStorageBatch (ProductStorageId, Quantity);
CREATE INDEX IF NOT EXISTS idx_product_batch_prod_loc ON ProductStorageBatch (ProductId, LocationId);
CREATE INDEX IF NOT EXISTS idx_product_batch_expiry ON ProductStorageBatch (ExpiryDate);
CREATE INDEX IF NOT EXISTS idx_product_batch_recharge ON ProductStorageBatch (LastRechargedDate);
CREATE INDEX IF NOT EXISTS idx_product_batch_code ON ProductStorageBatch (BatchCode);

CREATE TABLE IF NOT EXISTS ProductLifecycleReminder (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ProductStorageBatchId INTEGER NOT NULL,
  ProductId INTEGER NOT NULL,
  ProductTypeId INTEGER NOT NULL,
  LocationId INTEGER,
  ReminderId INTEGER NOT NULL,
  ReminderKind TEXT NOT NULL CHECK (ReminderKind IN ('EXPIRY', 'RECHARGE', 'WARRANTY')),
  DueDate TEXT,
  IsDone INTEGER NOT NULL DEFAULT 0 CHECK (IsDone IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ProductStorageBatchId) REFERENCES ProductStorageBatch(Id) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id),
  FOREIGN KEY (LocationId) REFERENCES StorageLocationM(Id),
  FOREIGN KEY (ReminderId) REFERENCES Reminders(ID)
);

CREATE INDEX IF NOT EXISTS idx_product_lifecycle_batch_kind ON ProductLifecycleReminder (ProductStorageBatchId, ReminderKind, IsDone);
CREATE INDEX IF NOT EXISTS idx_product_lifecycle_reminder ON ProductLifecycleReminder (ReminderId);
