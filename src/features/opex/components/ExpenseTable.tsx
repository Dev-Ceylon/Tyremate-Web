import PermissionGate from "../../../shared/components/PermissionGate"
import type { ExpenseRecord } from "../models/expense"

type ExpenseTableProps = {
  items: ExpenseRecord[]
  busyId: number | null
  page: number
  limit: number
  totalCount: number
  totalPages: number
  onPageChange: (nextPage: number) => void
  onLimitChange: (nextLimit: number) => void
  onView: (entry: ExpenseRecord) => void
  onEdit: (entry: ExpenseRecord) => void
  onApprove: (entry: ExpenseRecord) => void
  onReject: (entry: ExpenseRecord) => void
  onMarkPaid: (entry: ExpenseRecord) => void
  onPrint: (entry: ExpenseRecord) => void
  onDelete: (entry: ExpenseRecord) => void
  onResetFilters: () => void
}

function formatMoney(value: number): string {
  return `Rs ${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function statusClass(status: string): string {
  switch (status) {
    case "PAID":
      return "status-badge status-completed"
    case "APPROVED":
      return "status-badge status-in-progress"
    case "REJECTED":
    case "VOID":
      return "status-badge status-cancelled"
    default:
      return "status-badge status-pending"
  }
}

export function ExpenseTable({
  items,
  busyId,
  page,
  limit,
  totalCount,
  totalPages,
  onPageChange,
  onLimitChange,
  onView,
  onEdit,
  onApprove,
  onReject,
  onMarkPaid,
  onPrint,
  onDelete,
  onResetFilters,
}: ExpenseTableProps) {
  if (items.length === 0) {
    return (
      <div className="catalog-empty-state">
        <p className="hero-text">No OPEX or CAPEX entries match the current filters.</p>
        <button type="button" className="secondary-action" onClick={onResetFilters}>
          Clear Filters
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>Voucher No</th>
              <th>Type</th>
              <th>Date</th>
              <th>Title / Asset</th>
              <th>Category</th>
              <th>Branch</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isBusy = busyId === item.Id
              const canEditEntry = item.Status === "PENDING" || item.Status === "APPROVED" || item.Status === "REJECTED"
              return (
                <tr key={item.Id}>
                  <td>
                    <button type="button" className="opex-voucher-btn" onClick={() => onView(item)}>
                      {item.ExpenseNo}
                    </button>
                  </td>
                  <td>
                    <span className={`opex-type-pill ${item.ExpenseType === "CAPEX" ? "opex-type-capex" : "opex-type-opex"}`}>
                      {item.ExpenseType}
                    </span>
                  </td>
                  <td>{item.ExpenseDate}</td>
                  <td>
                    <div className="opex-cell-primary">
                      {item.Title}
                      {item.ExpenseType === "OPEX" && item.IsRecurring === 1 && item.RecurrenceInterval && (
                        <span className="opex-recurring-pill">{item.RecurrenceInterval}</span>
                      )}
                    </div>
                    {item.ExpenseType === "CAPEX" && item.AssetName ? (
                      <div className="opex-cell-sub">
                        Asset: {item.AssetName}
                        {item.AssetTag ? ` (${item.AssetTag})` : ""} · NBV {formatMoney(item.NetBookValue)}
                      </div>
                    ) : item.VendorName ? (
                      <div className="opex-cell-sub">{item.VendorName}</div>
                    ) : null}
                  </td>
                  <td>{item.CategoryName}</td>
                  <td>{item.BranchName || "All / HQ"}</td>
                  <td className="opex-amount-cell">{formatMoney(item.Amount)}</td>
                  <td>
                    <span className={statusClass(item.Status)}>{item.Status}</span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="secondary-action" onClick={() => onView(item)}>
                        View
                      </button>
                      {canEditEntry && (
                        <PermissionGate permission="expense.edit">
                          <button
                            type="button"
                            className="secondary-action"
                            disabled={isBusy}
                            onClick={() => onEdit(item)}
                          >
                            Edit
                          </button>
                        </PermissionGate>
                      )}
                      {item.Status === "PENDING" && (
                        <PermissionGate permission="expense.approve">
                          <button
                            type="button"
                            className="primary-action"
                            disabled={isBusy}
                            onClick={() => onApprove(item)}
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            className="secondary-action danger-text"
                            disabled={isBusy}
                            onClick={() => onReject(item)}
                          >
                            Reject
                          </button>
                        </PermissionGate>
                      )}
                      {item.Status === "APPROVED" && (
                        <PermissionGate permission="expense.edit">
                          <button
                            type="button"
                            className="primary-action"
                            disabled={isBusy}
                            onClick={() => onMarkPaid(item)}
                          >
                            Mark Paid
                          </button>
                        </PermissionGate>
                      )}
                      <button type="button" className="secondary-action" onClick={() => onPrint(item)}>
                        Print
                      </button>
                      {item.Status !== "PAID" && (
                        <PermissionGate permission="expense.delete">
                          <button
                            type="button"
                            className="secondary-action danger-text"
                            disabled={isBusy}
                            onClick={() => onDelete(item)}
                          >
                            Delete
                          </button>
                        </PermissionGate>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="pagination-bar">
        <span className="pagination-info">
          Showing {items.length} of {totalCount} entries (Page {page} of {totalPages})
        </span>
        <div className="pagination-controls">
          <select
            className="text-input"
            aria-label="Rows per page"
            value={limit}
            onChange={(e) => {
              onLimitChange(Number(e.target.value))
              onPageChange(1)
            }}
          >
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>
          <button
            type="button"
            className="secondary-action"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="secondary-action"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </>
  )
}
