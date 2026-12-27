const db = require("../database/connection")

/**
 * Links an inquiry to a generic Payment row without duplicating if already linked.
 */
exports.createInquiryPayment = (data) => {
  const isAdvance = data.IsAdvance ? 1 : 0
  const result = db
    .prepare(`
      INSERT OR IGNORE INTO InquiryPayments (InquiryID, PaymentID, IsAdvance)
      VALUES (?, ?, ?)
    `)
    .run(data.InquiryID, data.PaymentID, isAdvance)

  return {
    ID: result.lastInsertRowid,
    InquiryID: data.InquiryID,
    PaymentID: data.PaymentID,
    IsAdvance: isAdvance,
  }
}

const INQUIRY_PAYMENT_COLUMNS = "ID, InquiryID, PaymentID, IsAdvance"

exports.getInquiryPaymentsByInquiryId = (inquiryId) => {
  return db
    .prepare(`SELECT ${INQUIRY_PAYMENT_COLUMNS} FROM InquiryPayments WHERE InquiryID = ? ORDER BY ID ASC`)
    .all(inquiryId)
}

exports.getInquiryPaymentsByPaymentId = (paymentId) => {
  return db
    .prepare(`SELECT ${INQUIRY_PAYMENT_COLUMNS} FROM InquiryPayments WHERE PaymentID = ?`)
    .all(paymentId)
}

exports.deleteInquiryPaymentsByInquiryId = (inquiryId) => {
  return db
    .prepare("DELETE FROM InquiryPayments WHERE InquiryID = ?")
    .run(inquiryId)
}
