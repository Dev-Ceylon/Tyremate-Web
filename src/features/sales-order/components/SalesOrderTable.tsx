import { useNavigate } from "@/lib/router"
import type { SoDetailedRecord } from "../models/salesOrder"
import type { SoDeliveryProgress } from "../models/delivery"
import { DeliveryStatusBadge } from "./details/DeliveryStatusBadge"

type SalesOrderTableProps = {
  data: SoDetailedRecord[]
  deletingId: number | null
  onDelete: (id: number) => void
  deliveryProgressMap?: Record<number, SoDeliveryProgress | null>
  pagination: { page: number; limit: number; offset: number; totalPages: number }
  totalCount: number
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

export const SalesOrderTable = ({
  data,
  deletingId,
  onDelete,
  deliveryProgressMap = {},
  pagination,
  totalCount,
  onPageChange,
  onLimitChange,
}: SalesOrderTableProps) => {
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
          of <strong>{totalCount}</strong> sales orders
        </span>
        <div className="limit-selector">
          <label htmlFor="so-limit">Per page:</label>
          <select
            id="so-limit"
            aria-label="Sales orders per page"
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
        <p className="table-empty">No sales orders found.</p>
        {paginationBar}
      </>
    )
  }

  return (
    <>
      <div className="tm-table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>Category</th>
              <th>Customer</th>
              <th className="text-right">Total Sale</th>
              <th className="text-right">Total Discount</th>
              <th className="text-center">Status</th>
              <th className="text-center">Delivery</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data.map((so) => {
              const isDeleting = deletingId === so.SoID
              const progress = deliveryProgressMap[so.SoID] ?? null

              return (
                <tr key={so.SoID}>
                  <td className="mono-text">#{so.SoID}</td>
                  <td className="secondary-text">{so.Date}</td>
                  <td>
                    <span className={`status-badge ${(so.Category || "tyre") === "battery" ? "status-pending" : "status-approved"}`}>
                      {(so.Category || "tyre") === "battery" ? "Batteries" : "Tyres"}
                    </span>
                  </td>
                  <td>
                    <div className="flex-column">
                      <span className="font-medium">{so.CustomerName || "-"}</span>
                      <span className="secondary-text text-xs">{so.CustomerCode}</span>
                    </div>
                  </td>
                  <td className="text-right font-bold">
                    Rs {(so.TotalSale ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="text-right secondary-text">
                    Rs {(so.TotalDiscount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="text-center">
                    <div className="flex-center gap-2">
                      {so.IsAdminApproved ? (
                        <span className="status-badge status-approved">Approved</span>
                      ) : (
                        <span className="status-badge status-pending">Draft</span>
                      )}
                      {so.IsCompleted ? (
                        <span className="status-badge status-completed">Completed</span>
                      ) : (
                        <span className="status-badge status-pending">Not Completed</span>
                      )}
                    </div>
                  </td>
                  <td className="text-center">
                    <DeliveryStatusBadge progress={progress} variant="table" />
                  </td>
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => navigate(`/sales-orders/${so.SoID}`)}
                      >
                        View
                      </button>
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => onDelete(so.SoID)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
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
