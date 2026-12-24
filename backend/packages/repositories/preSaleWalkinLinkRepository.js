const db = require("../database/connection")

exports.getWalkinCustomerForPreSale = (preSaleId) => {
  return db
    .prepare(`
      SELECT wc.ID, wc.CustomerName, wc.CustomerPhone, wc.CustomerAddress,
             wc.CustomerEmail, wc.VehicleNumber, wc.TinNo, wc.VatNo
      FROM PreSaleWalkinLink l
      INNER JOIN WalkinCustomer wc ON wc.ID = l.WalkinCustomerID
      WHERE l.PreSaleID = ?
    `)
    .get(preSaleId)
}

exports.linkPreSaleToWalkinCustomer = (preSaleId, walkinCustomerId) => {
  return db
    .prepare(`
      INSERT OR REPLACE INTO PreSaleWalkinLink (PreSaleID, WalkinCustomerID)
      VALUES (?, ?)
    `)
    .run(preSaleId, walkinCustomerId)
}

exports.unlinkPreSaleWalkin = (preSaleId) => {
  return db
    .prepare("DELETE FROM PreSaleWalkinLink WHERE PreSaleID = ?")
    .run(preSaleId)
}
