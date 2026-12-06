const db = require("../database/connection")

/**
 * Generates an atomic per-year sequential document number (e.g. STN-2026-00001, ADJ-2026-00001).
 * Callers must invoke this inside an active transaction so concurrent creations stay gap-free.
 */
exports.nextDocumentNumber = (docType, year) => {
  const normalizedType = String(docType || "").trim().toUpperCase()
  const normalizedYear = Number(year) || new Date().getFullYear()

  const row = db
    .prepare("SELECT LastNumber FROM StockDocumentCounter WHERE DocType = ? AND Year = ?")
    .get(normalizedType, normalizedYear)

  const next = (row?.LastNumber ?? 0) + 1

  if (row) {
    db.prepare(
      "UPDATE StockDocumentCounter SET LastNumber = ? WHERE DocType = ? AND Year = ?",
    ).run(next, normalizedType, normalizedYear)
  } else {
    db.prepare(
      "INSERT INTO StockDocumentCounter (DocType, Year, LastNumber) VALUES (?, ?, ?)",
    ).run(normalizedType, normalizedYear, next)
  }

  return `${normalizedType}-${normalizedYear}-${String(next).padStart(5, "0")}`
}
