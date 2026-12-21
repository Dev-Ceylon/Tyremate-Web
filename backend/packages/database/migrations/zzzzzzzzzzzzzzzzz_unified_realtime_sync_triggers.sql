-- Phase 6: Real-time sync triggers for unified InquiryItems, SOItems, POItems, and ProductStorage

-- ============================================================================
-- Unified Inquiry Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_items_insert
AFTER INSERT ON InquiryItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_items_update
AFTER UPDATE ON InquiryItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.InquiryId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_inquiry_items_delete
AFTER DELETE ON InquiryItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.InquiryId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'inquiry';
END;

-- ============================================================================
-- Unified Sales Order Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_so_items_insert
AFTER INSERT ON SOItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SOId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_items_update
AFTER UPDATE ON SOItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.SOId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_items_delete
AFTER DELETE ON SOItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.SOId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_item_alloc_insert
AFTER INSERT ON SOItemStorageAllocation
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT SOId FROM SOItems WHERE Id = NEW.SOItemId),
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_item_alloc_update
AFTER UPDATE ON SOItemStorageAllocation
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT SOId FROM SOItems WHERE Id = NEW.SOItemId),
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_so_item_alloc_delete
AFTER DELETE ON SOItemStorageAllocation
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT SOId FROM SOItems WHERE Id = OLD.SOItemId),
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

-- ============================================================================
-- Unified Purchase Order Triggers
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_insert
AFTER INSERT ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_update
AFTER UPDATE ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_items_delete
AFTER DELETE ON POItems
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_insert
AFTER INSERT ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = NEW.POItemId),
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_update
AFTER UPDATE ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = NEW.POItemId),
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_suppliers_delete
AFTER DELETE ON POItemSuppliers
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = (SELECT POId FROM POItems WHERE Id = OLD.POItemId),
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_alloc_insert
AFTER INSERT ON POItemAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.POId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_po_item_alloc_delete
AFTER DELETE ON POItemAllocations
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = OLD.POId,
      LastAction = 'DELETE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'po';
END;

-- ============================================================================
-- Unified Product Storage Triggers (notifies SO/stock observers)
-- ============================================================================
CREATE TRIGGER IF NOT EXISTS trg_realtime_product_storage_insert
AFTER INSERT ON ProductStorage
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.ProductId,
      LastAction = 'INSERT',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;

CREATE TRIGGER IF NOT EXISTS trg_realtime_product_storage_update
AFTER UPDATE ON ProductStorage
BEGIN
  UPDATE RealtimeSyncState
  SET Version = Version + 1,
      LastEntityId = NEW.ProductId,
      LastAction = 'UPDATE',
      UpdatedAt = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  WHERE EntityKey = 'so';
END;
