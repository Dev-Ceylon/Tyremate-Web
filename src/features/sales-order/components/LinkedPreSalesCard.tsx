import { Link } from "@/lib/router"
import type { SoLinkedPreSaleRecord } from "../../pre-sale/models/preSale"

type Props = {
  preSales?: SoLinkedPreSaleRecord[]
}

export function LinkedPreSalesCard({ preSales }: Props) {
  const rows = preSales ?? []

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <h2>Linked Pre Sales</h2>
        <div className="header-actions">
          <span className="stat-badge">
            {rows.length} pre sale{rows.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      <div className="table-scroll tm-table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>Pre Sale</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Status</th>
              <th className="text-right">Linked On</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-muted">
                  No pre sales linked to this sales order.
                </td>
              </tr>
            ) : (
              rows.map((ps) => (
                <tr key={ps.PreSaleID}>
                  <td>
                    <Link className="link" to={`/pre-sales/${ps.PreSaleID}`}>
                      Pre Sale #PS-{ps.PreSaleID}
                    </Link>
                  </td>
                  <td>
                    {ps.CustomerName ||
                      (ps.CustomerID ? `Customer #${ps.CustomerID}` : "Walk-in")}
                  </td>
                  <td>{ps.Date || "-"}</td>
                  <td>
                    {ps.IsCompleted ? (
                      <span className="status-badge status-completed">Completed</span>
                    ) : (
                      <span className="status-badge status-pending">Pending</span>
                    )}
                  </td>
                  <td className="text-right text-muted">{ps.LinkedDate || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
