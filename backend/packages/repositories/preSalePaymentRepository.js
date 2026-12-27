const db = require("../database/connection")

exports.createPreSalePayment = (data) => {
  const isAdvance = data.IsAdvance ? 1 : 0
  const result = db
    .prepare(`
      INSERT OR IGNORE INTO PreSalePayments (PreSaleID, PaymentID, IsAdvance)
      VALUES (?, ?, ?)
    `)
    .run(data.PreSaleID, data.PaymentID, isAdvance)

  return {
    ID: result.lastInsertRowid,
    PreSaleID: data.PreSaleID,
    PaymentID: data.PaymentID,
    IsAdvance: isAdvance,
  }
}

const PRESALE_PAYMENT_COLUMNS = "ID, PreSaleID, PaymentID, IsAdvance"

exports.getPreSalePaymentsByPreSaleId = (preSaleId) => {
  return db
    .prepare(`SELECT ${PRESALE_PAYMENT_COLUMNS} FROM PreSalePayments WHERE PreSaleID = ? ORDER BY ID ASC`)
    .all(preSaleId)
}

exports.getPreSalePaymentsByPaymentId = (paymentId) => {
  return db
    .prepare(`SELECT ${PRESALE_PAYMENT_COLUMNS} FROM PreSalePayments WHERE PaymentID = ?`)
    .all(paymentId)
}

exports.deletePreSalePaymentsByPreSaleId = (preSaleId) => {
  return db
    .prepare("DELETE FROM PreSalePayments WHERE PreSaleID = ?")
    .run(preSaleId)
}
