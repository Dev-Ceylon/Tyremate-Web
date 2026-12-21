-- Phase 4: Unified Sales Orders (SOItems & SOItemStorageAllocation)

CREATE TABLE IF NOT EXISTS SOItems (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  SOId INTEGER NOT NULL,
  ProductId INTEGER NOT NULL,
  ProductTypeId INTEGER NOT NULL,
  Quantity INTEGER NOT NULL DEFAULT 1 CHECK (Quantity > 0),
  DeliveredQuantity INTEGER NOT NULL DEFAULT 0 CHECK (DeliveredQuantity >= 0),
  UnitPrice REAL NOT NULL DEFAULT 0 CHECK (UnitPrice >= 0),
  DiscountPercent REAL NOT NULL DEFAULT 0 CHECK (DiscountPercent >= 0 AND DiscountPercent <= 100),
  LineTotal REAL NOT NULL DEFAULT 0 CHECK (LineTotal >= 0),
  FulfillmentSource TEXT NOT NULL DEFAULT 'STOCK' CHECK (FulfillmentSource IN ('STOCK', 'PO', 'MIXED')),
  Notes TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (SOId) REFERENCES SO(SoID) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id)
);

CREATE TABLE IF NOT EXISTS SOItemStorageAllocation (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  SOItemId INTEGER NOT NULL,
  ProductStorageId INTEGER NOT NULL,
  BatchId INTEGER,
  AllocatedQty INTEGER NOT NULL DEFAULT 0 CHECK (AllocatedQty >= 0),
  DeliveredQty INTEGER NOT NULL DEFAULT 0 CHECK (DeliveredQty >= 0),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (SOItemId) REFERENCES SOItems(Id) ON DELETE CASCADE,
  FOREIGN KEY (ProductStorageId) REFERENCES ProductStorage(Id),
  FOREIGN KEY (BatchId) REFERENCES ProductStorageBatch(Id)
);

CREATE INDEX IF NOT EXISTS idx_so_items_so_id ON SOItems (SOId);
CREATE INDEX IF NOT EXISTS idx_so_items_product_id ON SOItems (ProductId);
CREATE INDEX IF NOT EXISTS idx_so_items_type_id ON SOItems (ProductTypeId);
CREATE INDEX IF NOT EXISTS idx_so_item_alloc_item_id ON SOItemStorageAllocation (SOItemId);
CREATE INDEX IF NOT EXISTS idx_so_item_alloc_storage_id ON SOItemStorageAllocation (ProductStorageId);
