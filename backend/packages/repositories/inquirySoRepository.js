const db = require("../database/connection")

exports.linkInquiryToSo = ({ InquiryID, SOID, CreatedBy }) => {
  return db
    .prepare(`
      INSERT OR IGNORE INTO InquirySO (InquiryID, SOID, CreatedBy)
      VALUES (?, ?, ?)
    `)
    .run(InquiryID, SOID, CreatedBy ?? null)
}

exports.unlinkInquiryFromSo = (inquiryId, soId) => {
  return db
    .prepare("DELETE FROM InquirySO WHERE InquiryID = ? AND SOID = ?")
    .run(inquiryId, soId)
}

exports.getLink = (inquiryId, soId) => {
  return db
    .prepare("SELECT * FROM InquirySO WHERE InquiryID = ? AND SOID = ?")
    .get(inquiryId, soId)
}

exports.getLinkedSosByInquiryId = (inquiryId) => {
  return db
    .prepare(`
      SELECT
        iso.SOID AS SoID,
        iso.createdDate AS LinkedDate,
        s.Date,
        COALESCE(s.Category, 'tyre') AS Category,
        s.CreatedDateTime,
        s.IsAdminApproved,
        s.IsCompleted,
        s.IsPaymentCompleted,
        COALESCE(c.Name, swc.CustomerName) AS CustomerName,
        c.CustomerCode,
        CASE WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery'
          THEN COALESCE((SELECT SUM(sb.Price * sb.Qty * (1 - COALESCE(sb.Discount, 0) / 100.0)) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
          ELSE COALESCE((SELECT SUM(st.Price * st.Qty * (1 - COALESCE(st.Discount, 0) / 100.0)) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
        END AS TotalSale,
        CASE WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery'
          THEN COALESCE((SELECT SUM(sb.Price * sb.Qty * (COALESCE(sb.Discount, 0) / 100.0)) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
          ELSE COALESCE((SELECT SUM(st.Price * st.Qty * (COALESCE(st.Discount, 0) / 100.0)) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
        END AS TotalDiscount,
        CASE WHEN LOWER(COALESCE(s.Category, 'tyre')) = 'battery'
          THEN COALESCE((SELECT SUM(sb.Qty) FROM SoBatteries sb WHERE sb.SoID = s.SoID), 0)
          ELSE COALESCE((SELECT SUM(st.Qty) FROM SoTyres st WHERE st.SoID = s.SoID), 0)
        END AS OrderedQty,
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
      FROM InquirySO iso
      INNER JOIN SO s ON s.SoID = iso.SOID
      LEFT JOIN SoCustomer sc ON sc.SoID = s.SoID
      LEFT JOIN CustomerM c ON c.CustomerID = sc.CustomerID
      LEFT JOIN SOWalkinLink swl ON swl.SoID = s.SoID
      LEFT JOIN WalkinCustomer swc ON swc.ID = swl.WalkinCustomerID
      WHERE iso.InquiryID = ?
      GROUP BY s.SoID
      ORDER BY iso.ID DESC
    `)
    .all(inquiryId)
}

exports.getLinkedInquiriesBySoId = (soId) => {
  return db
    .prepare(`
      SELECT
        iso.InquiryID,
        iso.createdDate AS LinkedDate,
        i.Date,
        i.Category,
        i.CustomerID,
        i.Notes,
        i.IsAdminApproved,
        COALESCE(i.IsCompleted, 0) AS IsCompleted,
        i.ConvertedSOID,
        i.SalesRepID,
        COALESCE(c.Name, wc.CustomerName) AS CustomerName,
        CASE WHEN wcl.InquiryID IS NOT NULL THEN 1 ELSE 0 END AS IsWalkinCustomer
      FROM InquirySO iso
      INNER JOIN Inquiry i ON i.InquiryID = iso.InquiryID
      LEFT JOIN CustomerM c ON c.CustomerID = i.CustomerID
      LEFT JOIN InquiryWalkinLink wcl ON wcl.InquiryID = i.InquiryID
      LEFT JOIN WalkinCustomer wc ON wc.ID = wcl.WalkinCustomerID
      WHERE iso.SOID = ?
      ORDER BY iso.ID DESC
    `)
    .all(soId)
}

exports.getAllLinks = () => {
  return db.prepare("SELECT * FROM InquirySO ORDER BY ID DESC").all()
}
