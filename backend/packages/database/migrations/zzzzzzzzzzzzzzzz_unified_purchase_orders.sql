-- Phase 5: Unified Purchase Orders (POItems, POItemSuppliers, POItemAllocations, POItemBatches)

CREATE TABLE IF NOT EXISTS POItems (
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

CREATE TABLE IF NOT EXISTS POItemSuppliers (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  POItemId INTEGER NOT NULL,
  SupplierId INTEGER NOT NULL,
  Qty INTEGER NOT NULL DEFAULT 1 CHECK (Qty > 0),
  UnitCost REAL,
  IsApproved INTEGER CHECK (IsApproved IN (0, 1)),
  ExpectedDeliveryDate TEXT,
  ActualDeliveryDate TEXT,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (POItemId) REFERENCES POItems(Id) ON DELETE CASCADE,
  FOREIGN KEY (SupplierId) REFERENCES SupplierM(SupplierID)
);

CREATE TABLE IF NOT EXISTS POItemAllocations (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  POId INTEGER NOT NULL,
  POItemId INTEGER NOT NULL,
  LocationId INTEGER NOT NULL,
  FOREIGN KEY (POId) REFERENCES PO(ID) ON DELETE CASCADE,
  FOREIGN KEY (POItemId) REFERENCES POItems(Id) ON DELETE CASCADE,
  FOREIGN KEY (LocationId) REFERENCES StorageLocationM(Id),
  UNIQUE (POId, POItemId)
);

CREATE TABLE IF NOT EXISTS POItemBatches (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  POItemId INTEGER NOT NULL,
  BatchCode TEXT,
  DotOrSerial TEXT,
  ManufactureDate TEXT,
  ExpiryDate TEXT,
  Qty INTEGER NOT NULL CHECK (Qty > 0),
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (POItemId) REFERENCES POItems(Id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_po_items_po_id ON POItems (POId);
CREATE INDEX IF NOT EXISTS idx_po_items_product_id ON POItems (ProductId);
CREATE INDEX IF NOT EXISTS idx_po_items_type_id ON POItems (ProductTypeId);
CREATE INDEX IF NOT EXISTS idx_po_item_suppliers_item_id ON POItemSuppliers (POItemId);
CREATE INDEX IF NOT EXISTS idx_po_item_suppliers_supplier_id ON POItemSuppliers (SupplierId, IsApproved);
CREATE INDEX IF NOT EXISTS idx_po_item_allocations_po_item ON POItemAllocations (POId, POItemId);
CREATE INDEX IF NOT EXISTS idx_po_item_batches_item_id ON POItemBatches (POItemId);

-- Unified Storage & Stock Operations column extensions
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

-- Unified Product support on SOPolicyViolation
ALTER TABLE SOPolicyViolation ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
CREATE INDEX IF NOT EXISTS idx_so_policy_violation_product ON SOPolicyViolation (ProductId);

-- Unified Sales Order lines on SODeliveryLine & InvoiceLine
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

-- Unified Purchase Orders & GRN line extensions
ALTER TABLE POGoodsReceiptLines ADD COLUMN POItemId INTEGER REFERENCES POItems(Id);
ALTER TABLE POGoodsReceiptLines ADD COLUMN POItemSupplierId INTEGER REFERENCES POItemSuppliers(Id);
ALTER TABLE POGoodsReceiptLines ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);

ALTER TABLE POGoodsReceiptBatches ADD COLUMN DotOrSerial TEXT;
ALTER TABLE POGoodsReceiptBatches ADD COLUMN ManufactureDate TEXT;
ALTER TABLE POGoodsReceiptBatches ADD COLUMN ExpiryDate TEXT;

CREATE INDEX IF NOT EXISTS idx_po_grn_lines_po_item ON POGoodsReceiptLines (POItemId, GoodsReceiptID);
CREATE INDEX IF NOT EXISTS idx_po_grn_lines_po_item_supplier ON POGoodsReceiptLines (POItemSupplierId, GoodsReceiptID);
CREATE INDEX IF NOT EXISTS idx_po_grn_lines_product ON POGoodsReceiptLines (ProductId);

-- Unified Sales Returns & DAG Product extensions
ALTER TABLE SalesReturnLine ADD COLUMN SOItemId INTEGER REFERENCES SOItems(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductStorageId INTEGER REFERENCES ProductStorage(Id);
ALTER TABLE SalesReturnLine ADD COLUMN ProductBatchId INTEGER REFERENCES ProductStorageBatch(Id);

CREATE INDEX IF NOT EXISTS idx_sales_return_line_so_item ON SalesReturnLine (SOItemId);
CREATE INDEX IF NOT EXISTS idx_sales_return_line_product ON SalesReturnLine (ProductId);

ALTER TABLE DAGTyres ADD COLUMN ProductId INTEGER REFERENCES ProductM(Id);
CREATE INDEX IF NOT EXISTS idx_dag_tyres_product_id ON DAGTyres (ProductId);
