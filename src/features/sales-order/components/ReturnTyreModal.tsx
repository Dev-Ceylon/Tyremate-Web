import { useCallback, useState } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import {
  SALES_RETURN_TYPE_CODES,
  SALES_RETURN_TYPE_OPTIONS,
  type SalesReturnTypeCode,
} from "../../sales-return/constants/salesReturnTypeConstants"
import type {
  ReturnAllocationItem,
  SOCategory,
  SoBatteryRecord,
  SoTyreRecord,
} from "../models/salesOrder"
import { useTyreReturnAllocations } from "../hooks/useTyreReturnAllocations"

type ReturnableLine = SoTyreRecord | SoBatteryRecord

interface ReturnTyreModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (items: ReturnAllocationItem[], reason?: string, returnType?: SalesReturnTypeCode) => void
  tyre: ReturnableLine | null
  category?: SOCategory
  maxReturnQty: number
  submitting?: boolean
}

function formatLineLabel(line: ReturnableLine, isBattery: boolean): string {
  if (isBattery) {
    const b = line as SoBatteryRecord
    return `${b.Brand || "NA"} / ${b.Model || "NA"} - ${b.Capacity || "NA"} ${b.Voltage || ""}`.trim()
  }
  const t = line as SoTyreRecord
  return `${t.Brand || "NA"} / ${t.Size || "NA"} - ${t.Pattern || "NA"}`
}

export function ReturnTyreModal({
  isOpen,
  onClose,
  onConfirm,
  tyre,
  category = "tyre",
  maxReturnQty,
  submitting = false,
}: ReturnTyreModalProps) {
  const isBattery = category === "battery"
  const [returnType, setReturnType] = useState<SalesReturnTypeCode>(SALES_RETURN_TYPE_CODES.UNUSED)
  const {
    allocations,
    returnItems,
    loading,
    error,
    reason,
    setReason,
    updateReturnQty,
    validateAndGetItems,
  } = useTyreReturnAllocations({
    tyreId: tyre?.ID ?? null,
    category,
    isOpen,
    maxReturnQty,
  })

  const handleConfirmClick = useCallback(() => {
    const itemsToReturn = validateAndGetItems()
    if (!itemsToReturn) return
    onConfirm(itemsToReturn, reason.trim() === "" ? undefined : reason.trim(), returnType)
  }, [validateAndGetItems, reason, returnType, onConfirm])

  if (!tyre) return null

  const lineLabel = formatLineLabel(tyre, isBattery)

  return (
    <AppModal
      isOpen={isOpen}
      title={isBattery ? `Return Battery: ${lineLabel}` : `Return Tyre: ${lineLabel}`}
      onClose={onClose}
    >
      <div className="quick-order-modal-content">
        <div className="login-form">
          <div className="details-summary details-summary-full">
            <div className="summary-item">
              <span className="label">{isBattery ? "Battery:" : "Tyre:"}</span>
              <span className="value">{lineLabel}</span>
            </div>
            <div className="summary-item">
              <span className="label">Original Qty:</span>
              <span className="value">{tyre.Qty}</span>
            </div>
            <div className="summary-item">
              <span className="label">Max Return Qty:</span>
              <span className="value">{maxReturnQty}</span>
            </div>
          </div>

          {loading ? (
            <p className="secondary-text">Loading allocations...</p>
          ) : allocations.length === 0 ? (
            <p className="error-text">
              {isBattery
                ? "No stock allocations found for this battery line."
                : "No stock allocations found for this tyre line."}
            </p>
          ) : (
            <>
              <label className="field-label login-form-full-span">
                Return Type
                <select
                  className="text-input"
                  value={returnType}
                  onChange={(e) => setReturnType(e.target.value as SalesReturnTypeCode)}
                  disabled={submitting}
                >
                  {SALES_RETURN_TYPE_OPTIONS.map((option) => (
                    <option key={option.code} value={option.code}>{option.label}</option>
                  ))}
                </select>
              </label>
              <div className="table-scroll table-scroll-max-h">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>Location</th>
                      <th>{isBattery ? "Batch / Expiry" : "DOT / Batch"}</th>
                      <th className="text-right">Allocated</th>
                      <th className="text-right">Already Returned</th>
                      <th className="text-right">Can Return</th>
                      <th className="text-right">Return Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returnItems.map((item, index) => (
                      <tr key={item.allocationId}>
                        <td>{item.locationName || "N/A"}</td>
                        <td>
                          {isBattery
                            ? [item.batchCode, item.expiryDate].filter(Boolean).join(" · ") || "-"
                            : item.dot || "-"}
                        </td>
                        <td className="text-right">{item.allocatedQty}</td>
                        <td className="text-right">{item.alreadyReturned}</td>
                        <td className="text-right">{item.allocatedQty - item.alreadyReturned}</td>
                        <td className="text-right">
                          <input
                            className="text-input delivery-qty-input"
                            type="number"
                            min={0}
                            max={item.allocatedQty - item.alreadyReturned}
                            value={item.returnQty}
                            onChange={(e) => updateReturnQty(index, Number(e.target.value) || 0)}
                            disabled={submitting || (item.allocatedQty - item.alreadyReturned) <= 0}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <label className="field-label login-form-full-span">
                Reason for Return (Optional)
                <textarea
                  className="text-input"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={submitting}
                />
              </label>

              {error && <p className="error-text login-form-full-span">{error}</p>}
            </>
          )}
        </div>

        <div className="modal-actions modal-actions-mt">
          <button
            type="button"
            className="primary-action"
            onClick={handleConfirmClick}
            disabled={submitting || loading || allocations.length === 0}
          >
            {submitting ? "Returning..." : "Confirm Return"}
          </button>
          <button type="button" className="secondary-action" onClick={onClose} disabled={submitting || loading}>
            Cancel
          </button>
        </div>
      </div>
    </AppModal>
  )
}
