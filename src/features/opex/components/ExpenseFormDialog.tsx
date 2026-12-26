import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type {
  CapexAssetStatus,
  CapexDepreciationMethod,
  ExpenseCategoryRecord,
  ExpensePaymentMethod,
  ExpenseRecord,
  ExpenseRecurrenceInterval,
  ExpenseType,
} from "../models/expense"
import { useExpenseFormModal } from "../hooks/useExpenseFormModal"

type ExpenseFormDialogProps = {
  isOpen: boolean
  editingEntry: ExpenseRecord | null
  defaultType: "ALL" | ExpenseType
  categories: ExpenseCategoryRecord[]
  branches: BranchRecord[]
  bankDetails: Array<{ ID: string | number; BankName: string; AccountNumber: string }>
  canApprove: boolean
  onClose: () => void
  onSaved: () => void
}

export function ExpenseFormDialog({
  isOpen,
  editingEntry,
  defaultType,
  categories,
  branches,
  bankDetails,
  canApprove,
  onClose,
  onSaved,
}: ExpenseFormDialogProps) {
  const form = useExpenseFormModal({
    isOpen,
    editingEntry,
    defaultType,
    categories,
    canApprove,
    onSaved,
  })

  return (
    <AppModal
      isOpen={isOpen}
      title={editingEntry ? `Edit ${editingEntry.ExpenseNo}` : "Record OPEX / CAPEX"}
      onClose={onClose}
      closeDisabled={form.submitting}
    >
      <form onSubmit={form.handleSubmit} className="opex-form">
        {form.error && (
          <p className="error-text" role="alert">
            {form.error}
          </p>
        )}

        {!editingEntry && (
          <div className="opex-type-switch" role="group" aria-label="Expense type">
            <button
              type="button"
              className={form.expenseType === "OPEX" ? "primary-action" : "secondary-action"}
              onClick={() => form.handleTypeChange("OPEX")}
            >
              OPEX (Operating Expense)
            </button>
            <button
              type="button"
              className={form.expenseType === "CAPEX" ? "primary-action" : "secondary-action"}
              onClick={() => form.handleTypeChange("CAPEX")}
            >
              CAPEX (Capital Asset)
            </button>
          </div>
        )}

        <div className="form-grid-3">
          <label className="field-label">
            <span>Category *</span>
            <select
              className="text-input"
              value={form.categoryId}
              onChange={(e) => form.setCategoryId(e.target.value)}
              required
            >
              <option value="">Select category…</option>
              {form.filteredCategories.map((c) => (
                <option key={c.Id} value={c.Id}>
                  {c.Name} ({c.Code})
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            <span>Date *</span>
            <input
              type="date"
              className="text-input"
              value={form.expenseDate}
              onChange={(e) => form.setExpenseDate(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            <span>Branch</span>
            <select
              className="text-input"
              value={form.branchId}
              onChange={(e) => form.setBranchId(e.target.value)}
            >
              <option value="">All Branches / Head Office</option>
              {branches.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BranchName}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="form-grid-3">
          <label className="field-label">
            <span>Title / Description *</span>
            <input
              type="text"
              className="text-input"
              placeholder={form.expenseType === "CAPEX" ? "e.g. Corghi Tyre Changer" : "e.g. Kandy Showroom Rent"}
              value={form.title}
              onChange={(e) => form.setTitle(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            <span>Amount (LKR) *</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              className="text-input"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => form.setAmount(e.target.value)}
              required
            />
          </label>

          <label className="field-label">
            <span>Vendor / Payee</span>
            <input
              type="text"
              className="text-input"
              placeholder="Supplier or payee name"
              value={form.vendorName}
              onChange={(e) => form.setVendorName(e.target.value)}
            />
          </label>
        </div>

        <div className="form-grid-3">
          <label className="field-label">
            <span>Invoice / Bill No</span>
            <input
              type="text"
              className="text-input"
              value={form.invoiceNo}
              onChange={(e) => form.setInvoiceNo(e.target.value)}
            />
          </label>

          <label className="field-label">
            <span>Payment Method</span>
            <select
              className="text-input"
              value={form.paymentMethod}
              onChange={(e) => form.setPaymentMethod(e.target.value as ExpensePaymentMethod)}
            >
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CARD">Card</option>
            </select>
          </label>

          <label className="field-label">
            <span>Bank Account</span>
            <select
              className="text-input"
              value={form.bankDetailId}
              onChange={(e) => form.setBankDetailId(e.target.value)}
            >
              <option value="">None / Cash Drawer</option>
              {bankDetails.map((b) => (
                <option key={b.ID} value={b.ID}>
                  {b.BankName} ({b.AccountNumber})
                </option>
              ))}
            </select>
          </label>
        </div>

        {form.expenseType === "OPEX" ? (
          <div className="opex-section-box">
            <label className="opex-checkbox-row">
              <input
                type="checkbox"
                checked={form.isRecurring}
                onChange={(e) => form.setIsRecurring(e.target.checked)}
              />
              <span>Recurring Operating Expense</span>
            </label>
            {form.isRecurring && (
              <div className="form-grid-3">
                <label className="field-label">
                  <span>Recurrence Interval</span>
                  <select
                    className="text-input"
                    value={form.recurrenceInterval}
                    onChange={(e) => form.setRecurrenceInterval(e.target.value as ExpenseRecurrenceInterval)}
                  >
                    <option value="MONTHLY">Monthly</option>
                    <option value="QUARTERLY">Quarterly</option>
                    <option value="YEARLY">Yearly</option>
                  </select>
                </label>
                <label className="field-label">
                  <span>Next Due Date</span>
                  <input
                    type="date"
                    className="text-input"
                    value={form.nextDueDate}
                    onChange={(e) => form.setNextDueDate(e.target.value)}
                  />
                </label>
              </div>
            )}
          </div>
        ) : (
          <div className="opex-section-box">
            <p className="section-label">Capital Asset &amp; Depreciation</p>
            <div className="form-grid-3">
              <label className="field-label">
                <span>Asset Name</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="Defaults to Title"
                  value={form.assetName}
                  onChange={(e) => form.setAssetName(e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Asset Tag / Serial</span>
                <input
                  type="text"
                  className="text-input"
                  placeholder="e.g. EQ-KAN-004"
                  value={form.assetTag}
                  onChange={(e) => form.setAssetTag(e.target.value)}
                />
              </label>
              <label className="field-label">
                <span>Asset Status</span>
                <select
                  className="text-input"
                  value={form.assetStatus}
                  onChange={(e) => form.setAssetStatus(e.target.value as CapexAssetStatus)}
                >
                  <option value="ACTIVE">Active</option>
                  <option value="DISPOSED">Disposed</option>
                </select>
              </label>
            </div>
            <div className="form-grid-3">
              <label className="field-label">
                <span>Depreciation Method</span>
                <select
                  className="text-input"
                  value={form.depreciationMethod}
                  onChange={(e) => form.setDepreciationMethod(e.target.value as CapexDepreciationMethod)}
                >
                  <option value="STRAIGHT_LINE">Straight-Line</option>
                  <option value="NONE">Non-Depreciable</option>
                </select>
              </label>
              {form.depreciationMethod === "STRAIGHT_LINE" && (
                <>
                  <label className="field-label">
                    <span>Useful Life (Months)</span>
                    <input
                      type="number"
                      min="1"
                      max="600"
                      className="text-input"
                      value={form.usefulLifeMonths}
                      onChange={(e) => form.setUsefulLifeMonths(e.target.value)}
                    />
                  </label>
                  <label className="field-label">
                    <span>Salvage Value (LKR)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className="text-input"
                      value={form.salvageValue}
                      onChange={(e) => form.setSalvageValue(e.target.value)}
                    />
                  </label>
                </>
              )}
            </div>
            {form.depreciationMethod === "STRAIGHT_LINE" && form.monthlyDepreciationPreview > 0 && (
              <p className="secondary-text">
                Estimated Monthly Depreciation: Rs {form.monthlyDepreciationPreview.toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </p>
            )}
          </div>
        )}

        <div className="form-grid-3">
          <label className="field-label">
            <span>Payment Reference</span>
            <input
              type="text"
              className="text-input"
              placeholder="Cheque # / Transfer Ref"
              value={form.paymentRef}
              onChange={(e) => form.setPaymentRef(e.target.value)}
            />
          </label>

          {!editingEntry && canApprove && (
            <label className="field-label">
              <span>Initial Status</span>
              <select
                className="text-input"
                value={form.initialStatus}
                onChange={(e) => form.setInitialStatus(e.target.value as "PENDING" | "APPROVED" | "PAID")}
              >
                <option value="PENDING">Pending Approval</option>
                <option value="APPROVED">Approved (Unpaid)</option>
                <option value="PAID">Approved &amp; Paid</option>
              </select>
            </label>
          )}
        </div>

        <label className="field-label">
          <span>Notes</span>
          <textarea
            className="text-input"
            rows={2}
            value={form.notes}
            onChange={(e) => form.setNotes(e.target.value)}
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="secondary-action" onClick={onClose} disabled={form.submitting}>
            Cancel
          </button>
          <button type="submit" className="primary-action" disabled={form.submitting}>
            {form.submitting ? "Saving…" : editingEntry ? "Save Changes" : "Record Entry"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
