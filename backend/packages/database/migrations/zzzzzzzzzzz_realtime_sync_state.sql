-- Real-time sync watermark table and triggers for Inquiry, SO, and PO.
-- Every write to Inquiry, SO, PO, or their child/link tables atomically
-- increments the corresponding Version counter in RealtimeSyncState.

CREATE TABLE IF NOT EXISTS RealtimeSyncState (
  EntityKey TEXT PRIMARY KEY CHECK (EntityKey IN ('inquiry', 'so', 'po')),
  Version INTEGER NOT NULL DEFAULT 0,
  LastEntityId INTEGER,
  LastAction TEXT,
  UpdatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT OR IGNORE INTO RealtimeSyncState (EntityKey, Version, LastEntityId, LastAction)
VALUES
  ('inquiry', 0, NULL, NULL),
  ('so', 0, NULL, NULL),
  ('po', 0, NULL, NULL);

-- ============================================================================
-- Inquiry Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_insert
AFTER INSERT ON Inquiry
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_update
AFTER UPDATE ON Inquiry
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_delete
AFTER DELETE ON Inquiry
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_tyres_insert
AFTER INSERT ON InquiryTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_tyres_update
AFTER UPDATE ON InquiryTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_tyres_delete
AFTER DELETE ON InquiryTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_batteries_insert
AFTER INSERT ON InquiryBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_batteries_update
AFTER UPDATE ON InquiryBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_batteries_delete
AFTER DELETE ON InquiryBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_walkin_insert
AFTER INSERT ON InquiryWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_walkin_update
AFTER UPDATE ON InquiryWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_walkin_delete
AFTER DELETE ON InquiryWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_payments_insert
AFTER INSERT ON InquiryPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_payments_update
AFTER UPDATE ON InquiryPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_payments_delete
AFTER DELETE ON InquiryPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

-- ============================================================================
-- Cross-Entity Link Triggers (InquirySO & InquiryPO)
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_so_insert
AFTER INSERT ON InquirySO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SOID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_so_update
AFTER UPDATE ON InquirySO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SOID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_so_delete
AFTER DELETE ON InquirySO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SOID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_po_insert
AFTER INSERT ON InquiryPO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_po_update
AFTER UPDATE ON InquiryPO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_po_delete
AFTER DELETE ON InquiryPO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';

  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

-- ============================================================================
-- Sales Order (SO) Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_so_insert
AFTER INSERT ON SO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_update
AFTER UPDATE ON SO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_delete
AFTER DELETE ON SO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_tyres_insert
AFTER INSERT ON SoTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_tyres_update
AFTER UPDATE ON SoTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_tyres_delete
AFTER DELETE ON SoTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_batteries_insert
AFTER INSERT ON SoBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_batteries_update
AFTER UPDATE ON SoBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_batteries_delete
AFTER DELETE ON SoBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_customer_insert
AFTER INSERT ON SoCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_customer_update
AFTER UPDATE ON SoCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_customer_delete
AFTER DELETE ON SoCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_walkin_insert
AFTER INSERT ON SoWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_walkin_update
AFTER UPDATE ON SoWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_walkin_delete
AFTER DELETE ON SoWalkinCustomer
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_payments_insert
AFTER INSERT ON SOPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_payments_update
AFTER UPDATE ON SOPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_payments_delete
AFTER DELETE ON SOPayments
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_delivery_insert
AFTER INSERT ON SODelivery
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_delivery_update
AFTER UPDATE ON SODelivery
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SoID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_delivery_delete
AFTER DELETE ON SODelivery
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SoID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

-- ============================================================================
-- Purchase Order (PO) Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_po_insert
AFTER INSERT ON PO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.ID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_update
AFTER UPDATE ON PO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.ID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_delete
AFTER DELETE ON PO
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.ID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_insert
AFTER INSERT ON POTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_update
AFTER UPDATE ON POTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_delete
AFTER DELETE ON POTyres
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_batteries_insert
AFTER INSERT ON POBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_batteries_update
AFTER UPDATE ON POBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_batteries_delete
AFTER DELETE ON POBatteries
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_suppliers_insert
AFTER INSERT ON PoTyresSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_suppliers_update
AFTER UPDATE ON PoTyresSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyres_suppliers_delete
AFTER DELETE ON PoTyresSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_suppliers_insert
AFTER INSERT ON PoBatterySuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_suppliers_update
AFTER UPDATE ON PoBatterySuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_suppliers_delete
AFTER DELETE ON PoBatterySuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NULL,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyre_allocations_insert
AFTER INSERT ON PoTyreAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyre_allocations_update
AFTER UPDATE ON PoTyreAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_tyre_allocations_delete
AFTER DELETE ON PoTyreAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_allocations_insert
AFTER INSERT ON PoBatteryAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_allocations_update
AFTER UPDATE ON PoBatteryAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_battery_allocations_delete
AFTER DELETE ON PoBatteryAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_goods_receipts_insert
AFTER INSERT ON POGoodsReceipts
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_goods_receipts_update
AFTER UPDATE ON POGoodsReceipts
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POID,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_goods_receipts_delete
AFTER DELETE ON POGoodsReceipts
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POID,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;
