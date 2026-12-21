CREATE TABLE IF NOT EXISTS ProductTypeM (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL,
  Description TEXT,
  IsSystem INTEGER NOT NULL DEFAULT 0 CHECK (IsSystem IN (0, 1)),
  TrackStock INTEGER NOT NULL DEFAULT 1 CHECK (TrackStock IN (0, 1)),
  TrackBatch INTEGER NOT NULL DEFAULT 0 CHECK (TrackBatch IN (0, 1)),
  TrackExpiry INTEGER NOT NULL DEFAULT 0 CHECK (TrackExpiry IN (0, 1)),
  TrackWarranty INTEGER NOT NULL DEFAULT 0 CHECK (TrackWarranty IN (0, 1)),
  TrackRecharge INTEGER NOT NULL DEFAULT 0 CHECK (TrackRecharge IN (0, 1)),
  SupportsDag INTEGER NOT NULL DEFAULT 0 CHECK (SupportsDag IN (0, 1)),
  AllowDiscount INTEGER NOT NULL DEFAULT 1 CHECK (AllowDiscount IN (0, 1)),
  DefaultUnit TEXT NOT NULL DEFAULT 'Unit',
  AttributeSchemaJson TEXT NOT NULL DEFAULT '[]',
  IsActive INTEGER NOT NULL DEFAULT 1 CHECK (IsActive IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ProductM (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ProductTypeId INTEGER NOT NULL,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL,
  Brand TEXT,
  Model TEXT,
  Unit TEXT NOT NULL DEFAULT 'Unit',
  UnitPrice REAL NOT NULL DEFAULT 0,
  CostPrice REAL NOT NULL DEFAULT 0,
  MrpWithoutVat REAL NOT NULL DEFAULT 0,
  MrpWithVat REAL NOT NULL DEFAULT 0,
  MaxDiscountPercent REAL NOT NULL DEFAULT 0,
  ReorderLevel INTEGER NOT NULL DEFAULT 0,
  WarrantyMonths INTEGER NOT NULL DEFAULT 0,
  AttributesJson TEXT NOT NULL DEFAULT '{}',
  SearchText TEXT NOT NULL DEFAULT '',
  IsActive INTEGER NOT NULL DEFAULT 1 CHECK (IsActive IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id)
);

CREATE TABLE IF NOT EXISTS ProductSupplier (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ProductId INTEGER NOT NULL,
  SupplierId INTEGER NOT NULL,
  SupplierSku TEXT,
  LastCostPrice REAL NOT NULL DEFAULT 0,
  IsPreferred INTEGER NOT NULL DEFAULT 0 CHECK (IsPreferred IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id) ON DELETE CASCADE,
  FOREIGN KEY (SupplierId) REFERENCES SupplierM(SupplierID) ON DELETE CASCADE,
  UNIQUE (ProductId, SupplierId)
);

CREATE INDEX IF NOT EXISTS idx_product_type_id ON ProductM (ProductTypeId);
CREATE INDEX IF NOT EXISTS idx_product_code ON ProductM (Code);
CREATE INDEX IF NOT EXISTS idx_product_search ON ProductM (SearchText);
CREATE INDEX IF NOT EXISTS idx_product_active_type ON ProductM (IsActive, ProductTypeId);
CREATE INDEX IF NOT EXISTS idx_product_supplier_product ON ProductSupplier (ProductId);
CREATE INDEX IF NOT EXISTS idx_product_supplier_supplier ON ProductSupplier (SupplierId);
