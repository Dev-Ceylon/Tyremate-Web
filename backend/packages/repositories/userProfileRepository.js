const db = require("../database/connection")

exports.getByUserId = (userId) => {
  return db
    .prepare(`
      SELECT
        u.id AS UserId,
        u.username AS Username,
        u.displayName AS DisplayName,
        u.isActive AS IsActive,
        u.createdAt AS CreatedAt,
        u.updatedAt AS AccountUpdatedAt,
        up.Email,
        up.Phone,
        up.SecondaryPhone,
        up.JobTitle,
        up.Department,
        up.EmployeeCode,
        up.BranchId,
        b.BranchCode,
        b.BranchName,
        up.Address,
        up.NicOrIdNo,
        up.EmergencyContactName,
        up.EmergencyContactPhone,
        up.Bio,
        COALESCE(up.AvatarColor, '#2563eb') AS AvatarColor,
        up.UpdatedAt AS ProfileUpdatedAt
      FROM users u
      LEFT JOIN UserProfile up ON up.UserId = u.id
      LEFT JOIN BranchM b ON b.Id = up.BranchId
      WHERE u.id = ?
    `)
    .get(Number(userId))
}

exports.updateDisplayName = (userId, displayName) => {
  db.prepare(`
    UPDATE users
    SET displayName = ?, updatedAt = datetime('now')
    WHERE id = ?
  `).run(displayName ?? null, Number(userId))
}

exports.upsert = (userId, data) => {
  db.prepare(`
    INSERT INTO UserProfile (
      UserId, Email, Phone, SecondaryPhone, JobTitle, Department,
      EmployeeCode, BranchId, Address, NicOrIdNo,
      EmergencyContactName, EmergencyContactPhone, Bio, AvatarColor, UpdatedAt
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(UserId) DO UPDATE SET
      Email = excluded.Email,
      Phone = excluded.Phone,
      SecondaryPhone = excluded.SecondaryPhone,
      JobTitle = excluded.JobTitle,
      Department = excluded.Department,
      EmployeeCode = excluded.EmployeeCode,
      BranchId = excluded.BranchId,
      Address = excluded.Address,
      NicOrIdNo = excluded.NicOrIdNo,
      EmergencyContactName = excluded.EmergencyContactName,
      EmergencyContactPhone = excluded.EmergencyContactPhone,
      Bio = excluded.Bio,
      AvatarColor = excluded.AvatarColor,
      UpdatedAt = datetime('now')
  `).run(
    Number(userId),
    data.Email ?? null,
    data.Phone ?? null,
    data.SecondaryPhone ?? null,
    data.JobTitle ?? null,
    data.Department ?? null,
    data.EmployeeCode ?? null,
    data.BranchId ?? null,
    data.Address ?? null,
    data.NicOrIdNo ?? null,
    data.EmergencyContactName ?? null,
    data.EmergencyContactPhone ?? null,
    data.Bio ?? null,
    data.AvatarColor || "#2563eb",
  )

  return exports.getByUserId(userId)
}
