import type { CustomerRecord } from "../models/customer"

type CustomersTableProps = {
  customers: CustomerRecord[]
  deletingCustomerId?: number | null
  onViewStatement?: (customer: CustomerRecord) => void
  onEdit?: (customer: CustomerRecord) => void
  onDelete?: (customer: CustomerRecord) => void
}

function formatLkr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function CustomersTable({
  customers,
  deletingCustomerId = null,
  onViewStatement,
  onEdit,
  onDelete,
}: CustomersTableProps) {
  if (customers.length === 0) {
    return <p className="table-empty">No customers found.</p>
  }

  return (
    <div className="tm-table-scroll">
      <table className="product-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th>Contact</th>
            <th>Address</th>
            <th>Credit Terms</th>
            <th>Balance</th>
            <th>TIN / VAT</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {customers.map((customer) => {
            const hasLimit = customer.CreditLimit !== null && customer.CreditLimit !== undefined
            const creditDays = Number(customer.CreditPeriodDays ?? 0)
            const outstanding = Number(customer.OutstandingBalance ?? 0)
            const overdue = Number(customer.OverdueBalance ?? 0)
            const isOnHold = Boolean(customer.CreditHold)

            return (
              <tr key={customer.CustomerID}>
                <td>{customer.CustomerCode}</td>
                <td>
                  <div className="customer-credit-cell">
                    <span>{customer.Name}</span>
                    {isOnHold ? (
                      <span
                        className="status-badge status-rejected customer-credit-badge"
                        title={customer.CreditHoldReason || "Account on Credit Hold"}
                      >
                        Credit Hold
                      </span>
                    ) : null}
                  </div>
                </td>
                <td>{customer.Contact || "-"}</td>
                <td>{customer.Address || "-"}</td>
                <td>
                  <div className="customer-credit-cell">
                    <span>{hasLimit ? formatLkr(Number(customer.CreditLimit)) : "Unlimited"}</span>
                    <span className="customer-credit-sub">
                      {creditDays > 0 ? `${creditDays}d credit` : "Due on issue"}
                    </span>
                  </div>
                </td>
                <td>
                  <div className="customer-credit-cell">
                    <span>{outstanding > 0 ? formatLkr(outstanding) : "-"}</span>
                    {overdue > 0 ? (
                      <span className="status-badge status-rejected customer-credit-badge">
                        Overdue {formatLkr(overdue)}
                      </span>
                    ) : null}
                  </div>
                </td>
                <td>
                  <div className="customer-credit-cell">
                    <span>{customer.TinNo || "-"}</span>
                    {customer.VatNo ? <span className="customer-credit-sub">VAT: {customer.VatNo}</span> : null}
                  </div>
                </td>
                <td>
                  <div className="table-actions">
                    {onViewStatement ? (
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => onViewStatement(customer)}
                      >
                        Statement
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onEdit?.(customer)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onDelete?.(customer)}
                      disabled={deletingCustomerId === customer.CustomerID}
                    >
                      {deletingCustomerId === customer.CustomerID ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
