import { useState, useEffect } from "react"
import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import type { PurchaseOrderLineSupplier } from "../hooks/usePurchaseOrderForm"
import { v4 as uuidv4 } from "uuid"

interface SupplierSelectionModalProps {
  isOpen: boolean
  onClose: () => void
  tyreId?: number
  batteryId?: number
  itemId?: number
  category?: "tyre" | "battery"
  tyreLabel?: string
  itemLabel?: string
  lineQty: number
  existingSuppliers: PurchaseOrderLineSupplier[]
  onConfirm: (suppliers: PurchaseOrderLineSupplier[]) => void
}

export interface SupplierRow {
  rowId: string
  supplierId: number
  supplierName: string
  contact?: string
  stock: number
  catalogPrice: number
  price: number
  discount: number
  qty: number
  isApproved: number | boolean | null
  isExtra?: boolean
}

export function SupplierSelectionModal({
  isOpen,
  onClose,
  tyreId,
  batteryId,
  itemId,
  category = "tyre",
  tyreLabel,
  itemLabel,
  lineQty,
  existingSuppliers,
  onConfirm,
}: SupplierSelectionModalProps) {
  const [loading, setLoading] = useState(false)
  const [suppliers, setSuppliers] = useState<any[]>([])
  const [rows, setRows] = useState<SupplierRow[]>([])
  const [error, setError] = useState<string | null>(null)

  const effectiveItemId = itemId || (category === "battery" ? batteryId : tyreId) || 0
  const effectiveLabel = itemLabel || tyreLabel || (category === "battery" ? "Selected Battery" : "Selected Tyre")

  useEffect(() => {
    if (isOpen && effectiveItemId) {
      void loadSuppliers(effectiveItemId)
    }
  }, [isOpen, effectiveItemId, existingSuppliers])

  const loadSuppliers = async (id: number) => {
    try {
      setLoading(true)
      setError(null)
      const data =
        category === "battery"
          ? await window.api.batterySuppliers.getSuppliersByBatteryId(id)
          : await window.api.tyreSuppliers.getSuppliersByTyreId(id)

      const available = data || []
      setSuppliers(available)

      const initialRows: SupplierRow[] = []

      available.forEach((s: any) => {
        const sId = Number(s.SupplierID)
        const catPrice = Number(s.Price || 0)
        const matches = (existingSuppliers || []).filter((es) => es.SupplierID === sId)
        if (matches.length > 0) {
          matches.forEach((m, idx) => {
            const rowPrice = m.Price && m.Price > 0 ? m.Price : catPrice
            initialRows.push({
              rowId: m.id || uuidv4(),
              supplierId: sId,
              supplierName: s.Name || m.SupplierName || `Supplier #${sId}`,
              contact: s.Contact || "",
              stock: s.AvailableQuantity ?? s.Quantity ?? 0,
              catalogPrice: catPrice,
              price: rowPrice,
              discount: m.Discount ?? 0,
              qty: m.Qty ?? 0,
              isApproved: m.IsApproved ?? null,
              isExtra: idx > 0,
            })
          })
        } else {
          initialRows.push({
            rowId: uuidv4(),
            supplierId: sId,
            supplierName: s.Name || `Supplier #${sId}`,
            contact: s.Contact || "",
            stock: s.AvailableQuantity ?? s.Quantity ?? 0,
            catalogPrice: catPrice,
            price: catPrice,
            discount: 0,
            qty: 0,
            isApproved: null,
            isExtra: false,
          })
        }
      })

      // Preserve any existing assignments for suppliers not in catalog
      ;(existingSuppliers || []).forEach((es, idx) => {
        if (!available.some((s: any) => Number(s.SupplierID) === es.SupplierID)) {
          const rowPrice = es.Price ?? 0
          initialRows.push({
            rowId: es.id || uuidv4(),
            supplierId: es.SupplierID,
            supplierName: es.SupplierName || `Supplier #${es.SupplierID}`,
            contact: "",
            stock: 0,
            catalogPrice: rowPrice,
            price: rowPrice,
            discount: es.Discount ?? 0,
            qty: es.Qty ?? 0,
            isApproved: es.IsApproved ?? null,
            isExtra: idx > 0,
          })
        }
      })

      setRows(initialRows)
    } catch (err: any) {
      setError("Failed to load suppliers")
    } finally {
      setLoading(false)
    }
  }

  // Active allocations exclude rejected ones towards fulfilling required target quantity
  const activeAllocated = rows
    .filter((r) => r.qty > 0 && r.isApproved !== 0 && r.isApproved !== false && r.isApproved !== -1)
    .reduce((sum, r) => sum + r.qty, 0)
  const remainder = Math.max(0, lineQty - activeAllocated)
  const isOverAllocated = activeAllocated > lineQty

  const hasRejectedSuppliers = rows.some(
    (r) => r.qty > 0 && (r.isApproved === 0 || r.isApproved === false || r.isApproved === -1)
  )

  const handleQtyChange = (rowId: string, qty: number) => {
    const val = Math.max(0, qty)
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowId !== rowId) return r
        let newPrice = r.price
        if (val > 0 && !newPrice) {
          newPrice = r.catalogPrice
        }
        return { ...r, qty: val, price: newPrice }
      })
    )
  }

  const handlePriceChange = (rowId: string, price: number) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, price: Math.max(0, price) } : r))
    )
  }

  const handleDiscountChange = (rowId: string, discount: number) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, discount: Math.min(100, Math.max(0, discount)) } : r))
    )
  }

  const handleAddAnother = (supplierId: number) => {
    const sup = suppliers.find((s) => Number(s.SupplierID) === supplierId)
    const existing = rows.find((r) => r.supplierId === supplierId)
    const catPrice = sup?.Price ? Number(sup.Price) : existing?.catalogPrice ?? 0

    const newRow: SupplierRow = {
      rowId: uuidv4(),
      supplierId,
      supplierName: sup?.Name || existing?.supplierName || `Supplier #${supplierId}`,
      contact: sup?.Contact || existing?.contact || "",
      stock: sup?.AvailableQuantity ?? sup?.Quantity ?? existing?.stock ?? 0,
      catalogPrice: catPrice,
      price: existing?.price && existing.price > 0 ? existing.price : catPrice,
      discount: existing?.discount || 0,
      qty: remainder > 0 ? remainder : 1,
      isApproved: null, // Pending status for newly created assignment
      isExtra: true,
    }

    setRows((prev) => {
      // Insert immediately after the last existing row for this supplier
      const lastIndex = prev.map((r) => r.supplierId).lastIndexOf(supplierId)
      if (lastIndex >= 0) {
        const next = [...prev]
        next.splice(lastIndex + 1, 0, newRow)
        return next
      }
      return [...prev, newRow]
    })
  }

  const handleReRequest = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, isApproved: null } : r))
    )
  }

  const handleRemoveRow = (rowId: string) => {
    setRows((prev) => {
      const target = prev.find((r) => r.rowId === rowId)
      if (!target) return prev
      if (target.isExtra) {
        return prev.filter((r) => r.rowId !== rowId)
      }
      // If it's the primary row, clear its allocation
      return prev.map((r) => (r.rowId === rowId ? { ...r, qty: 0, isApproved: null } : r))
    })
  }

  const handleConfirm = () => {
    if (isOverAllocated) {
      return
    }

    const selected: PurchaseOrderLineSupplier[] = rows
      .filter((r) => r.qty > 0)
      .map((r) => ({
        id: r.rowId || uuidv4(),
        SupplierID: r.supplierId,
        SupplierName: r.supplierName,
        Qty: r.qty,
        Price: r.price,
        Discount: r.discount,
        IsApproved: r.isApproved,
      }))

    onConfirm(selected)
    onClose()
  }

  return (
    <AppModal isOpen={isOpen} title="Manage Supplier Allocations" onClose={onClose}>
      <div className="quick-order-modal-content">
        <div className="order-modal-tyre-info">
          <h4>{effectiveLabel}</h4>
          <div className="order-modal-metrics">
            <div>
              <label>Target Line Qty:</label>
              <strong>{lineQty}</strong>
            </div>
            <div>
              <label>Total Allocated:</label>
              <strong className={isOverAllocated ? "text-danger" : ""}>{activeAllocated}</strong>
            </div>
            <div>
              <label>Remainder:</label>
              <strong>{remainder}</strong>
            </div>
          </div>
          {isOverAllocated && (
            <p className="order-modal-warning">
              Total allocated ({activeAllocated}) exceeds line quantity ({lineQty}) by {activeAllocated - lineQty}. Reduce supplier quantities below to continue.
            </p>
          )}
          {hasRejectedSuppliers && (
            <div className="supplier-allocation-alert">
              <span>⚠️ One or more assigned suppliers have rejected this order. Adjust allocations below to reassign.</span>
            </div>
          )}
        </div>

        <div className="supplier-list-container supplier-modal-scroll">
          {loading ? (
            <LoadingState message="Fetching available suppliers…" />
          ) : error ? (
            <p className="supplier-list-error">{error}</p>
          ) : rows.length === 0 ? (
            <p className="supplier-list-empty">No suppliers found for this item.</p>
          ) : (
            <div className="tm-table-scroll">
              <table className="supplier-list-table">
                <thead>
                  <tr>
                    <th>Supplier</th>
                    <th className="supplier-modal-col-status">Status</th>
                    <th className="supplier-modal-col-cat-price">Supplier Price</th>
                    <th className="supplier-modal-col-price">PO Price</th>
                    <th className="supplier-modal-col-disc">Discount (%)</th>
                    <th className="supplier-modal-col-stock">Stock</th>
                    <th className="supplier-modal-col-qty">PO Allocation</th>
                    <th className="supplier-modal-col-action">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const isAllocated = row.qty > 0
                    const isApproved = row.isApproved === 1 || row.isApproved === true
                    const isRejected = row.isApproved === 0 || row.isApproved === false || row.isApproved === -1
                    const isPending = row.isApproved === null
                    const rowClass = isRejected
                      ? "supplier-list-row-rejected"
                      : isApproved
                      ? "supplier-list-row-approved"
                      : ""

                    const supplierRows = rows.filter((r) => r.supplierId === row.supplierId)
                    const assignmentIndex = supplierRows.findIndex((r) => r.rowId === row.rowId) + 1
                    const hasMultipleAssignments = supplierRows.length > 1

                    return (
                      <tr key={row.rowId} className={rowClass}>
                        <td>
                          <strong>{row.supplierName}</strong>
                          {hasMultipleAssignments && (
                            <span className="supplier-assignment-tag">Assignment #{assignmentIndex}</span>
                          )}
                          <br />
                          <small className="secondary-text">{row.contact || "-"}</small>
                        </td>
                        <td className="supplier-modal-col-status">
                          {isAllocated ? (
                            isApproved ? (
                              <span className="status-badge status-approved">Approved</span>
                            ) : isRejected ? (
                              <span className="status-badge status-rejected">Rejected</span>
                            ) : isPending ? (
                              <span className="status-badge status-pending">Pending</span>
                            ) : (
                              <span className="secondary-text">Allocated</span>
                            )
                          ) : (
                            <span className="secondary-text">—</span>
                          )}
                        </td>
                        <td className="supplier-modal-col-cat-price">
                          <strong>
                            {row.catalogPrice > 0
                              ? `Rs ${row.catalogPrice.toLocaleString(undefined, {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}`
                              : "—"}
                          </strong>
                        </td>
                        <td className="supplier-modal-col-price">
                          <input
                            type="text"
                            className="text-input supplier-modal-input-price"
                            inputMode="decimal"
                            value={row.price || ""}
                            placeholder={row.catalogPrice > 0 ? row.catalogPrice.toFixed(2) : "0.00"}
                            onChange={(e) =>
                              handlePriceChange(row.rowId, e.target.value === "" ? 0 : Number(e.target.value))
                            }
                          />
                        </td>
                        <td className="supplier-modal-col-disc">
                          <input
                            type="text"
                            className="text-input supplier-modal-input-disc"
                            inputMode="decimal"
                            value={row.discount || ""}
                            placeholder="0.00"
                            onChange={(e) =>
                              handleDiscountChange(row.rowId, e.target.value === "" ? 0 : Number(e.target.value))
                            }
                          />
                        </td>
                        <td className="supplier-modal-col-stock">{row.stock}</td>
                        <td className="supplier-modal-col-qty">
                          <input
                            type="text"
                            className="text-input supplier-modal-input-qty"
                            inputMode="numeric"
                            value={row.qty || 0}
                            onChange={(e) =>
                              handleQtyChange(row.rowId, e.target.value === "" ? 0 : Number(e.target.value))
                            }
                          />
                        </td>
                        <td className="supplier-modal-col-action">
                          <div className="table-actions">
                            {isRejected && (
                              <button
                                type="button"
                                className="table-action secondary-action"
                                onClick={() => handleReRequest(row.rowId)}
                                title="Reset rejection and re-request this supplier"
                              >
                                Re-request
                              </button>
                            )}
                            {(isAllocated || isRejected) && (
                              <button
                                type="button"
                                className="table-action secondary-action"
                                onClick={() => handleAddAnother(row.supplierId)}
                                title="Create another assignment for this supplier"
                              >
                                + Another
                              </button>
                            )}
                            {row.isExtra && (
                              <button
                                type="button"
                                className="table-action secondary-action text-danger"
                                onClick={() => handleRemoveRow(row.rowId)}
                                title="Remove this assignment"
                              >
                                ✕
                              </button>
                            )}
                            {!isAllocated && !isRejected && !row.isExtra && (
                              <span className="secondary-text">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-actions supplier-modal-actions">
          <button
            type="button"
            className="primary-action"
            onClick={handleConfirm}
            disabled={loading || isOverAllocated}
          >
            Update Allocations
          </button>
          <button type="button" className="secondary-action" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </AppModal>
  )
}
