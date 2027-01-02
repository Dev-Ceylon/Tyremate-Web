import { useCallback, useEffect, useState } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { PosReceiptTemplate } from "../models/pos"

interface PosReceiptTemplateModalProps {
  open: boolean
  template: PosReceiptTemplate | null
  onClose: () => void
  onSave: (payload: Partial<PosReceiptTemplate>) => Promise<void>
}

export function PosReceiptTemplateModal({
  open,
  template,
  onClose,
  onSave,
}: PosReceiptTemplateModalProps) {
  const [paperWidthMm, setPaperWidthMm] = useState<80 | 58>(80)
  const [headerTitle, setHeaderTitle] = useState("TyreMate")
  const [subHeader, setSubHeader] = useState("Thank you for your business!")
  const [footerText, setFooterText] = useState("")
  const [showLogo, setShowLogo] = useState(true)
  const [showTaxBreakdown, setShowTaxBreakdown] = useState(true)
  const [showBarcode, setShowBarcode] = useState(true)
  const [showCashier, setShowCashier] = useState(true)
  const [showCustomer, setShowCustomer] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open || !template) return
    setPaperWidthMm(Number(template.PaperWidthMm) === 58 ? 58 : 80)
    setHeaderTitle(template.HeaderTitle || "TyreMate")
    setSubHeader(template.SubHeader || "")
    setFooterText(template.FooterText || "")
    setShowLogo(Boolean(template.ShowLogo))
    setShowTaxBreakdown(Boolean(template.ShowTaxBreakdown))
    setShowBarcode(Boolean(template.ShowBarcode))
    setShowCashier(Boolean(template.ShowCashier))
    setShowCustomer(Boolean(template.ShowCustomer))
  }, [open, template])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setSaving(true)
      try {
        await onSave({
          PaperWidthMm: paperWidthMm,
          HeaderTitle: headerTitle,
          SubHeader: subHeader,
          FooterText: footerText,
          ShowLogo: showLogo,
          ShowTaxBreakdown: showTaxBreakdown,
          ShowBarcode: showBarcode,
          ShowCashier: showCashier,
          ShowCustomer: showCustomer,
        })
      } finally {
        setSaving(false)
      }
    },
    [
      onSave,
      paperWidthMm,
      headerTitle,
      subHeader,
      footerText,
      showLogo,
      showTaxBreakdown,
      showBarcode,
      showCashier,
      showCustomer,
    ],
  )

  return (
    <AppModal
      isOpen={open}
      title="Thermal Receipt Template"
      onClose={onClose}
      closeDisabled={saving}
    >
      <p className="muted-caption">Customize 80 mm / 58 mm receipt layout and preview</p>
      <div className="pos-receipt-editor-grid">
        <form onSubmit={handleSubmit} className="pos-receipt-form">
          <label className="field-group">
            <span>Paper Width</span>
            <select
              className="text-input"
              aria-label="Paper Width"
              value={paperWidthMm}
              onChange={(e) => setPaperWidthMm(Number(e.target.value) === 58 ? 58 : 80)}
            >
              <option value={80}>80 mm (Standard Thermal)</option>
              <option value={58}>58 mm (Compact Thermal)</option>
            </select>
          </label>
          <label className="field-group">
            <span>Header Title</span>
            <input
              type="text"
              className="text-input"
              value={headerTitle}
              onChange={(e) => setHeaderTitle(e.target.value)}
            />
          </label>
          <label className="field-group">
            <span>Sub-header</span>
            <input
              type="text"
              className="text-input"
              value={subHeader}
              onChange={(e) => setSubHeader(e.target.value)}
            />
          </label>
          <label className="field-group">
            <span>Footer Message</span>
            <textarea
              className="text-input"
              rows={2}
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
            />
          </label>

          <div className="pos-checkbox-grid">
            <label className="checkbox-inline">
              <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} />
              <span>Show Shop Header</span>
            </label>
            <label className="checkbox-inline">
              <input type="checkbox" checked={showCustomer} onChange={(e) => setShowCustomer(e.target.checked)} />
              <span>Show Customer</span>
            </label>
            <label className="checkbox-inline">
              <input type="checkbox" checked={showCashier} onChange={(e) => setShowCashier(e.target.checked)} />
              <span>Show Cashier</span>
            </label>
            <label className="checkbox-inline">
              <input type="checkbox" checked={showTaxBreakdown} onChange={(e) => setShowTaxBreakdown(e.target.checked)} />
              <span>Show Tax Info</span>
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="secondary-action" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={saving}>
              {saving ? "Saving…" : "Save Template"}
            </button>
          </div>
        </form>

        <div className="pos-receipt-preview-wrap">
          <div
            className={
              paperWidthMm === 58
                ? "pos-receipt-preview is-58mm"
                : "pos-receipt-preview is-80mm"
            }
          >
            <div className="pos-receipt-center">
              {showLogo ? <strong>{headerTitle || "TyreMate"}</strong> : null}
              {subHeader ? <div className="muted-caption">{subHeader}</div> : null}
            </div>
            <hr className="pos-receipt-divider" />
            <div className="pos-receipt-kv">
              <span>Receipt:</span>
              <span>SO-0001</span>
            </div>
            {showCustomer ? (
              <div className="pos-receipt-kv">
                <span>Customer:</span>
                <span>Walk-in Customer</span>
              </div>
            ) : null}
            {showCashier ? (
              <div className="pos-receipt-kv">
                <span>Cashier:</span>
                <span>Counter 1</span>
              </div>
            ) : null}
            <hr className="pos-receipt-divider" />
            <div className="pos-receipt-kv">
              <span>Sample Item x 2</span>
              <span>5,000.00</span>
            </div>
            <hr className="pos-receipt-divider" />
            <div className="pos-receipt-kv">
              <strong>TOTAL</strong>
              <strong>LKR 5,000.00</strong>
            </div>
            {footerText ? (
              <>
                <hr className="pos-receipt-divider" />
                <div className="pos-receipt-center muted-caption">{footerText}</div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </AppModal>
  )
}
