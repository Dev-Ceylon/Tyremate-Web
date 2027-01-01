-- Align SupplierM with Unified Products (ProductTypeM)
-- Adds additive ProductTypeId FK + index and backfills existing tyre/battery suppliers.

ALTER TABLE SupplierM ADD COLUMN ProductTypeId INTEGER REFERENCES ProductTypeM(Id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_supplier_product_type ON SupplierM(ProductTypeId);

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
