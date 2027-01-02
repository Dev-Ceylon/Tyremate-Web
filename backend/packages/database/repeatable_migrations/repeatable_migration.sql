-- Repeatable update for HR Designation Master & employee DesignationId backfill.
-- Ensures all non-admin roles + Cashier exist in HRDesignationM and links
-- existing HREmployee rows to their matching HRDesignationM record.

INSERT OR IGNORE INTO HRDesignationM (Code, Name, Description, IsActive)
VALUES
  ('MGR', 'Manager', 'Operational access', 1),
  ('CASH', 'Cashier', 'Point of sale access', 1),
  ('SREP', 'SalesRep', 'Sales representative access', 1);

INSERT OR IGNORE INTO HRDesignationM (Code, Name, Description, IsActive)
SELECT
  UPPER(REPLACE(TRIM(roleName), ' ', '_')),
  TRIM(roleName),
  description,
  1
FROM roles
WHERE roleId NOT IN (0, 1)
  AND LOWER(TRIM(roleName)) NOT IN ('admin', 'super admin')
  AND TRIM(roleName) <> '';

UPDATE HREmployee
SET DesignationId = (
  SELECT d.Id
  FROM HRDesignationM d
  WHERE LOWER(TRIM(d.Name)) = LOWER(TRIM(HREmployee.Designation))
  LIMIT 1
)
WHERE DesignationId IS NULL
  AND Designation IS NOT NULL
  AND TRIM(Designation) <> '';

-- Backfill SupplierM.ProductTypeId for legacy tyre/battery suppliers
UPDATE SupplierM
SET ProductTypeId = (
  SELECT pt.Id FROM ProductTypeM pt WHERE pt.Code = 'TYRE' LIMIT 1
)
WHERE ProductTypeId IS NULL
  AND SupplierTypeID IN (SELECT st.Id FROM SupplierTypeM st WHERE st.TypeCode = 'tyr');

UPDATE SupplierM
SET ProductTypeId = (
  SELECT pt.Id FROM ProductTypeM pt WHERE pt.Code = 'BATTERY' LIMIT 1
)
WHERE ProductTypeId IS NULL
  AND SupplierTypeID IN (SELECT st.Id FROM SupplierTypeM st WHERE st.TypeCode = 'bat');

-- POS Register payment types & default 80mm thermal receipt template
INSERT OR IGNORE INTO PaymentTypeM (PaymentTypeCode, PaymentTypeName)
VALUES
  ('card', 'Card'),
  ('wlt', 'Wallet');

INSERT OR IGNORE INTO PosReceiptTemplate (
  Id, PaperWidthMm, HeaderTitle, SubHeader, FooterText,
  ShowLogo, ShowTaxBreakdown, ShowBarcode, ShowCashier, ShowCustomer
)
VALUES (
  1, 80, 'TyreMate', 'Thank you for your business!', 'Goods sold are subject to standard warranty terms.',
  1, 1, 1, 1, 1
);
