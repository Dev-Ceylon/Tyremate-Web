"use client"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import type { ProductStorageBatchRecord, ProductStorageRecord } from "../../products/models/productTypes"

interface ProductStorageBatchesDialogProps {
  storage: ProductStorageRecord | null
  batches: ProductStorageBatchRecord[]
  loading: boolean
  onClose: () => void
}

export function ProductStorageBatchesDialog({
  storage,
  batches,
  loading,
  onClose,
}: ProductStorageBatchesDialogProps) {
  return (
    <AppModal
      isOpen={Boolean(storage)}
      title={storage ? `Batches — ${storage.ProductCode} (${storage.LocationName})` : "Batches"}
      onClose={onClose}
    >
      {loading ? (
        <LoadingState message="Loading batches…" />
      ) : batches.length === 0 ? (
        <p className="table-empty">No active batches at this location.</p>
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Batch Code</th>
                <th>DOT / Serial</th>
                <th>Expiry</th>
                <th>Last Recharged</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Unit Cost</th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => (
                <tr key={b.Id}>
                  <td>
                    <span className="mono-text catalog-code-pill">{b.BatchCode || `#${b.Id}`}</span>
                  </td>
                  <td className="mono-text">{b.DotOrSerial || "-"}</td>
                  <td>{b.ExpiryDate || "-"}</td>
                  <td>{b.LastRechargedDate || "-"}</td>
                  <td className="text-right mono-text">
                    <strong>{b.Quantity}</strong>
                  </td>
                  <td className="text-right mono-text">
                    Rs {Number(b.UnitCost || 0).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppModal>
  )
}
