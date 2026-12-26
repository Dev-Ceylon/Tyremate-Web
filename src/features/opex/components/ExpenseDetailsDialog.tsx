import PermissionGate from "../../../shared/components/PermissionGate"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { ExpenseRecord } from "../models/expense"

type ExpenseDetailsDialogProps = {
  entry: ExpenseRecord | null
  busyId: number | null
  onClose: () => void
  onApprove: (entry: ExpenseRecord) => void
  onReject: (entry: ExpenseRecord) => void
  onMarkPaid: (entry: ExpenseRecord) => void
  onVoid: (entry: ExpenseRecord) => void
  onPrint: (entry: ExpenseRecord) => void
}

function fmtMoney(v: number): string {
  return `Rs ${Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function ExpenseDetailsDialog({
  entry,
  busyId,
  onClose,
  onApprove,
  onReject,
  onMarkPaid,
  onVoid,
  onPrint,
}: ExpenseDetailsDialogProps) {
  if (!entry) return null
  const isBusy = busyId === entry.Id

  return (
    <AppModal isOpen={Boolean(entry)} title={`${entry.ExpenseNo} — ${entry.Title}`} onClose={onClose}>
      <div className="opex-details-hero">
        <div>
          <span className={`opex-type-pill ${entry.ExpenseType === "CAPEX" ? "opex-type-capex" : "opex-type-opex"}`}>
            {entry.ExpenseType}
          </span>{" "}
          <span className="secondary-text">{entry.CategoryName} · {entry.ExpenseDate}</span>
        </div>
        <div className="opex-details-amount">{fmtMoney(entry.Amount)}</div>
      </div>

      <div className="opex-details-grid">
        <div>
          <span className="section-label">Type</span>
          <p>{entry.ExpenseType}</p>
        </div>
        <div>
          <span className="section-label">Status</span>
          <p>{entry.Status}</p>
        </div>
        <div>
          <span className="section-label">Category</span>
          <p>{entry.CategoryName} ({entry.CategoryCode})</p>
        </div>
        <div>
          <span className="section-label">Date</span>
          <p>{entry.ExpenseDate}</p>
        </div>
        <div>
          <span className="section-label">Branch</span>
          <p>{entry.BranchName || "All Branches / Head Office"}</p>
        </div>
        <div>
          <span className="section-label">Amount</span>
          <p><strong>{fmtMoney(entry.Amount)}</strong></p>
        </div>
        <div>
          <span className="section-label">Vendor / Payee</span>
          <p>{entry.VendorName || "-"}</p>
        </div>
        <div>
          <span className="section-label">Invoice / Ref</span>
          <p>{entry.InvoiceNo || "-"}</p>
        </div>
        <div>
          <span className="section-label">Payment Method</span>
          <p>{entry.PaymentMethod}{entry.BankName ? ` · ${entry.BankName}` : ""}</p>
        </div>
        <div>
          <span className="section-label">Paid Date</span>
          <p>{entry.PaidDate || "-"}</p>
        </div>
        <div>
          <span className="section-label">Created By</span>
          <p>{entry.CreatedByName || "-"}</p>
        </div>
        <div>
          <span className="section-label">Approved By</span>
          <p>{entry.ApprovedByName || "-"}</p>
        </div>
      </div>

      {entry.ExpenseType === "OPEX" && entry.IsRecurring === 1 && (
        <div className="opex-section-box">
          <p className="section-label">Recurrence</p>
          <p>
            Interval: <strong>{entry.RecurrenceInterval}</strong>
            {entry.NextDueDate ? ` · Next Due: ${entry.NextDueDate}` : ""}
          </p>
        </div>
      )}

      {entry.ExpenseType === "CAPEX" && (
        <div className="opex-section-box">
          <p className="section-label">Capital Asset &amp; Depreciation</p>
          <div className="opex-details-grid">
            <div>
              <span className="section-label">Asset Name / Tag</span>
              <p>{entry.AssetName || "-"} {entry.AssetTag ? `(${entry.AssetTag})` : ""}</p>
            </div>
            <div>
              <span className="section-label">Method / Life</span>
              <p>
                {entry.DepreciationMethod}
                {entry.UsefulLifeMonths ? ` · ${entry.UsefulLifeMonths} months` : ""}
              </p>
            </div>
            <div>
              <span className="section-label">Monthly Depreciation</span>
              <p>{fmtMoney(entry.MonthlyDepreciation)}</p>
            </div>
            <div>
              <span className="section-label">Accumulated ({entry.MonthsElapsed} mo)</span>
              <p>{fmtMoney(entry.AccumulatedDepreciation)}</p>
            </div>
            <div>
              <span className="section-label">Salvage Value</span>
              <p>{fmtMoney(entry.SalvageValue)}</p>
            </div>
            <div>
              <span className="section-label">Net Book Value</span>
              <p><strong>{fmtMoney(entry.NetBookValue)}</strong></p>
            </div>
          </div>
        </div>
      )}

      {entry.Notes && (
        <div className="opex-section-box">
          <p className="section-label">Notes</p>
          <p>{entry.Notes}</p>
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="secondary-action" onClick={() => onPrint(entry)}>
          Print Voucher
        </button>
        {entry.Status === "PENDING" && (
          <PermissionGate permission="expense.approve">
            <button type="button" className="primary-action" disabled={isBusy} onClick={() => onApprove(entry)}>
              Approve
            </button>
            <button type="button" className="secondary-action danger-text" disabled={isBusy} onClick={() => onReject(entry)}>
              Reject
            </button>
          </PermissionGate>
        )}
        {entry.Status === "APPROVED" && (
          <PermissionGate permission="expense.edit">
            <button type="button" className="primary-action" disabled={isBusy} onClick={() => onMarkPaid(entry)}>
              Mark Paid
            </button>
          </PermissionGate>
        )}
        {entry.Status !== "VOID" && (
          <PermissionGate permission="expense.delete">
            <button type="button" className="secondary-action danger-text" disabled={isBusy} onClick={() => onVoid(entry)}>
              Void
            </button>
          </PermissionGate>
        )}
      </div>
    </AppModal>
  )
}
