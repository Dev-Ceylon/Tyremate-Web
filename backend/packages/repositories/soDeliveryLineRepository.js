const db = require("../database/connection")

exports.createDeliveryLine = (line) => {
  const result = db
    .prepare(`
      INSERT INTO SODeliveryLine (
        SODeliveryID,
        SoTyreID,
        TyreID,
        SoTyreStorageAllocationID,
        StorageManagerID,
        StorageManagerBatchID,
        SoBatteryID,
        BatteryID,
        SoBatteryStorageAllocationID,
        BatteryStorageManagerID,
        BatteryStorageManagerBatchID,
        SOItemId,
        ProductId,
        SOItemStorageAllocationId,
        ProductStorageId,
        ProductBatchId,
        Qty,
        Amount
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      line.SODeliveryID,
      line.SoTyreID ?? null,
      line.TyreID ?? null,
      line.SoTyreStorageAllocationID ?? null,
      line.StorageManagerID ?? null,
      line.StorageManagerBatchID ?? null,
      line.SoBatteryID ?? null,
      line.BatteryID ?? null,
      line.SoBatteryStorageAllocationID ?? null,
      line.BatteryStorageManagerID ?? null,
      line.BatteryStorageManagerBatchID ?? null,
      line.SOItemId ?? null,
      line.ProductId ?? null,
      line.SOItemStorageAllocationId ?? null,
      line.ProductStorageId ?? null,
      line.ProductBatchId ?? null,
      line.Qty,
      line.Amount ?? 0
    )

  return { ID: result.lastInsertRowid }
}

exports.getLinesByDeliveryId = (deliveryId) => {
  return db
    .prepare(`
      SELECT
        dl.ID,
        dl.SODeliveryID,
        dl.SoTyreID,
        dl.TyreID,
        dl.SoTyreStorageAllocationID,
        dl.StorageManagerID,
        dl.StorageManagerBatchID,
        dl.SoBatteryID,
        dl.BatteryID,
        dl.SoBatteryStorageAllocationID,
        dl.BatteryStorageManagerID,
        dl.BatteryStorageManagerBatchID,
        dl.SOItemId,
        dl.ProductId,
        dl.SOItemStorageAllocationId,
        dl.ProductStorageId,
        dl.ProductBatchId,
        p.Code AS ProductCode,
        p.Name AS ProductName,
        dl.Qty,
        dl.Amount
      FROM SODeliveryLine dl
      LEFT JOIN ProductM p ON p.Id = dl.ProductId
      WHERE dl.SODeliveryID = ?
      ORDER BY dl.ID ASC
    `)
    .all(deliveryId)
}

// How much of each reservation has already changed hands. Keyed by the storage
// allocation so "remaining collectable" per lot/batch is exact even when the
// same product is spread across several reservations.
exports.getAllocationDeliverySummary = (soId) => {
  return db
    .prepare(`
      SELECT
        COALESCE(dl.SoTyreStorageAllocationID, dl.SoBatteryStorageAllocationID) AS AllocationID,
        dl.SoTyreID,
        dl.SoBatteryID,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN dl.Qty ELSE 0 END), 0) AS DeliveredQty,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN dl.Qty ELSE 0 END), 0) AS PendingDeliveryQty,
        COALESCE(SUM(dl.Qty), 0) AS AllocatedDeliveryQty
      FROM SODeliveryLine dl
      INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
      WHERE d.SoID = ? AND (dl.SoTyreStorageAllocationID IS NOT NULL OR dl.SoBatteryStorageAllocationID IS NOT NULL)
      GROUP BY COALESCE(dl.SoTyreStorageAllocationID, dl.SoBatteryStorageAllocationID)
    `)
    .all(soId)
}

exports.getUnifiedItemDeliverySummary = (soId) => {
  return db
    .prepare(`
      SELECT
        dl.SOItemId,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN dl.Qty ELSE 0 END), 0) AS DeliveredQty,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN dl.Qty ELSE 0 END), 0) AS PendingDeliveryQty,
        COALESCE(SUM(dl.Qty), 0) AS AllocatedDeliveryQty
      FROM SODeliveryLine dl
      INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
      WHERE d.SoID = ? AND dl.SOItemId IS NOT NULL
      GROUP BY dl.SOItemId
    `)
    .all(soId)
}

exports.getUnifiedItemDeliverySummaryBySoIds = (soIds = []) => {
  const cleanIds = Array.from(
    new Set((soIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)),
  ).slice(0, 200)
  if (cleanIds.length === 0) return []
  const placeholders = cleanIds.map(() => "?").join(", ")
  return db
    .prepare(`
      SELECT
        d.SoID,
        dl.SOItemId,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 1 THEN dl.Qty ELSE 0 END), 0) AS DeliveredQty,
        COALESCE(SUM(CASE WHEN COALESCE(d.IsCompleted, 1) = 0 THEN dl.Qty ELSE 0 END), 0) AS PendingDeliveryQty,
        COALESCE(SUM(dl.Qty), 0) AS AllocatedDeliveryQty
      FROM SODeliveryLine dl
      INNER JOIN SODelivery d ON d.ID = dl.SODeliveryID
      WHERE d.SoID IN (${placeholders}) AND dl.SOItemId IS NOT NULL
      GROUP BY d.SoID, dl.SOItemId
    `)
    .all(...cleanIds)
}
