const db = require("../database/connection")

const DESIGNATION_COLUMNS = "Id, Code, Name, Description, IsActive, CreatedAt"

const DEFAULT_ROLE_CODES = {
  manager: "MGR",
  cashier: "CASH",
  salesrep: "SREP",
}

function buildDesignationCode(roleName) {
  const trimmed = String(roleName || "").trim()
  const known = DEFAULT_ROLE_CODES[trimmed.toLowerCase()]
  if (known) return known
  const normalized = trimmed
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
  return normalized || "DESIG"
}

exports.listDesignations = ({ activeOnly = false } = {}) => {
  const where = activeOnly ? "WHERE IsActive = 1" : ""
  return db
    .prepare(`SELECT ${DESIGNATION_COLUMNS} FROM HRDesignationM ${where} ORDER BY Name ASC`)
    .all()
}

exports.getDesignationById = (id) => {
  return db
    .prepare(`SELECT ${DESIGNATION_COLUMNS} FROM HRDesignationM WHERE Id = ?`)
    .get(id)
}

exports.getDesignationByName = (name) => {
  const clean = String(name || "").trim()
  if (!clean) return null
  return db
    .prepare(`SELECT ${DESIGNATION_COLUMNS} FROM HRDesignationM WHERE LOWER(TRIM(Name)) = LOWER(?) LIMIT 1`)
    .get(clean)
}

exports.saveDesignation = ({ id, code, name, description, isActive }) => {
  if (id) {
    db.prepare(`
      UPDATE HRDesignationM
      SET Code = ?, Name = ?, Description = ?, IsActive = ?
      WHERE Id = ?
    `).run(code, name, description ?? null, isActive ? 1 : 0, id)
    db.prepare(`
      UPDATE HREmployee
      SET Designation = ?, UpdatedAt = datetime('now', 'localtime')
      WHERE DesignationId = ?
    `).run(name, id)
    return exports.getDesignationById(id)
  }
  const res = db
    .prepare(`
      INSERT INTO HRDesignationM (Code, Name, Description, IsActive)
      VALUES (?, ?, ?, ?)
    `)
    .run(code, name, description ?? null, isActive === undefined ? 1 : isActive ? 1 : 0)
  return exports.getDesignationById(Number(res.lastInsertRowid))
}

exports.syncNonAdminRolesToDesignations = () => {
  const candidateRoles = db
    .prepare(`
      SELECT roleId, roleName, description
      FROM roles
      WHERE roleId NOT IN (0, 1)
        AND LOWER(TRIM(roleName)) NOT IN ('admin', 'super admin')
        AND TRIM(roleName) <> ''
      ORDER BY roleId ASC
    `)
    .all()

  const existingRows = db
    .prepare("SELECT Code, LOWER(TRIM(Name)) AS NameLower FROM HRDesignationM")
    .all()
  const existingNames = new Set(existingRows.map((r) => r.NameLower))
  const existingCodes = new Set(existingRows.map((r) => String(r.Code || "").toUpperCase()))

  const toInsert = []
  for (const role of candidateRoles) {
    const cleanName = String(role.roleName || "").trim()
    const key = cleanName.toLowerCase()
    if (!cleanName || existingNames.has(key)) continue
    let code = buildDesignationCode(cleanName)
    let suffix = 1
    while (existingCodes.has(code)) {
      suffix += 1
      code = `${buildDesignationCode(cleanName)}_${suffix}`
    }
    existingNames.add(key)
    existingCodes.add(code)
    toInsert.push({ code, name: cleanName, description: role.description ?? null })
  }

  if (!existingNames.has("cashier")) {
    let code = "CASH"
    let suffix = 1
    while (existingCodes.has(code)) {
      suffix += 1
      code = `CASH_${suffix}`
    }
    toInsert.push({ code, name: "Cashier", description: "Point of sale access" })
  }

  if (toInsert.length === 0) {
    return { created: 0 }
  }

  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO HRDesignationM (Code, Name, Description, IsActive)
    VALUES (?, ?, ?, 1)
  `)
  for (const item of toInsert) {
    insertStmt.run(item.code, item.name, item.description)
  }
  return { created: toInsert.length }
}
