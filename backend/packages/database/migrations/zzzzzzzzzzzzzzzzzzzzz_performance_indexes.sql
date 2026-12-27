-- Core performance indexes for frequent WHERE, JOIN, and ORDER BY paths

-- Sales Orders
CREATE INDEX IF NOT EXISTS idx_so_date_id ON SO (Date DESC, SoID DESC);
CREATE INDEX IF NOT EXISTS idx_so_category_date ON SO (Category, Date DESC);
CREATE INDEX IF NOT EXISTS idx_so_status_flags ON SO (IsCompleted, IsPaymentCompleted);

-- Inquiries
CREATE INDEX IF NOT EXISTS idx_inquiry_date_id ON Inquiry (Date DESC, InquiryID DESC);
CREATE INDEX IF NOT EXISTS idx_inquiry_converted_so ON Inquiry (ConvertedSOID);
CREATE INDEX IF NOT EXISTS idx_inquiry_customer ON Inquiry (CustomerID);
CREATE INDEX IF NOT EXISTS idx_inquiry_completed_date ON Inquiry (IsCompleted, Date DESC);

-- Purchase Orders
CREATE INDEX IF NOT EXISTS idx_po_date_id ON PO (Date DESC, ID DESC);
CREATE INDEX IF NOT EXISTS idx_po_soid ON PO (SoID);
CREATE INDEX IF NOT EXISTS idx_po_status ON PO (StatusID);

-- Payments, Reminders & User Roles
CREATE INDEX IF NOT EXISTS idx_so_payments_soid ON SOPayments (SoID);
CREATE INDEX IF NOT EXISTS idx_reminders_pending_date ON Reminders (IsCompleted, ReminderDate);
CREATE INDEX IF NOT EXISTS idx_user_roles_userid ON userRoles (userId);
