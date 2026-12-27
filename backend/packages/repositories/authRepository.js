const db = require("../database/connection")

const USER_COLUMNS = "id, username, password_hash, displayName, isActive, createdAt, updatedAt"
const USER_PUBLIC_COLUMNS = "id, username, displayName, isActive, createdAt, updatedAt"

exports.findByUsername = (username) => {
  return db
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE username = ?`)
    .get(username)
}

exports.createUser = (username, passwordHash) => {
  return db
    .prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)")
    .run(username, passwordHash)
}

exports.createUserRecord = (username, passwordHash, displayName = null) => {
  const result = db
    .prepare("INSERT INTO users (username, password_hash, displayName, isActive) VALUES (?, ?, ?, 1)")
    .run(username, passwordHash, displayName)
  return Number(result.lastInsertRowid)
}

exports.updateUserRecord = (userId, { displayName, isActive }) => {
  db.prepare(`
    UPDATE users
    SET displayName = COALESCE(?, displayName),
        isActive = COALESCE(?, isActive),
        updatedAt = datetime('now')
    WHERE id = ?
  `).run(displayName ?? null, isActive ?? null, Number(userId))
}

exports.updatePasswordHash = (userId, passwordHash) => {
  db.prepare("UPDATE users SET password_hash = ?, updatedAt = datetime('now') WHERE id = ?").run(
    passwordHash,
    Number(userId),
  )
}

exports.listRoles = () => {
  return db.prepare("SELECT roleId, roleName, description, isSystem FROM roles ORDER BY roleId").all()
}

exports.listUsers = () => {
  return db
    .prepare(`SELECT ${USER_PUBLIC_COLUMNS} FROM users ORDER BY username`)
    .all()
}

exports.getById = (id) => {
  return db
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`)
    .get(id)
}

exports.getRolesByUserId = (userId) => {
  return db
    .prepare(`
      SELECT r.roleId, r.roleName, r.description
      FROM roles r
      INNER JOIN userRoles ur ON ur.roleId = r.roleId
      WHERE ur.userId = ?
    `)
    .all(userId)
}

exports.getRolesByUserIds = (userIds = []) => {
  const cleanIds = Array.from(
    new Set((userIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 200)
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`
      SELECT ur.userId, r.roleId, r.roleName, r.description
      FROM roles r
      INNER JOIN userRoles ur ON ur.roleId = r.roleId
      WHERE ur.userId IN (${placeholders})
      ORDER BY ur.userId ASC, r.roleId ASC
    `)
    .all(...cleanIds)
}

exports.replaceUserRoles = (userId, roleIds = []) => {
  db.prepare("DELETE FROM userRoles WHERE userId = ?").run(Number(userId))
  for (const roleId of roleIds) {
    exports.assignRole(Number(userId), roleId)
  }
}

exports.getPermissionsByUserId = (userId) => {
  return db
    .prepare(`
      SELECT DISTINCT p.permissionKey
      FROM permissions p
      INNER JOIN rolePermissions rp ON rp.permissionId = p.permissionId
      INNER JOIN userRoles ur ON ur.roleId = rp.roleId
      WHERE ur.userId = ?
    `)
    .all(userId)
    .map((row) => row.permissionKey)
}

exports.assignRole = (userId, roleId) => {
  return db
    .prepare("INSERT OR IGNORE INTO userRoles (userId, roleId) VALUES (?, ?)")
    .run(userId, roleId)
}

exports.removeRole = (userId, roleId) => {
  return db
    .prepare("DELETE FROM userRoles WHERE userId = ? AND roleId = ?")
    .run(userId, roleId)
}
