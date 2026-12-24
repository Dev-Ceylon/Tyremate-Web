const db = require("../database/connection")

exports.getPreSaleRemindersByPreSaleId = (preSaleId) => {
  return db
    .prepare(`
      SELECT
        pr.ID,
        pr.PreSaleID,
        pr.ReminderID,
        pr.ReminderDate,
        pr.ReminderNote,
        pr.IsDone
      FROM PreSaleReminder pr
      WHERE pr.PreSaleID = ?
      ORDER BY pr.ReminderDate ASC
    `)
    .all(preSaleId)
}

exports.getPreSaleReminderById = (id) => {
  return db
    .prepare(`
      SELECT
        pr.ID,
        pr.PreSaleID,
        pr.ReminderID,
        pr.ReminderDate,
        pr.ReminderNote,
        pr.IsDone
      FROM PreSaleReminder pr
      WHERE pr.ID = ?
    `)
    .get(id)
}

exports.createPreSaleReminder = (data) => {
  const result = db
    .prepare(`
      INSERT INTO PreSaleReminder (
        PreSaleID,
        ReminderID,
        ReminderDate,
        ReminderNote,
        IsDone
      )
      VALUES (?, ?, ?, ?, ?)
    `)
    .run(data.PreSaleID, data.ReminderID, data.ReminderDate, data.ReminderNote, data.IsDone)

  return exports.getPreSaleReminderById(result.lastInsertRowid)
}

exports.updatePreSaleReminder = (id, data) => {
  const result = db
    .prepare(`
      UPDATE PreSaleReminder
      SET PreSaleID = ?, ReminderDate = ?, ReminderNote = ?, IsDone = ?
      WHERE ID = ?
    `)
    .run(data.PreSaleID, data.ReminderDate, data.ReminderNote, data.IsDone, id)

  if (result.changes === 0) return null
  return exports.getPreSaleReminderById(id)
}

exports.markPreSaleReminderDone = (id, isDone = 1) => {
  const result = db
    .prepare(`
      UPDATE PreSaleReminder
      SET IsDone = ?
      WHERE ID = ?
    `)
    .run(isDone, id)

  if (result.changes === 0) return null
  return exports.getPreSaleReminderById(id)
}

exports.deletePreSaleReminder = (id) => db.prepare("DELETE FROM PreSaleReminder WHERE ID = ?").run(id)

exports.deletePreSaleRemindersByPreSaleId = (preSaleId) =>
  db.prepare("DELETE FROM PreSaleReminder WHERE PreSaleID = ?").run(preSaleId)
