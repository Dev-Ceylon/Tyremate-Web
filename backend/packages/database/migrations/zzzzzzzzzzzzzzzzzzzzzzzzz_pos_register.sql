-- Fast POS Register, Barcodes, Held Carts, Split Tenders & Thermal Receipt Template

ALTER TABLE ProductM ADD COLUMN Barcode TEXT;
ALTER TABLE ProductM ADD COLUMN IsFavorite INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_barcode
  ON ProductM(Barcode)
  WHERE Barcode IS NOT NULL AND Barcode != '';

CREATE INDEX IF NOT EXISTS idx_product_favorite
  ON ProductM(IsFavorite, IsActive);

CREATE TABLE IF NOT EXISTS PosHeldCart (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  BranchId INTEGER,
  LocationId INTEGER,
  CashierUserId INTEGER,
  CustomerId INTEGER,
  Label TEXT,
  CartJson TEXT NOT NULL,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pos_held_cart_branch
  ON PosHeldCart(BranchId, UpdatedAt DESC);

CREATE TABLE IF NOT EXISTS PosSaleTender (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  SoId INTEGER NOT NULL,
  PaymentTypeCode TEXT NOT NULL,
  Amount REAL NOT NULL,
  AmountTendered REAL NOT NULL,
  ChangeGiven REAL NOT NULL DEFAULT 0,
  Reference TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pos_sale_tender_so
  ON PosSaleTender(SoId);

CREATE TABLE IF NOT EXISTS PosReceiptTemplate (
  Id INTEGER PRIMARY KEY CHECK (Id = 1),
  PaperWidthMm INTEGER NOT NULL DEFAULT 80,
  HeaderTitle TEXT,
  SubHeader TEXT,
  FooterText TEXT,
  ShowLogo INTEGER NOT NULL DEFAULT 1,
  ShowTaxBreakdown INTEGER NOT NULL DEFAULT 1,
  ShowBarcode INTEGER NOT NULL DEFAULT 1,
  ShowCashier INTEGER NOT NULL DEFAULT 1,
  ShowCustomer INTEGER NOT NULL DEFAULT 1,
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedBy TEXT
);
