import { Link } from "@/lib/router"
import { Barcode, MapPin, PauseCircle, Settings2, Store } from "lucide-react"

interface PosRegisterHeaderProps {
  activeLocationName: string
  heldCount: number
  cartItemCount: number
  cartNetTotal: number
  onOpenHeld: () => void
  onOpenReceiptTemplate: () => void
}

export function PosRegisterHeader({
  activeLocationName,
  heldCount,
  cartItemCount,
  cartNetTotal,
  onOpenHeld,
  onOpenReceiptTemplate,
}: PosRegisterHeaderProps) {
  return (
    <section className="page-header panel panel-strong pos-hero-header">
      <div className="pos-hero-top">
        <div className="pos-hero-identity">
          <div className="pos-hero-icon" aria-hidden="true">
            <Store size={22} />
          </div>
          <div>
            <p className="section-label">Fast Counter Checkout</p>
            <h1>POS Register</h1>
            <p className="hero-text">
              Scan barcodes, hold &amp; resume carts, split tenders, and print 80 mm or 58 mm thermal receipts.
            </p>
          </div>
        </div>

        <div className="header-actions pos-header-actions">
          <button
            type="button"
            className="secondary-action"
            onClick={onOpenHeld}
            title="View held carts (F9)"
          >
            <PauseCircle size={16} aria-hidden="true" />
            <span>Held Carts</span>
            <span className={heldCount > 0 ? "pos-held-badge is-active" : "pos-held-badge"}>
              {heldCount}
            </span>
            <kbd className="pos-kbd">F9</kbd>
          </button>
          <Link className="secondary-action" to="/products/labels">
            <Barcode size={16} aria-hidden="true" />
            <span>Barcode Labels</span>
          </Link>
          <button type="button" className="secondary-action" onClick={onOpenReceiptTemplate}>
            <Settings2 size={16} aria-hidden="true" />
            <span>Receipt Template</span>
          </button>
        </div>
      </div>

      <div className="pos-hero-meta-bar">
        <div className="pos-status-pills">
          <span className="pos-status-pill">
            <MapPin size={13} aria-hidden="true" />
            <span>{activeLocationName || "All Locations"}</span>
          </span>
          <span className="pos-status-pill">
            <span className="pos-status-dot" aria-hidden="true" />
            <span>Scanner Ready</span>
          </span>
          <span className="pos-status-pill">
            <span>
              {cartItemCount} {cartItemCount === 1 ? "item" : "items"}
              {cartItemCount > 0 ? ` · LKR ${cartNetTotal.toFixed(2)}` : ""}
            </span>
          </span>
        </div>

        <div className="pos-shortcut-hints" aria-label="Keyboard shortcuts">
          <span><kbd className="pos-kbd">F2</kbd> Search</span>
          <span><kbd className="pos-kbd">F4</kbd> Pay</span>
          <span><kbd className="pos-kbd">F8</kbd> Hold</span>
          <span><kbd className="pos-kbd">F9</kbd> Held</span>
        </div>
      </div>
    </section>
  )
}
