-- Inter-Branch Stock Transfers (STN) & Audited Stock Adjustments (Tyres & Batteries)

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
