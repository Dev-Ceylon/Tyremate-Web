-- OPEX & CAPEX Management tables, indexes, and default category seeds

CREATE TABLE IF NOT EXISTS ExpenseCategory (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL,
  ExpenseType TEXT NOT NULL CHECK (ExpenseType IN ('OPEX', 'CAPEX')),
  Description TEXT,
  IsSystem INTEGER NOT NULL DEFAULT 0,
  IsActive INTEGER NOT NULL DEFAULT 1,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ExpenseEntry (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  ExpenseNo TEXT NOT NULL UNIQUE,
  ExpenseType TEXT NOT NULL CHECK (ExpenseType IN ('OPEX', 'CAPEX')),
  CategoryId INTEGER NOT NULL REFERENCES ExpenseCategory(Id),
  BranchId INTEGER REFERENCES BranchM(Id),
  ExpenseDate TEXT NOT NULL,
  Title TEXT NOT NULL,
  VendorName TEXT,
  InvoiceNo TEXT,
  Amount REAL NOT NULL CHECK (Amount > 0),
  PaymentMethod TEXT NOT NULL DEFAULT 'CASH' CHECK (PaymentMethod IN ('CASH', 'BANK_TRANSFER', 'CHEQUE', 'CARD')),
  BankDetailId INTEGER REFERENCES Bankdetails(ID),
  PaymentRef TEXT,
  Status TEXT NOT NULL DEFAULT 'PENDING' CHECK (Status IN ('PENDING', 'APPROVED', 'PAID', 'REJECTED', 'VOID')),
  PaidDate TEXT,
  Notes TEXT,
  IsRecurring INTEGER NOT NULL DEFAULT 0,
  RecurrenceInterval TEXT CHECK (RecurrenceInterval IS NULL OR RecurrenceInterval IN ('MONTHLY', 'QUARTERLY', 'YEARLY')),
  NextDueDate TEXT,
  AssetName TEXT,
  AssetTag TEXT,
  UsefulLifeMonths INTEGER,
  SalvageValue REAL NOT NULL DEFAULT 0,
  DepreciationMethod TEXT NOT NULL DEFAULT 'NONE' CHECK (DepreciationMethod IN ('NONE', 'STRAIGHT_LINE')),
  AssetStatus TEXT DEFAULT 'ACTIVE' CHECK (AssetStatus IS NULL OR AssetStatus IN ('ACTIVE', 'DISPOSED')),
  CreatedBy INTEGER,
  CreatedByName TEXT,
  ApprovedBy INTEGER,
  ApprovedByName TEXT,
  ApprovedAt TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_expense_entry_type_date ON ExpenseEntry (ExpenseType, ExpenseDate DESC);
CREATE INDEX IF NOT EXISTS idx_expense_entry_status ON ExpenseEntry (Status);
CREATE INDEX IF NOT EXISTS idx_expense_entry_category ON ExpenseEntry (CategoryId);
CREATE INDEX IF NOT EXISTS idx_expense_entry_branch ON ExpenseEntry (BranchId);

-- Default OPEX Categories
INSERT OR IGNORE INTO ExpenseCategory (Code, Name, ExpenseType, Description, IsSystem, IsActive) VALUES
  ('OPX-RENT', 'Rent & Lease', 'OPEX', 'Showroom, warehouse, and office rent', 1, 1),
  ('OPX-UTIL', 'Electricity & Water', 'OPEX', 'Utility bills and power backup fuel', 1, 1),
  ('OPX-SAL', 'Staff Salaries & Wages', 'OPEX', 'Payroll, allowances, and commissions', 1, 1),
  ('OPX-TRANS', 'Fuel & Delivery Transport', 'OPEX', 'Vehicle fuel, courier, and delivery logistics', 1, 1),
  ('OPX-MAINT', 'Workshop Maintenance', 'OPEX', 'Equipment servicing, consumables, and repairs', 1, 1),
  ('OPX-MKT', 'Marketing & Advertising', 'OPEX', 'Promotions, signage, and digital ads', 1, 1),
  ('OPX-INS', 'Insurance & Licenses', 'OPEX', 'Business insurance, permits, and registrations', 1, 1),
  ('OPX-BANK', 'Bank & Finance Charges', 'OPEX', 'Bank fees, card merchant charges, and interest', 1, 1),
  ('OPX-OFF', 'Office & Admin Supplies', 'OPEX', 'Stationery, printing, internet, and phone', 1, 1),
  ('OPX-OTHER', 'Other Operating Expense', 'OPEX', 'Miscellaneous day-to-day operating costs', 1, 1);

-- Default CAPEX Categories
INSERT OR IGNORE INTO ExpenseCategory (Code, Name, ExpenseType, Description, IsSystem, IsActive) VALUES
  ('CPX-TYRE-EQ', 'Tyre Changers & Balancers', 'CAPEX', 'Tyre changing and wheel balancing machines', 1, 1),
  ('CPX-ALIGN', 'Alignment & Diagnostic Equipment', 'CAPEX', 'Wheel alignment and battery diagnostic systems', 1, 1),
  ('CPX-LIFT', 'Lifts & Air Compressors', 'CAPEX', 'Hydraulic lifts, jacks, and air compressors', 1, 1),
  ('CPX-VEH', 'Delivery Vehicles', 'CAPEX', 'Trucks, vans, and service vehicles', 1, 1),
  ('CPX-IT', 'Computers & POS Hardware', 'CAPEX', 'POS terminals, servers, printers, and CCTV', 1, 1),
  ('CPX-RACK', 'Warehouse Racking & Storage', 'CAPEX', 'Heavy-duty tyre racks and shelving', 1, 1),
  ('CPX-BLDG', 'Building & Showroom Renovations', 'CAPEX', 'Permanent bay, floor, and showroom upgrades', 1, 1),
  ('CPX-FURN', 'Furniture & Fixtures', 'CAPEX', 'Office desks, counters, and customer seating', 1, 1),
  ('CPX-OTHER', 'Other Capital Expenditure', 'CAPEX', 'Other long-term fixed asset acquisitions', 1, 1);
