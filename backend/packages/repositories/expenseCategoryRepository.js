const db = require("../database/connection")

exports.list = ({ expenseType = "ALL", activeOnly = false } = {}) => {
  const clauses = []
  const params = []

  if (expenseType && expenseType !== "ALL") {
    clauses.push("ExpenseType = ?")
    params.push(String(expenseType).toUpperCase())
  }
  if (activeOnly) {
    clauses.push("IsActive = 1")
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""
  return db
    .prepare(`
      SELECT Id, Code, Name, ExpenseType, Description, IsSystem, IsActive, CreatedAt
      FROM ExpenseCategory
      ${whereSql}
      ORDER BY ExpenseType ASC, IsSystem DESC, Name ASC, Id ASC
    `)
    .all(...params)
}

exports.getById = (id) => {
  return db
    .prepare(`
      SELECT Id, Code, Name, ExpenseType, Description, IsSystem, IsActive, CreatedAt
      FROM ExpenseCategory
      WHERE Id = ?
    `)
    .get(Number(id))
}

exports.getByCode = (code) => {
  return db
    .prepare(`
      SELECT Id, Code, Name, ExpenseType, Description, IsSystem, IsActive, CreatedAt
      FROM ExpenseCategory
      WHERE LOWER(Code) = LOWER(?)
    `)
    .get(String(code || "").trim())
}

exports.create = ({ code, name, expenseType, description = null }) => {
  const info = db
    .prepare(`
      INSERT INTO ExpenseCategory (Code, Name, ExpenseType, Description, IsSystem, IsActive)
      VALUES (?, ?, ?, ?, 0, 1)
    `)
    .run(
      String(code).trim().toUpperCase(),
      String(name).trim(),
      String(expenseType).toUpperCase(),
      description ? String(description).trim() : null,
    )
  return exports.getById(info.lastInsertRowid)
}

exports.update = (id, { name, description }) => {
  db.prepare(`
    UPDATE ExpenseCategory
    SET Name = ?, Description = ?
    WHERE Id = ?
  `).run(String(name).trim(), description ? String(description).trim() : null, Number(id))
  return exports.getById(id)
}

exports.setActive = (id, isActive) => {
  db.prepare(`
    UPDATE ExpenseCategory
    SET IsActive = ?
    WHERE Id = ?
  `).run(isActive ? 1 : 0, Number(id))
  return exports.getById(id)
}
