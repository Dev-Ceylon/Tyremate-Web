-- Extended User Profile table & branch index

CREATE TABLE IF NOT EXISTS UserProfile (
  UserId INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  Email TEXT,
  Phone TEXT,
  SecondaryPhone TEXT,
  JobTitle TEXT,
  Department TEXT,
  EmployeeCode TEXT,
  BranchId INTEGER REFERENCES BranchM(Id),
  Address TEXT,
  NicOrIdNo TEXT,
  EmergencyContactName TEXT,
  EmergencyContactPhone TEXT,
  Bio TEXT,
  AvatarColor TEXT NOT NULL DEFAULT '#2563eb',
  UpdatedAt TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_user_profile_branch ON UserProfile (BranchId);
