import { Link, useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import type { InquiryRecord } from "../models/inquiry"
import { getInquiryDeliveryReadiness } from "../utils/inquiryDeliveryStatus"

type InquiryTableProps = {
  data: InquiryRecord[]
  deletingId: number | null
  onDelete: (id: number) => void
  pagination: { page: number; limit: number; offset: number; totalPages: number }
  totalCount: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

export const InquiryTable = ({
  data,
  deletingId,
  onDelete,
  pagination,
  totalCount,
  onPageChange,
  onLimitChange,
}: InquiryTableProps) => {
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
          of <strong>{totalCount}</strong> inquiries
        </span>
        <div className="limit-selector">
          <label htmlFor="inquiry-limit">Per page:</label>
          <select
            id="inquiry-limit"
            aria-label="Inquiries per page"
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
        <p className="table-empty">No inquiries found.</p>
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
          {data.map((inquiry) => {
            const isDeleting = deletingId === inquiry.InquiryID
            const isBattery = (inquiry.Category || "tyre").toLowerCase() === "battery"
          
            return (
              <tr key={inquiry.InquiryID}>
                <td className="mono-text">#{inquiry.InquiryID}</td>
                <td className="secondary-text">{inquiry.Date}</td>
                <td>
                  <span className={`status-badge ${isBattery ? "status-pending" : "status-approved"}`}>
                    {isBattery ? "Batteries" : "Tyres"}
                  </span>
                </td>
                <td>
                  <span className="font-medium">
                    {inquiry.Customer?.IsWalkinCustomer
                      ? inquiry.Customer.CustomerName
                      : inquiry.Customer?.CustomerName ||
                        (inquiry.CustomerID ? `Customer #${inquiry.CustomerID}` : "-")}
                  </span>
                  {inquiry.Customer?.IsWalkinCustomer ? (
                    <span className="secondary-text"> (Walk-in)</span>
                  ) : null}
                </td>
                <td className="secondary-text">
                  {inquiry.Notes ? (
                    <span className="text-truncate inq-notes-truncate">
                      {inquiry.Notes}
                    </span>
                  ) : (
                    "-"
                  )}
                </td>
                <td className="text-center">
                  {inquiry.IsCompleted ? (
                    <span className="status-badge status-completed">Completed</span>
                  ) : (
                    <span className="status-badge status-pending">Pending</span>
                  )}
                </td>
                <td className="text-center">
                  {inquiry.ConvertedSOID ? (
                    <Link className="link" to={`/sales-orders/${inquiry.ConvertedSOID}`}>
                      <span className="status-badge status-completed">SO #{inquiry.ConvertedSOID}</span>
                    </Link>
                  ) : (
                    <span className="secondary-text text-xs">-</span>
                  )}
                </td>
                <td className="text-center" title={getInquiryDeliveryReadiness(inquiry).detailText}>
                  {(() => {
                    const readiness = getInquiryDeliveryReadiness(inquiry)
                    return (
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
                    )
                  })()}
                </td>
                <td>
                  <div className="table-actions">
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => navigate(`/inquiries/${inquiry.InquiryID}`)}
                    >
                      View
                    </button>
                    <PermissionGate permission="inquiry.delete">
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => onDelete(inquiry.InquiryID)}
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