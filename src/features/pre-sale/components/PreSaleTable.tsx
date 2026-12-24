import { Link, useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import type { PreSaleRecord } from "../models/preSale"
import { getPreSaleDeliveryReadiness } from "../utils/preSaleDeliveryStatus"

type PreSaleTableProps = {
  data: PreSaleRecord[]
  deletingId: number | null
  onDelete: (id: number) => void
  pagination: { page: number; limit: number; offset: number; totalPages: number }
  totalCount: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

export const PreSaleTable = ({
  data,
  deletingId,
  onDelete,
  pagination,
  totalCount,
  onPageChange,
  onLimitChange,
}: PreSaleTableProps) => {
  const navigate = useNavigate()

  const paginationBar = (
    <div className="report-pagination-bar">
      <div className="pagination-info">
        <span>
          Showing{" "}
          <strong>
            {totalCount === 0 ? 0 : pagination.offset + 1}-
            {Math.min(pagination.offset + pagination.limit, totalCount)}
          </strong>{" "}
          of <strong>{totalCount}</strong> pre sales
        </span>
        <div className="limit-selector">
          <label htmlFor="presale-limit">Per page:</label>
          <select
            id="presale-limit"
            aria-label="Pre sales per page"
            value={pagination.limit}
            onChange={(event) => onLimitChange(Number(event.target.value))}
          >
            <option value={15}>15</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
        </div>
      </div>
      <div className="pagination-actions">
        <span className="page-indicator">
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <button
          type="button"
          className="secondary-action pagination-btn"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={pagination.page <= 1}
          aria-label="Previous page"
        >
          Previous
        </button>
        <button
          type="button"
          className="secondary-action pagination-btn"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={pagination.page >= pagination.totalPages}
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  )

  if (data.length === 0) {
    return (
      <>
        <p className="table-empty">No pre sales found.</p>
        {paginationBar}
      </>
    )
  }

  return (
    <>
      <div className="table-scroll tm-table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>Category</th>
              <th>Customer</th>
              <th>Notes</th>
              <th className="text-center">Status</th>
              <th className="text-center">Converted SO</th>
              <th className="text-center">Delivery Readiness</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map((preSale) => {
              const isDeleting = deletingId === preSale.PreSaleID
              const isBattery = (preSale.Category || "unified").toLowerCase() === "battery"
              const isUnified = (preSale.Category || "unified").toLowerCase() === "unified"
              const readiness = getPreSaleDeliveryReadiness(preSale)

              return (
                <tr key={preSale.PreSaleID}>
                  <td className="mono-text">PS-{preSale.PreSaleID}</td>
                  <td className="secondary-text">{preSale.Date}</td>
                  <td>
                    <span className={`status-badge ${isBattery ? "status-pending" : "status-approved"}`}>
                      {isUnified ? "Unified" : isBattery ? "Batteries" : "Tyres"}
                    </span>
                  </td>
                  <td>
                    <span className="font-medium">
                      {preSale.Customer?.IsWalkinCustomer
                        ? preSale.Customer.CustomerName
                        : preSale.Customer?.CustomerName ||
                          (preSale.CustomerID ? `Customer #${preSale.CustomerID}` : "-")}
                    </span>
                    {preSale.Customer?.IsWalkinCustomer ? (
                      <span className="secondary-text"> (Walk-in)</span>
                    ) : null}
                  </td>
                  <td className="secondary-text">
                    {preSale.Notes ? (
                      <span className="text-truncate inq-notes-truncate">{preSale.Notes}</span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="text-center">
                    {preSale.IsCompleted ? (
                      <span className="status-badge status-completed">Completed</span>
                    ) : (
                      <span className="status-badge status-pending">Pending</span>
                    )}
                  </td>
                  <td className="text-center">
                    {preSale.ConvertedSOID ? (
                      <Link className="link" to={`/sales-orders/${preSale.ConvertedSOID}`}>
                        <span className="status-badge status-completed">SO #{preSale.ConvertedSOID}</span>
                      </Link>
                    ) : (
                      <span className="secondary-text text-xs">-</span>
                    )}
                  </td>
                  <td className="text-center" title={readiness.detailText}>
                    <div className="delivery-readiness-stack">
                      <StatusBadge label={readiness.shortLabel} tone={readiness.tone} />
                      {readiness.orderedQty > 0 && readiness.deliveryCount > 0 ? (
                        <span className="delivery-readiness-sub">
                          {readiness.completedDeliveredQty}/{readiness.orderedQty} units
                          {readiness.pendingDeliveryCount > 0
                            ? ` · ${readiness.pendingDeliveryCount} pending`
                            : ""}
                        </span>
                      ) : readiness.deliveryCount > 0 ? (
                        <span className="delivery-readiness-sub">
                          {readiness.deliveryCount} del
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => navigate(`/pre-sales/${preSale.PreSaleID}`)}
                      >
                        View
                      </button>
                      <PermissionGate permission="presale.delete">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={() => onDelete(preSale.PreSaleID)}
                          disabled={isDeleting}
                        >
                          {isDeleting ? "Deleting..." : "Delete"}
                        </button>
                      </PermissionGate>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {paginationBar}
    </>
  )
}
