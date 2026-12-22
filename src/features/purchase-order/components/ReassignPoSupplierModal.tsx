import { useCallback, type ChangeEvent } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import type { PoItemRecord, PoItemSupplierRecord } from "../models/purchaseOrder"
import { useReassignPoSupplierModal } from "../hooks/useReassignPoSupplierModal"

type ReassignPoSupplierModalProps = {
  isOpen: boolean
  item: PoItemRecord | null
  rejectedSupplier: PoItemSupplierRecord | null
  onClose: () => void
  onSubmit: (payload: {
    SupplierId: number
    Qty: number
    UnitCost: number
    ExpectedDeliveryDate: string | null
  }) => Promise<void>
}

export function ReassignPoSupplierModal({
  isOpen,
  item,
  rejectedSupplier,
  onClose,
  onSubmit,
}: ReassignPoSupplierModalProps) {
  const {
    options,
    loadingSuppliers,
    supplierId,
    qtyText,
    unitCostText,
    expectedDeliveryDate,
    maxAssignableQty,
    submitting,
    error,
    handleSupplierChange,
    handleQtyChange,
    handleQtyBlur,
    handleUnitCostChange,
    handleUnitCostBlur,
    handleEtaChange,
    handleSubmit,
  } = useReassignPoSupplierModal({
    isOpen,
    item,
    rejectedSupplier,
    onSubmit,
  })

  const onSupplierSelect = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      handleSupplierChange(Number(e.target.value))
    },
    [handleSupplierChange],
  )

  const onQtyInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleQtyChange(e.target.value)
    },
    [handleQtyChange],
  )

  const onCostInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleUnitCostChange(e.target.value)
    },
    [handleUnitCostChange],
  )

  const onEtaInput = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleEtaChange(e.target.value)
    },
    [handleEtaChange],
  )

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title="Reassign Supplier"
    >
      {loadingSuppliers ? (
        <LoadingState message="Loading suppliers…" />
      ) : (
        <form onSubmit={handleSubmit} className="po-reassign-form">
          <p className="secondary-text">
            Assign a new supplier or re-submit to the same supplier with updated terms.
          </p>
          {item && rejectedSupplier && (
            <div className="po-reassign-summary">
              <div>
                <span className="unified-po-product-code">{item.ProductCode}</span>{" "}
                <strong>{item.ProductName}</strong>
              </div>
              <div className="secondary-text">
                Previously rejected by <strong>{rejectedSupplier.SupplierName}</strong> (Qty {rejectedSupplier.Qty})
              </div>
            </div>
          )}

          {error && <p className="error-text">{error}</p>}

          <div className="po-reassign-fields">
            <label className="form-field">
              <span>Supplier</span>
              <select
                className="text-input"
                value={supplierId || ""}
                onChange={onSupplierSelect}
                disabled={submitting}
                required
              >
                <option value="">Select supplier…</option>
                {options.map((opt) => (
                  <option key={opt.supplierId} value={opt.supplierId}>
                    {opt.supplierName}
                    {opt.isSameRejectedSupplier ? " (Previously Rejected)" : ""}
                    {opt.lastCostPrice !== undefined ? ` — Rs ${opt.lastCostPrice.toLocaleString()}` : ""}
                  </option>
                ))}
              </select>
            </label>

            <div className="po-reassign-two-col">
              <label className="form-field">
                <span>Quantity (Max {maxAssignableQty})</span>
                <input
                  type="number"
                  min={1}
                  max={maxAssignableQty}
                  className="text-input"
                  value={qtyText}
                  onChange={onQtyInput}
                  onBlur={handleQtyBlur}
                  disabled={submitting}
                  required
                />
              </label>

              <label className="form-field">
                <span>Unit Cost (Rs)</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className="text-input"
                  value={unitCostText}
                  onChange={onCostInput}
                  onBlur={handleUnitCostBlur}
                  disabled={submitting}
                  required
                />
              </label>
            </div>

            <label className="form-field">
              <span>Expected Delivery Date (ETA)</span>
              <input
                type="date"
                className="text-input"
                value={expectedDeliveryDate}
                onChange={onEtaInput}
                disabled={submitting}
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={submitting}>
              {submitting ? "Reassigning..." : "Reassign Supplier"}
            </button>
          </div>
        </form>
      )}
    </AppModal>
  )
}
