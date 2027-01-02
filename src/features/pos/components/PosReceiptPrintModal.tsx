import { useCallback, useMemo, useRef } from "react"
import { Printer } from "lucide-react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { PosCheckoutResult } from "../models/pos"
import { buildThermalReceiptHtml } from "../utils/posCalculations"

interface PosReceiptPrintModalProps {
  result: PosCheckoutResult | null
  onClose: () => void
}

export function PosReceiptPrintModal({ result, onClose }: PosReceiptPrintModalProps) {
  const frameRef = useRef<HTMLIFrameElement | null>(null)

  const receiptHtml = useMemo(
    () => (result ? buildThermalReceiptHtml(result) : ""),
    [result],
  )

  const handlePrint = useCallback(() => {
    frameRef.current?.contentWindow?.print()
  }, [])

  return (
    <AppModal
      isOpen={Boolean(result)}
      title={result ? `Receipt — ${result.so.SoNumber}` : "Receipt"}
      onClose={onClose}
    >
      {result && result.changeDue > 0 ? (
        <p className="muted-caption">Change Due: LKR {result.changeDue.toFixed(2)}</p>
      ) : null}
      {result ? (
        <div className="pos-print-modal-body">
          <iframe
            ref={frameRef}
            title="Thermal receipt preview"
            srcDoc={receiptHtml}
            className="pos-receipt-iframe"
          />
          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose}>
              New Sale
            </button>
            <button type="button" className="primary-action" onClick={handlePrint}>
              <Printer size={15} aria-hidden="true" />
              <span>Print Receipt</span>
            </button>
          </div>
        </div>
      ) : null}
    </AppModal>
  )
}
