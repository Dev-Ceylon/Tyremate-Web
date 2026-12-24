const db = require("../database/connection")

exports.linkPreSaleToSo = ({ PreSaleID, SOID, CreatedBy }) => {
  return db
    .prepare(`
      INSERT OR IGNORE INTO PreSaleSO (PreSaleID, SOID, CreatedBy)
      VALUES (?, ?, ?)
    `)
    .run(PreSaleID, SOID, CreatedBy ?? null)
}

exports.unlinkPreSaleFromSo = (preSaleId, soId) => {
  return db
    .prepare("DELETE FROM PreSaleSO WHERE PreSaleID = ? AND SOID = ?")
    .run(preSaleId, soId)
}

exports.getLink = (preSaleId, soId) => {
  return db
    .prepare("SELECT * FROM PreSaleSO WHERE PreSaleID = ? AND SOID = ?")
    .get(preSaleId, soId)
}

exports.getLinkedSosByPreSaleId = (preSaleId) => {
  return db
    .prepare(`
      SELECT
        pso.SOID AS SoID,
        pso.createdDate AS LinkedDate,
        s.Date,
        COALESCE(s.Category, 'unified') AS Category,
        s.CreatedDateTime,
        s.IsAdminApproved,
        s.IsCompleted,
        s.IsPaymentCompleted,
        COALESCE(c.Name, swc.CustomerName) AS CustomerName,
        c.CustomerCode,
        COALESCE((SELECT SUM(si.LineTotal) FROM SOItems si WHERE si.SOId = s.SoID), 0) AS TotalSale,
        0 AS TotalDiscount,
        COALESCE((SELECT SUM(si.Quantity) FROM SOItems si WHERE si.SOId = s.SoID), 0) AS OrderedQty,
        COALESCE((SELECT COUNT(d.ID) FROM SODelivery d WHERE d.SoID = s.SoID), 0) AS DeliveryCount,
        COALESCE((SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN 1 ELSE 0 END) FROM SODelivery d WHERE d.SoID = s.SoID), 0) AS PendingDeliveryCount,
        COALESCE((SELECT SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN 1 ELSE 0 END) FROM SODelivery d WHERE d.SoID = s.SoID), 0) AS CompletedDeliveryCount,
        COALESCE((
          SELECT SUM(dl.Qty)
          FROM SODeliveryLine dl
          INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
          WHERE d.SoID = s.SoID
        ), 0) AS DeliveredQty,
        CASE WHEN EXISTS (SELECT 1 FROM SODelivery d WHERE d.SoID = s.SoID) THEN 1 ELSE 0 END AS IsReadyToDeliver
      FROM PreSaleSO pso
      INNER JOIN SO s ON s.SoID = pso.SOID
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer swc ON swc.ID = swl.WalkinCustomerID
      WHERE pso.PreSaleID = ?
      GROUP BY s.SoID
      ORDER BY pso.ID DESC
    `)
    .all(preSaleId)
}

exports.getLinkedPreSalesBySoId = (soId) => {
  return db
    .prepare(`
      SELECT
        pso.PreSaleID,
        pso.PreSaleID AS InquiryID,
        'presale' AS RecordType,
        pso.createdDate AS LinkedDate,
        ps.Date,
        ps.Category,
        ps.CustomerID,
        ps.Notes,
        ps.IsAdminApproved,
        COALESCE(ps.IsCompleted, 0) AS IsCompleted,
        ps.ConvertedSOID,
        ps.SalesRepID,
        COALESCE(c.Name, wc.CustomerName) AS CustomerName,
        CASE WHEN pwl.PreSaleID IS NOT NULL THEN 1 ELSE 0 END AS IsWalkinCustomer
      FROM PreSaleSO pso
      INNER JOIN PreSale ps ON ps.PreSaleID = pso.PreSaleID
      LEFT JOIN CustomerM c ON c.CustomerID = ps.CustomerID
      LEFT JOIN PreSaleWalkinLink pwl ON pwl.PreSaleID = ps.PreSaleID
      LEFT JOIN WalkinCustomer wc ON wc.ID = pwl.WalkinCustomerID
      WHERE pso.SOID = ?
      ORDER BY pso.ID DESC
    `)
    .all(soId)
}

exports.unlinkAllPreSalesBySoId = (soId) => {
  return db
    .prepare("DELETE FROM PreSaleSO WHERE SOID = ?")
    .run(soId)
}
