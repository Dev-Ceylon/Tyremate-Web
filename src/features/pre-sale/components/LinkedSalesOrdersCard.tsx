import { Link } from "@/lib/router"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { usePreSaleLinkedSos } from "../hooks/usePreSaleLinkedSos"

type Props = {
  preSaleId: number
}

export function LinkedSalesOrdersCard({ preSaleId }: Props) {
  const { linkedSos, loading, error } = usePreSaleLinkedSos(preSaleId)

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <h2>Linked Sales Orders</h2>
        <div className="header-actions">
          <span className="stat-badge">
            {linkedSos.length} sales order{linkedSos.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>

      {error ? <p className="hero-text error-text">{error}</p> : null}

      <div className="table-scroll tm-table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>SO</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Approval</th>
              <th className="text-center">Deliveries</th>
              <th className="text-right">Total</th>
              <th className="text-right">Linked On</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="text-muted">
                  Loading linked sales orders...
                </td>
              </tr>
            ) : linkedSos.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-muted">
                  No sales orders linked to this pre sale.
                </td>
              </tr>
            ) : (
              linkedSos.map((so) => {
                const deliveryCount = Number(so.DeliveryCount ?? 0) || 0
                const pendingCount = Number(so.PendingDeliveryCount ?? 0) || 0
                const completedCount = Number(so.CompletedDeliveryCount ?? 0) || 0
                const deliveredQty = Number(so.DeliveredQty ?? 0) || 0
                const orderedQty = Number(so.OrderedQty ?? 0) || 0
                const isSoReady = Number(so.IsReadyToDeliver) === 1 || deliveryCount > 0

                return (
                  <tr key={so.SoID}>
                    <td>
                      <Link className="link" to={`/sales-orders/${so.SoID}`}>
                        SO #{so.SoID}
                      </Link>
                    </td>
                    <td>
                      {so.CustomerName || "-"}
                      {so.CustomerCode ? ` (${so.CustomerCode})` : ""}
                    </td>
                    <td>{so.Date || "-"}</td>
                    <td>
                      {so.IsAdminApproved ? (
                        <StatusBadge label="Approved" tone="approved" />
                      ) : (
                        <StatusBadge label="Pending" tone="pending" />
                      )}
                    </td>
                    <td className="text-center">
                      {pendingCount > 0 ? (
                        <StatusBadge label={`${pendingCount} Ready`} tone="approved" />
                      ) : isSoReady && completedCount > 0 ? (
                        <StatusBadge
                          label={orderedQty > 0 ? `${deliveredQty}/${orderedQty} Delivered` : "Delivered"}
                          tone="completed"
                        />
                      ) : (
                        <StatusBadge label="Not Ready" tone="neutral" />
                      )}
                    </td>
                    <td className="text-right">
                      Rs {Number(so.TotalSale ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="text-right text-muted">{so.LinkedDate || "-"}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
