-- Phase 3: Unified Inquiries (InquiryItems)

CREATE TABLE IF NOT EXISTS InquiryItems (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  InquiryId INTEGER NOT NULL,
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
  FOREIGN KEY (InquiryId) REFERENCES Inquiry(InquiryID) ON DELETE CASCADE,
  FOREIGN KEY (ProductId) REFERENCES ProductM(Id),
  FOREIGN KEY (ProductTypeId) REFERENCES ProductTypeM(Id)
);

CREATE INDEX IF NOT EXISTS idx_inquiry_items_inquiry_id ON InquiryItems (InquiryId);
CREATE INDEX IF NOT EXISTS idx_inquiry_items_product_id ON InquiryItems (ProductId);
CREATE INDEX IF NOT EXISTS idx_inquiry_items_type_id ON InquiryItems (ProductTypeId);
