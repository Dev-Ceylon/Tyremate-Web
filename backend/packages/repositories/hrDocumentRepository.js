const db = require("../database/connection")

exports.listByEmployeeId = (employeeId) => {
  return db
    .prepare(`
      SELECT
        Id,
        EmployeeId,
        DocType,
        Title,
        OriginalFileName,
        ExpiryDate,
        UploadedBy,
        UploadedAt
      FROM HREmployeeDocument
      WHERE EmployeeId = ?
      ORDER BY Id DESC
    `)
    .all(employeeId)
}

exports.getById = (id) => {
  return db
    .prepare(`
      SELECT
        Id,
        EmployeeId,
        DocType,
        Title,
        FilePath,
        FileEncIV,
        FileEncAuthTag,
        FileEncKey,
        OriginalFileName,
        ExpiryDate,
        UploadedBy,
        UploadedAt
      FROM HREmployeeDocument
      WHERE Id = ?
    `)
    .get(id)
}

exports.createDocument = (data) => {
  const res = db
    .prepare(`
      INSERT INTO HREmployeeDocument (
        EmployeeId, DocType, Title, FilePath, FileEncIV, FileEncAuthTag, FileEncKey,
        OriginalFileName, ExpiryDate, UploadedBy
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      data.EmployeeId,
      data.DocType,
      data.Title,
      data.FilePath,
      data.FileEncIV,
      data.FileEncAuthTag,
      data.FileEncKey,
      data.OriginalFileName ?? null,
      data.ExpiryDate ?? null,
      data.UploadedBy ?? null,
    )
  return exports.getById(Number(res.lastInsertRowid))
}

exports.deleteDocument = (id) => {
  return db.prepare("DELETE FROM HREmployeeDocument WHERE Id = ?").run(id)
}
