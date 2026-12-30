-- HR Designation Master (seeded with non-admin roles + Cashier, excluding Admin & Super Admin)

CREATE TABLE IF NOT EXISTS HRDesignationM (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL UNIQUE,
  Description TEXT,
  IsActive INTEGER NOT NULL DEFAULT 1 CHECK (IsActive IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

ALTER TABLE HREmployee ADD COLUMN DesignationId INTEGER REFERENCES HRDesignationM(Id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_hr_employee_designation ON HREmployee(DesignationId);
CREATE INDEX IF NOT EXISTS idx_hr_designation_active ON HRDesignationM(IsActive, Name);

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
