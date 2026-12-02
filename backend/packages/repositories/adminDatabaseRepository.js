const db = require("../database/connection")

function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`
}

function stripSqlComments(sql) {
  return String(sql || "")
    .replace(/--[^\r\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
}

function extractReferencedTables(ddl) {
  const cleaned = stripSqlComments(ddl)
  const refs = []
  const regex = /\bREFERENCES\s+(?:"([^"]+)"|`([^`]+)`|\[([^\]]+)\]|([A-Za-z_][A-Za-z0-9_]*))/gi
  let match
  while ((match = regex.exec(cleaned)) !== null) {
    const target = match[1] || match[2] || match[3] || match[4]
    if (target) refs.push(target)
  }
  return refs
}

exports.getConnection = () => db

exports.getUserTableNames = () => {
  return db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name)
}

exports.getTableCounts = () => {
  const tables = exports.getUserTableNames()
  return tables.map((name) => ({
    name,
    rows: db.prepare(`SELECT COUNT(*) AS c FROM ${quoteIdent(name)}`).get().c,
  }))
}

exports.setForeignKeys = (enabled) => {
  db.pragma(enabled ? "foreign_keys = ON" : "foreign_keys = OFF")
}

/**
 * Returns `tableNames` ordered so child tables are deleted before the parent tables
 * they reference via FOREIGN KEY constraints. Uses a single sqlite_master query so
 * remote Turso/libSQL databases do not incur N PRAGMA round trips.
 */
exports.getTableDeletionOrder = (tableNames) => {
  const rows = db
    .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all()

  const canonicalByLower = new Map(tableNames.map((name) => [name.toLowerCase(), name]))
  const ddlByName = new Map(rows.map((row) => [row.name.toLowerCase(), row.sql || ""]))
  const parents = new Map()

  for (const name of tableNames) {
    const ddl = ddlByName.get(name.toLowerCase()) || ""
    const parentSet = new Set()
    for (const ref of extractReferencedTables(ddl)) {
      const canonical = canonicalByLower.get(ref.toLowerCase())
      if (canonical && canonical !== name) {
        parentSet.add(canonical)
      }
    }
    parents.set(name, parentSet)
  }

  const ordered = []
  const remaining = new Set(tableNames)

  while (remaining.size > 0) {
    const referenced = new Set()
    for (const t of remaining) {
      for (const p of parents.get(t) || []) {
        if (remaining.has(p)) referenced.add(p)
      }
    }
    let ready = [...remaining].filter((t) => !referenced.has(t))
    if (ready.length === 0) {
      // Break any circular reference deterministically; defer_foreign_keys handles commit-time checks.
      ready = [[...remaining][0]]
    }
    for (const t of ready) {
      ordered.push(t)
      remaining.delete(t)
    }
  }

  return ordered
}

exports.wipeTables = (tableNames) => {
  if (!Array.isArray(tableNames) || tableNames.length === 0) return

  const orderedTables = exports.getTableDeletionOrder(tableNames)
  const hasSequence = Boolean(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'").get()
  )

  const statements = orderedTables.map((name) => `DELETE FROM ${quoteIdent(name)}`)
  if (hasSequence) {
    statements.push("DELETE FROM sqlite_sequence")
  }

  db.transaction(() => {
    // Works inside pinned transactions on Turso/libSQL (where begin() enforces foreign_keys = ON),
    // sql.js, and native better-sqlite3. Child-first ordering additionally satisfies ON DELETE RESTRICT.
    db.pragma("defer_foreign_keys = ON")
    db.exec(statements.join(";\n"))
  })()
}
