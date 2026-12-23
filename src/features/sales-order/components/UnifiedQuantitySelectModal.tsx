import { useCallback, type ChangeEvent } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import type { ProductRecord } from "../../products/models/productTypes"
import {
  useUnifiedQuantitySelectModal,
  type UnifiedSoLineAllocation,
} from "../hooks/useUnifiedQuantitySelectModal"

type UnifiedQuantitySelectModalProps = {
  isOpen: boolean
  product: ProductRecord | null
  initialQty: number
  initialAllocations: UnifiedSoLineAllocation[]
  onClose: () => void
  onConfirm: (nextQty: number, allocations: UnifiedSoLineAllocation[]) => void
}

export function UnifiedQuantitySelectModal({
  isOpen,
  product,
  initialQty,
  initialAllocations,
  onClose,
  onConfirm,
}: UnifiedQuantitySelectModalProps) {
  const {
    locations,
    loading,
    error,
    requestedQtyText,
    qtyByKey,
    totalAvailable,
    totalSelectedFromStock,
    needToOrderQty,
    handleRequestedQtyChange,
    handleRequestedQtyBlur,
    handleSetEntryQty,
    handleAutoAllocateFifo,
    handleClearSelection,
    handleConfirmClick,
  } = useUnifiedQuantitySelectModal({
    isOpen,
    product,
    initialQty,
    initialAllocations,
    onConfirm,
  })

  const onRequestedQtyInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleRequestedQtyChange(e.target.value)
    },
    [handleRequestedQtyChange],
  )

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={product ? `Select Stock & Batches — ${product.Code}` : "Select Stock & Batches"}
    >
      {loading ? (
        <LoadingState message="Loading storage locations and batches…" />
      ) : (
        <div className="so-batch-modal">
          {product && (
            <div className="po-reassign-summary">
              <div>
                <span className="unified-po-product-code">{product.Code}</span>{" "}
                <strong>{product.Name}</strong>
              </div>
              <div className="secondary-text">
                Available in stock: <strong>{totalAvailable}</strong>
                {" · "}Selected from stock: <strong>{totalSelectedFromStock}</strong>
                {" · "}Need to order: <strong>{needToOrderQty}</strong>
              </div>
            </div>
          )}

          {error && <p className="error-text">{error}</p>}

          <div className="so-batch-modal-toolbar">
            <label className="form-field so-batch-qty-field">
              <span>Order Qty</span>
              <input
                type="number"
                min={1}
                className="text-input input-narrow"
                value={requestedQtyText}
                onChange={onRequestedQtyInput}
                onBlur={handleRequestedQtyBlur}
              />
            </label>
            <div className="so-batch-toolbar-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={handleAutoAllocateFifo}
                disabled={totalAvailable <= 0}
              >
                Auto-Fill FIFO
              </button>
              <button
                type="button"
                className="secondary-action"
                onClick={handleClearSelection}
                disabled={totalSelectedFromStock <= 0}
              >
                Clear
              </button>
            </div>
          </div>

          {locations.length === 0 ? (
            <p className="secondary-text">
              No on-hand stock found for this product. Confirming will mark the full quantity as Need to Order.
            </p>
          ) : (
            <div className="so-batch-location-list">
              {locations.map(({ storage, batches }) => {
                const locAvail = Math.max(0, Number(storage.AvailableQuantity || 0))
                const storageKey = `storage-${storage.Id}`

                return (
                  <div key={storage.Id} className="so-batch-location-card">
                    <div className="so-batch-location-header">
                      <div>
                        <strong>{storage.LocationName || storage.LocationCode || `Location #${storage.LocationId}`}</strong>
                        {storage.BranchName && (
                          <span className="secondary-text"> · {storage.BranchName}</span>
                        )}
                      </div>
                      <span className="unified-po-qty-pill">Available: {locAvail}</span>
                    </div>

                    {batches.length > 0 ? (
                      <div className="so-batch-rows">
                        {batches.map((batch, idx) => {
                          const batchKey = `batch-${storage.Id}-${batch.Id}`
                          const batchAvail = Math.min(locAvail, Math.max(0, Number(batch.Quantity || 0)))
                          const selectedVal = qtyByKey[batchKey] || 0

                          return (
                            <div key={batch.Id} className="so-batch-row">
                              <div className="so-batch-row-info">
                                <span className="unified-po-product-code">
                                  {batch.DotOrSerial || batch.BatchCode || `Batch #${batch.Id}`}
                                </span>
                                {idx === 0 && (
                                  <span className="status-badge status-approved">Oldest (FIFO)</span>
                                )}
                                {batch.ExpiryDate && (
                                  <span className="secondary-text">Exp: {batch.ExpiryDate}</span>
                                )}
                                <span className="secondary-text">Qty: {batch.Quantity}</span>
                              </div>
                              <input
                                type="number"
                                min={0}
                                max={batchAvail}
                                className="text-input input-narrow"
                                value={selectedVal === 0 ? "" : selectedVal}
                                placeholder="0"
                                onChange={(e) => handleSetEntryQty(batchKey, e.target.value, batchAvail)}
                                disabled={batchAvail <= 0}
                                aria-label={`Quantity from batch ${batch.DotOrSerial || batch.BatchCode || batch.Id}`}
                              />
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="so-batch-row">
                        <span className="secondary-text">Standard stock (no batch/DOT tracking)</span>
                        <input
                          type="number"
                          min={0}
                          max={locAvail}
                          className="text-input input-narrow"
                          value={(qtyByKey[storageKey] || 0) === 0 ? "" : qtyByKey[storageKey]}
                          placeholder="0"
                          onChange={(e) => handleSetEntryQty(storageKey, e.target.value, locAvail)}
                          disabled={locAvail <= 0}
                          aria-label={`Quantity from ${storage.LocationName || storage.LocationCode}`}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="primary-action" onClick={handleConfirmClick}>
              Confirm Selection
            </button>
          </div>
        </div>
      )}
    </AppModal>
  )
}
