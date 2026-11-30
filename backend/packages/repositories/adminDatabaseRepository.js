const db = require("../database/connection")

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
    rows: db.prepare(`SELECT COUNT(*) AS c FROM "${name.replace(/"/g, '""')}"`).get().c,
  }))
}

exports.setForeignKeys = (enabled) => {
  db.pragma(enabled ? "foreign_keys = ON" : "foreign_keys = OFF")
}

exports.wipeTables = (tableNames) => {
  db.transaction(() => {
    for (const name of tableNames) {
      db.exec(`DELETE FROM "${name.replace(/"/g, '""')}"`)
    }
    const hasSequence = db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'")
      .get()
    if (hasSequence) {
      db.exec("DELETE FROM sqlite_sequence")
    }
  })()
}
