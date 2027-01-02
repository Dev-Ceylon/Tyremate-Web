import { useCallback, useEffect, useMemo, useState } from "react"
import { Plus, Trash2 } from "lucide-react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { PosTenderCode, PosTenderInput } from "../models/pos"
import { computeSplitTenderSummary, roundPosMoney } from "../utils/posCalculations"

interface PosPaymentModalProps {
  open: boolean
  netTotal: number
  submitting: boolean
  onClose: () => void
  onSubmit: (tenders: PosTenderInput[]) => Promise<unknown>
}

const TENDER_OPTIONS: Array<{ code: PosTenderCode; label: string }> = [
  { code: "csh", label: "Cash" },
  { code: "card", label: "Card" },
  { code: "btr", label: "Bank Transfer" },
  { code: "wlt", label: "Wallet" },
  { code: "chq", label: "Cheque" },
]

export function PosPaymentModal({
  open,
  netTotal,
  submitting,
  onClose,
  onSubmit,
}: PosPaymentModalProps) {
  const [tenders, setTenders] = useState<PosTenderInput[]>([
    { paymentTypeCode: "csh", amountTendered: netTotal },
  ])

  useEffect(() => {
    if (open) {
      setTenders([{ paymentTypeCode: "csh", amountTendered: roundPosMoney(netTotal) }])
    }
  }, [open, netTotal])

  const summary = useMemo(
    () => computeSplitTenderSummary(netTotal, tenders),
    [netTotal, tenders],
  )

  const handleAddTender = useCallback(() => {
    const remaining = Math.max(0, summary.remainingDue)
    setTenders((prev) => [
      ...prev,
      { paymentTypeCode: "card", amountTendered: remaining || 0 },
    ])
  }, [summary.remainingDue])

  const handleRemoveTender = useCallback((index: number) => {
    setTenders((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const handleTenderChange = useCallback(
    (index: number, patch: Partial<PosTenderInput>) => {
      setTenders((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)))
    },
    [],
  )

  const handleQuickCash = useCallback((amount: number) => {
    setTenders((prev) => {
      if (prev.length === 0) return [{ paymentTypeCode: "csh", amountTendered: amount }]
      return prev.map((t, i) => (i === 0 ? { ...t, paymentTypeCode: "csh", amountTendered: amount } : t))
    })
  }, [])

  const handleFormSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!summary.canComplete || submitting) return
      await onSubmit(tenders)
    },
    [summary.canComplete, submitting, onSubmit, tenders],
  )

  return (
    <AppModal
      isOpen={open}
      title={`Checkout & Split Tender (LKR ${netTotal.toFixed(2)})`}
      onClose={onClose}
      closeDisabled={submitting}
    >
      <form onSubmit={handleFormSubmit} className="pos-payment-form">
        <div className="pos-quick-cash">
          <button type="button" className="secondary-action" onClick={() => handleQuickCash(netTotal)}>
            Exact (LKR {netTotal.toFixed(2)})
          </button>
          {[1000, 2000, 5000, 10000].map((preset) => (
            <button
              key={preset}
              type="button"
              className="secondary-action"
              onClick={() => handleQuickCash(preset)}
            >
              {preset.toLocaleString()}
            </button>
          ))}
        </div>

        <div className="pos-tender-list">
          {tenders.map((tender, idx) => (
            <div key={idx} className="pos-tender-row">
              <select
                className="text-input"
                aria-label={`Tender ${idx + 1} method`}
                value={tender.paymentTypeCode}
                onChange={(e) =>
                  handleTenderChange(idx, { paymentTypeCode: e.target.value as PosTenderCode })
                }
              >
                {TENDER_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min={0}
                className="text-input"
                aria-label={`Tender ${idx + 1} amount`}
                value={tender.amountTendered}
                onChange={(e) =>
                  handleTenderChange(idx, { amountTendered: Number(e.target.value || 0) })
                }
              />
              <input
                type="text"
                className="text-input"
                placeholder="Ref / Auth #"
                aria-label={`Tender ${idx + 1} reference`}
                value={tender.reference || ""}
                onChange={(e) => handleTenderChange(idx, { reference: e.target.value })}
              />
              {tenders.length > 1 ? (
                <button
                  type="button"
                  className="ghost-danger-btn"
                  onClick={() => handleRemoveTender(idx)}
                  aria-label={`Remove tender ${idx + 1}`}
                >
                  <Trash2 size={14} />
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <button type="button" className="secondary-action" onClick={handleAddTender}>
          <Plus size={14} aria-hidden="true" />
          <span>Split with another method</span>
        </button>

        <div className="pos-payment-totals">
          <div className="pos-summary-row">
            <span>Total Tendered</span>
            <strong>LKR {summary.totalTendered.toFixed(2)}</strong>
          </div>
          <div className="pos-summary-row">
            <span>Remaining Due</span>
            <strong>LKR {summary.remainingDue.toFixed(2)}</strong>
          </div>
          <div className="pos-summary-total">
            <span>Change Due</span>
            <strong>LKR {summary.changeDue.toFixed(2)}</strong>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="secondary-action" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary-action"
            disabled={!summary.canComplete || submitting}
          >
            {submitting ? "Completing…" : "Complete Sale"}
          </button>
        </div>
      </form>
    </AppModal>
  )
}
