import { Link } from "@/lib/router"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import { useInquiryLinkedSos } from "../hooks/useInquiryLinkedSos"

type Props = {
  inquiryId: number
}

export function LinkedSalesOrdersCard({ inquiryId }: Props) {
  const { linkedSos, loading, error } = useInquiryLinkedSos(inquiryId)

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
                  No sales orders linked to this inquiry.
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
                      {so.CustomerName ||
                        (so.CustomerCode ? `Customer ${so.CustomerCode}` : "-")}
                    </td>
                    <td>{so.Date || "-"}</td>
                    <td>
                      <span
                        className={`status-badge ${so.IsAdminApproved ? "status-completed" : "status-pending"}`}
                      >
                        {so.IsAdminApproved ? "Approved" : "Draft"}
                      </span>
                    </td>
                    <td className="text-center">
                      {isSoReady ? (
                        <div className="delivery-readiness-stack">
                          <StatusBadge
                            label={pendingCount > 0 ? "Pending Completion" : "Ready to Deliver"}
                            tone={pendingCount > 0 ? "pending" : "approved"}
                          />
                          <span className="delivery-readiness-sub">
                            {pendingCount > 0
                              ? `${pendingCount} pending · ${completedCount} done · ${deliveredQty}/${orderedQty} units`
                              : `${deliveryCount} ${deliveryCount === 1 ? "delivery" : "deliveries"} · ${deliveredQty}/${orderedQty} units`}
                          </span>
                        </div>
                      ) : (
                        <div className="delivery-readiness-stack">
                          <StatusBadge label="Not Ready" tone="pending" />
                          <span className="delivery-readiness-sub">No deliveries</span>
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      {so.TotalSale !== undefined && so.TotalSale !== null
                        ? `Rs ${(so.TotalSale - (so.TotalDiscount ?? 0)).toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        : "-"}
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