import { Trash2 } from "lucide-react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import type { PosHeldCartRecord } from "../models/pos"

interface PosHeldCartsModalProps {
  open: boolean
  heldCarts: PosHeldCartRecord[]
  onClose: () => void
  onResume: (held: PosHeldCartRecord) => void
  onDelete: (id: number) => void
}

export function PosHeldCartsModal({
  open,
  heldCarts,
  onClose,
  onResume,
  onDelete,
}: PosHeldCartsModalProps) {
  return (
    <AppModal
      isOpen={open}
      title="Held Carts"
      onClose={onClose}
    >
      <p className="muted-caption">Resume a parked checkout or clear old holds</p>
      {heldCarts.length === 0 ? (
        <div className="empty-state">No held carts right now.</div>
      ) : (
        <div className="pos-held-list">
          {heldCarts.map((held) => (
            <div key={held.Id} className="pos-held-row">
              <div>
                <strong>{held.Label || `Hold #${held.Id}`}</strong>
                <span className="muted-caption">
                  {(held.Cart?.items || []).length} line(s) · Updated {held.UpdatedAt}
                </span>
              </div>
              <div className="table-actions">
                <button
                  type="button"
                  className="primary-action"
                  onClick={() => onResume(held)}
                >
                  Resume
                </button>
                <button
                  type="button"
                  className="ghost-danger-btn"
                  onClick={() => onDelete(held.Id)}
                  aria-label={`Delete held cart ${held.Id}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppModal>
  )
}
