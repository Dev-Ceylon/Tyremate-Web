import { useCallback } from "react"
import type { PoItemRecord } from "../models/purchaseOrder"
import { STATUS_CODES } from "../../../shared/constants/statusConstants"

type PurchaseOrderUnifiedItemsTableProps = {
  items: PoItemRecord[]
  poStatusCode: string
  isUpdatingApproval: boolean
  onApproveSupplier: (supplierId: number, isApproved: boolean) => void
  onReceiveGrn: (item: PoItemRecord, supplierId: number) => void
}

export function PurchaseOrderUnifiedItemsTable({
  items,
  poStatusCode,
  isUpdatingApproval,
  onApproveSupplier,
  onReceiveGrn,
}: PurchaseOrderUnifiedItemsTableProps) {
  const handleApproveClick = useCallback(
    (supplierId: number) => {
      onApproveSupplier(supplierId, true)
    },
    [onApproveSupplier],
  )

  const handleRejectClick = useCallback(
    (supplierId: number) => {
      onApproveSupplier(supplierId, false)
    },
    [onApproveSupplier],
  )

  const handleGrnClick = useCallback(
    (item: PoItemRecord, supplierId: number) => {
      onReceiveGrn(item, supplierId)
    },
    [onReceiveGrn],
  )

  if (items.length === 0) {
    return <p className="empty-state-message">No unified product lines on this purchase order.</p>
  }

  return (
    <div className="table-scroll">
      <table className="product-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>Type</th>
            <th className="text-right">Unit Cost</th>
            <th className="text-right">Disc %</th>
            <th className="text-right">Qty</th>
            <th>Location</th>
            <th>Suppliers</th>
            <th className="text-right">Line Total</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const suppliers = item.Suppliers || []
            return (
              <tr key={item.Id}>
                <td>
                  <strong>{item.ProductCode}</strong> — {item.ProductName}
                  {(item.ProductBrand || item.ProductModel) && (
                    <div className="secondary-text">
                      {[item.ProductBrand, item.ProductModel].filter(Boolean).join(" ")}
                    </div>
                  )}
                </td>
                <td>
                  <span className="status-badge status-badge-neutral">{item.ProductTypeName || item.ProductTypeCode}</span>
                </td>
                <td className="text-right">Rs {Number(item.UnitPrice || 0).toFixed(2)}</td>
                <td className="text-right">{Number(item.DiscountPercent || 0)}%</td>
                <td className="text-right">{item.Qty}</td>
                <td>{item.AllocatedLocationName || <span className="secondary-text">Unallocated</span>}</td>
                <td>
                  {suppliers.length === 0 ? (
                    <span className="secondary-text">No suppliers</span>
                  ) : (
                    <div className="unified-po-supplier-list">
                      {suppliers.map((s) => (
                        <div key={s.Id} className="unified-po-supplier-row">
                          <span>
                            {s.SupplierName} ({s.Qty})
                            {s.ExpectedDeliveryDate ? ` • ETA ${s.ExpectedDeliveryDate}` : ""}
                          </span>
                          <span className="unified-po-supplier-actions">
                            {s.IsApproved === null || s.IsApproved === undefined ? (
                              <>
                                <button
                                  type="button"
                                  className="text-link"
                                  disabled={isUpdatingApproval}
                                  onClick={() => handleApproveClick(s.Id)}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="text-link danger-text"
                                  disabled={isUpdatingApproval}
                                  onClick={() => handleRejectClick(s.Id)}
                                >
                                  Reject
                                </button>
                              </>
                            ) : Number(s.IsApproved) === 1 ? (
                              <span className="status-badge status-badge-success">Approved</span>
                            ) : (
                              <span className="status-badge status-badge-danger">Rejected</span>
                            )}
                            {Number(s.IsApproved) === 1 &&
                              item.StatusCode === STATUS_CODES.ARRIVING &&
                              poStatusCode !== STATUS_CODES.COMPLETED && (
                                <button
                                  type="button"
                                  className="secondary-action"
                                  onClick={() => handleGrnClick(item, s.Id)}
                                >
                                  Receive GRN
                                </button>
                              )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
                <td className="text-right">
                  <strong>Rs {Number(item.LineTotal || 0).toFixed(2)}</strong>
                </td>
                <td>{item.StatusCode || "pnd"}</td>
                <td>
                  {item.AllocatedLocationName ? "Ready" : "Needs Location"}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
