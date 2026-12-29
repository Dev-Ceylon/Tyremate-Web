-- People & HR (Non-Payroll) Module
-- Employee directory, departments, daily attendance, leave management,
-- encrypted document vault, and employee lifecycle timeline.

CREATE TABLE IF NOT EXISTS HRDepartmentM (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL,
  Description TEXT,
  IsActive INTEGER NOT NULL DEFAULT 1 CHECK (IsActive IN (0, 1)),
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS HREmployee (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  EmployeeCode TEXT NOT NULL UNIQUE,
  UserId INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  FullName TEXT NOT NULL,
  NicOrIdNo TEXT,
  DateOfBirth TEXT,
  Gender TEXT,
  Phone TEXT,
  SecondaryPhone TEXT,
  Email TEXT,
  Address TEXT,
  EmergencyContactName TEXT,
  EmergencyContactPhone TEXT,
  BranchId INTEGER REFERENCES BranchM(Id),
  DepartmentId INTEGER REFERENCES HRDepartmentM(Id),
  Designation TEXT,
  EmploymentType TEXT NOT NULL DEFAULT 'FULL_TIME' CHECK (EmploymentType IN ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'PROBATION', 'INTERN')),
  Status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (Status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'RESIGNED', 'TERMINATED')),
  JoinDate TEXT NOT NULL,
  ProbationEndDate TEXT,
  ConfirmationDate TEXT,
  ExitDate TEXT,
  ExitReason TEXT,
  ReportingManagerId INTEGER REFERENCES HREmployee(Id),
  Notes TEXT,
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS HRAttendance (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  EmployeeId INTEGER NOT NULL REFERENCES HREmployee(Id) ON DELETE CASCADE,
  BranchId INTEGER REFERENCES BranchM(Id),
  AttendanceDate TEXT NOT NULL,
  Status TEXT NOT NULL DEFAULT 'PRESENT' CHECK (Status IN ('PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'ON_LEAVE', 'HOLIDAY')),
  CheckInTime TEXT,
  CheckOutTime TEXT,
  Notes TEXT,
  MarkedBy TEXT,
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (EmployeeId, AttendanceDate)
);

CREATE TABLE IF NOT EXISTS HRLeaveTypeM (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  Code TEXT NOT NULL UNIQUE,
  Name TEXT NOT NULL,
  DefaultAnnualDays REAL NOT NULL DEFAULT 0 CHECK (DefaultAnnualDays >= 0),
  RequiresDocument INTEGER NOT NULL DEFAULT 0 CHECK (RequiresDocument IN (0, 1)),
  IsPaid INTEGER NOT NULL DEFAULT 1 CHECK (IsPaid IN (0, 1)),
  IsActive INTEGER NOT NULL DEFAULT 1 CHECK (IsActive IN (0, 1))
);

CREATE TABLE IF NOT EXISTS HRLeaveBalance (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  EmployeeId INTEGER NOT NULL REFERENCES HREmployee(Id) ON DELETE CASCADE,
  LeaveTypeId INTEGER NOT NULL REFERENCES HRLeaveTypeM(Id),
  Year INTEGER NOT NULL,
  AllocatedDays REAL NOT NULL DEFAULT 0 CHECK (AllocatedDays >= 0),
  UsedDays REAL NOT NULL DEFAULT 0 CHECK (UsedDays >= 0),
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  UNIQUE (EmployeeId, LeaveTypeId, Year)
);

CREATE TABLE IF NOT EXISTS HRLeaveRequest (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  RequestNo TEXT NOT NULL UNIQUE,
  EmployeeId INTEGER NOT NULL REFERENCES HREmployee(Id) ON DELETE CASCADE,
  LeaveTypeId INTEGER NOT NULL REFERENCES HRLeaveTypeM(Id),
  FromDate TEXT NOT NULL,
  ToDate TEXT NOT NULL,
  Days REAL NOT NULL CHECK (Days > 0),
  IsHalfDay INTEGER NOT NULL DEFAULT 0 CHECK (IsHalfDay IN (0, 1)),
  Reason TEXT NOT NULL,
  Status TEXT NOT NULL DEFAULT 'PENDING' CHECK (Status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  ReviewedBy TEXT,
  ReviewedAt TEXT,
  ReviewNote TEXT,
  CreatedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS HREmployeeDocument (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  EmployeeId INTEGER NOT NULL REFERENCES HREmployee(Id) ON DELETE CASCADE,
  DocType TEXT NOT NULL CHECK (DocType IN ('NIC', 'APPOINTMENT', 'LICENSE', 'CERTIFICATE', 'MEDICAL', 'OTHER')),
  Title TEXT NOT NULL,
  FilePath TEXT NOT NULL,
  FileEncIV TEXT NOT NULL,
  FileEncAuthTag TEXT NOT NULL,
  FileEncKey TEXT NOT NULL,
  OriginalFileName TEXT,
  ExpiryDate TEXT,
  UploadedBy TEXT,
  UploadedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS HREmployeeEvent (
  Id INTEGER PRIMARY KEY AUTOINCREMENT,
  EmployeeId INTEGER NOT NULL REFERENCES HREmployee(Id) ON DELETE CASCADE,
  EventType TEXT NOT NULL CHECK (EventType IN ('JOINED', 'CONFIRMED', 'PROMOTION', 'BRANCH_TRANSFER', 'WARNING', 'COMMENDATION', 'EXIT', 'NOTE')),
  EventDate TEXT NOT NULL,
  Title TEXT NOT NULL,
  Details TEXT,
  RecordedBy TEXT,
  CreatedAt TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TABLE IF NOT EXISTS HRDocumentCounter (
  DocType TEXT NOT NULL,
  Year INTEGER NOT NULL,
  LastNumber INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (DocType, Year)
);

-- Indexes for fast filtered queries and joins
CREATE INDEX IF NOT EXISTS idx_hr_employee_branch_status ON HREmployee (BranchId, Status);
CREATE INDEX IF NOT EXISTS idx_hr_employee_dept ON HREmployee (DepartmentId);
CREATE INDEX IF NOT EXISTS idx_hr_employee_probation ON HREmployee (Status, ProbationEndDate);
CREATE INDEX IF NOT EXISTS idx_hr_attendance_date_branch ON HRAttendance (AttendanceDate, BranchId);
CREATE INDEX IF NOT EXISTS idx_hr_attendance_emp_date ON HRAttendance (EmployeeId, AttendanceDate DESC);
CREATE INDEX IF NOT EXISTS idx_hr_leave_req_status_dates ON HRLeaveRequest (Status, FromDate DESC);
CREATE INDEX IF NOT EXISTS idx_hr_leave_req_emp ON HRLeaveRequest (EmployeeId, FromDate DESC);
CREATE INDEX IF NOT EXISTS idx_hr_doc_emp_expiry ON HREmployeeDocument (EmployeeId, ExpiryDate);
CREATE INDEX IF NOT EXISTS idx_hr_event_emp_date ON HREmployeeEvent (EmployeeId, EventDate DESC);

-- Seed default HR departments (idempotent)
INSERT OR IGNORE INTO HRDepartmentM (Code, Name, Description) VALUES
  ('SALES', 'Sales & Showroom', 'Counter sales, inquiries, and customer service'),
  ('WORKSHOP', 'Workshop & Fitting', 'Tyre fitting, wheel alignment, balancing, and battery service'),
  ('WAREHOUSE', 'Warehouse & Inventory', 'Stock receiving, storage allocation, and dispatch'),
  ('FINANCE', 'Finance & Admin', 'Accounting, cashiering, payables, and administration'),
  ('LOGISTICS', 'Delivery & Logistics', 'Branch transfers, deliveries, and fleet drivers');

-- Seed default leave types (idempotent)
INSERT OR IGNORE INTO HRLeaveTypeM (Code, Name, DefaultAnnualDays, RequiresDocument, IsPaid) VALUES
  ('ANNUAL', 'Annual Leave', 14, 0, 1),
  ('CASUAL', 'Casual Leave', 7, 0, 1),
  ('MEDICAL', 'Medical Leave', 7, 1, 1),
  ('NOPAY', 'No-Pay Leave', 0, 0, 0);
