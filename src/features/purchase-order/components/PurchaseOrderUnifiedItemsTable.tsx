import { useCallback, useEffect, useState, type ChangeEvent } from "react"
import { Calendar, Check, PackageCheck, RefreshCw, X } from "lucide-react"
import type { PoItemRecord, PoItemSupplierRecord } from "../models/purchaseOrder"
import { STATUS_CODES } from "../../../shared/constants/statusConstants"
import { StatusBadge } from "../../../shared/ui/StatusBadge"

type PurchaseOrderUnifiedItemsTableProps = {
  items: PoItemRecord[]
  poStatusCode: string
  isUpdatingApproval: boolean
  isUpdatingDeliveryDates: boolean
  onApproveSupplier: (supplierId: number, isApproved: boolean) => void
  onReceiveGrn: (item: PoItemRecord, supplierId: number) => void
  onReassignSupplier: (item: PoItemRecord, supplier: PoItemSupplierRecord) => void
  onUpdateDeliveryDate: (supplierId: number, expectedDeliveryDate: string | null) => Promise<void>
}

function getPoItemStatusMeta(statusCode?: string | null): {
  label: string
  tone: "approved" | "rejected" | "pending" | "completed" | "arrived" | "neutral"
} {
  const normalized = (statusCode || STATUS_CODES.PENDING).toLowerCase()
  switch (normalized) {
    case STATUS_CODES.SENT:
      return { label: "Sent", tone: "neutral" }
    case STATUS_CODES.ARRIVING:
      return { label: "Arriving", tone: "arrived" }
    case STATUS_CODES.ARRIVED:
      return { label: "Arrived", tone: "arrived" }
    case STATUS_CODES.COMPLETED:
      return { label: "Completed", tone: "completed" }
    case STATUS_CODES.DRAFT:
      return { label: "Draft", tone: "neutral" }
    case STATUS_CODES.PENDING:
      return { label: "Pending", tone: "pending" }
    case "app":
      return { label: "Approved", tone: "approved" }
    case "rej":
      return { label: "Rejected", tone: "rejected" }
    default:
      return { label: normalized.toUpperCase(), tone: "neutral" }
  }
}

function formatMoney(value: number | undefined | null): string {
  return `Rs ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

type SupplierAllocationRowProps = {
  item: PoItemRecord
  supplier: PoItemSupplierRecord
  poStatusCode: string
  remainingQty: number
  isUpdatingApproval: boolean
  isUpdatingDeliveryDates: boolean
  onApproveSupplier: (supplierId: number, isApproved: boolean) => void
  onReceiveGrn: (item: PoItemRecord, supplierId: number) => void
  onReassignSupplier: (item: PoItemRecord, supplier: PoItemSupplierRecord) => void
  onUpdateDeliveryDate: (supplierId: number, expectedDeliveryDate: string | null) => Promise<void>
}

function SupplierAllocationRow({
  item,
  supplier,
  poStatusCode,
  remainingQty,
  isUpdatingApproval,
  isUpdatingDeliveryDates,
  onApproveSupplier,
  onReceiveGrn,
  onReassignSupplier,
  onUpdateDeliveryDate,
}: SupplierAllocationRowProps) {
  const [isEditingEta, setIsEditingEta] = useState(false)
  const [etaDraft, setEtaDraft] = useState(supplier.ExpectedDeliveryDate || "")

  useEffect(() => {
    setEtaDraft(supplier.ExpectedDeliveryDate || "")
  }, [supplier.ExpectedDeliveryDate])

  const handleApprove = useCallback(() => {
    onApproveSupplier(supplier.Id, true)
  }, [onApproveSupplier, supplier.Id])

  const handleReject = useCallback(() => {
    onApproveSupplier(supplier.Id, false)
  }, [onApproveSupplier, supplier.Id])

  const handleGrn = useCallback(() => {
    onReceiveGrn(item, supplier.Id)
  }, [item, onReceiveGrn, supplier.Id])

  const handleReassign = useCallback(() => {
    onReassignSupplier(item, supplier)
  }, [item, onReassignSupplier, supplier])

  const handleOpenEtaEdit = useCallback(() => {
    setEtaDraft(supplier.ExpectedDeliveryDate || "")
    setIsEditingEta(true)
  }, [supplier.ExpectedDeliveryDate])

  const handleCancelEtaEdit = useCallback(() => {
    setEtaDraft(supplier.ExpectedDeliveryDate || "")
    setIsEditingEta(false)
  }, [supplier.ExpectedDeliveryDate])

  const handleEtaInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setEtaDraft(e.target.value)
  }, [])

  const handleSaveEta = useCallback(async () => {
    await onUpdateDeliveryDate(supplier.Id, etaDraft.trim() || null)
    setIsEditingEta(false)
  }, [etaDraft, onUpdateDeliveryDate, supplier.Id])

  const isPendingApproval = supplier.IsApproved === null || supplier.IsApproved === undefined
  const isApproved = Number(supplier.IsApproved) === 1
  const canEditDeliveryDate = isApproved && poStatusCode !== STATUS_CODES.COMPLETED
  const canReceiveGrn =
    isApproved && item.StatusCode === STATUS_CODES.ARRIVING && poStatusCode !== STATUS_CODES.COMPLETED
  const canReassign =
    !isPendingApproval && !isApproved && poStatusCode !== STATUS_CODES.COMPLETED && remainingQty > 0

  return (
    <div className="unified-po-supplier-card">
      <div className="unified-po-supplier-meta">
        <span className="unified-po-supplier-name">{supplier.SupplierName}</span>
        <span className="unified-po-qty-pill">Qty {supplier.Qty}</span>
        {isApproved && supplier.ExpectedDeliveryDate && (
          <span className="unified-po-eta-pill">ETA {supplier.ExpectedDeliveryDate}</span>
        )}
        {isApproved && !supplier.ExpectedDeliveryDate && (
          <span className="unified-po-eta-missing">ETA not set</span>
        )}
      </div>
      <div className="unified-po-supplier-actions">
        {isPendingApproval ? (
          <>
            <button
              type="button"
              className="row-action-btn row-action-approve"
              disabled={isUpdatingApproval}
              onClick={handleApprove}
              aria-label={`Approve ${supplier.SupplierName}`}
              title={`Approve ${supplier.SupplierName}`}
            >
              <Check size={14} strokeWidth={2.25} />
              <span>Approve</span>
            </button>
            <button
              type="button"
              className="row-action-btn row-action-remove"
              disabled={isUpdatingApproval}
              onClick={handleReject}
              aria-label={`Reject ${supplier.SupplierName}`}
              title={`Reject ${supplier.SupplierName}`}
            >
              <X size={14} strokeWidth={2.25} />
              <span>Reject</span>
            </button>
          </>
        ) : isApproved ? (
          <StatusBadge label="Approved" tone="approved" />
        ) : (
          <StatusBadge label="Rejected" tone="rejected" />
        )}
        {canEditDeliveryDate && !isEditingEta && (
          <button
            type="button"
            className="row-action-btn row-action-duplicate"
            disabled={isUpdatingDeliveryDates}
            onClick={handleOpenEtaEdit}
            aria-label={`Set delivery date for ${supplier.SupplierName}`}
            title={supplier.ExpectedDeliveryDate ? "Update expected delivery date" : "Set expected delivery date"}
          >
            <Calendar size={13} strokeWidth={2.2} />
            <span>{supplier.ExpectedDeliveryDate ? "Edit ETA" : "Set ETA"}</span>
          </button>
        )}
        {canReassign && (
          <button
            type="button"
            className="row-action-btn row-action-duplicate"
            onClick={handleReassign}
            aria-label={`Reassign supplier for ${supplier.SupplierName}`}
            title="Reassign to a new supplier or resubmit to the same supplier"
          >
            <RefreshCw size={13} strokeWidth={2.2} />
            <span>Reassign</span>
          </button>
        )}
        {canReceiveGrn && (
          <button
            type="button"
            className="row-action-btn row-action-duplicate"
            onClick={handleGrn}
            aria-label={`Receive GRN for ${supplier.SupplierName}`}
          >
            <PackageCheck size={14} strokeWidth={2} />
            <span>Receive GRN</span>
          </button>
        )}
      </div>
      {canEditDeliveryDate && isEditingEta && (
        <div className="unified-po-eta-editor">
          <input
            type="date"
            className="text-input unified-po-eta-input"
            value={etaDraft}
            onChange={handleEtaInputChange}
            disabled={isUpdatingDeliveryDates}
            aria-label={`Expected delivery date for ${supplier.SupplierName}`}
          />
          <button
            type="button"
            className="row-action-btn row-action-approve"
            disabled={isUpdatingDeliveryDates}
            onClick={handleSaveEta}
          >
            <Check size={13} strokeWidth={2.2} />
            <span>{isUpdatingDeliveryDates ? "Saving..." : "Save"}</span>
          </button>
          <button
            type="button"
            className="row-action-btn row-action-remove"
            disabled={isUpdatingDeliveryDates}
            onClick={handleCancelEtaEdit}
          >
            <X size={13} strokeWidth={2.2} />
            <span>Cancel</span>
          </button>
        </div>
      )}
    </div>
  )
}

export function PurchaseOrderUnifiedItemsTable({
  items,
  poStatusCode,
  isUpdatingApproval,
  isUpdatingDeliveryDates,
  onApproveSupplier,
  onReceiveGrn,
  onReassignSupplier,
  onUpdateDeliveryDate,
}: PurchaseOrderUnifiedItemsTableProps) {
  if (items.length === 0) {
    return <p className="empty-state-message">No unified product lines on this purchase order.</p>
  }

  return (
    <div className="table-scroll">
      <table className="product-table">
        <thead>
          <tr>
            <th>Product</th>
            <th>Type</th>
            <th className="text-right">Unit Cost</th>
            <th className="text-right">Disc %</th>
            <th className="text-right">Qty</th>
            <th>Location</th>
            <th>Suppliers</th>
            <th className="text-right">Line Total</th>
            <th>Status</th>
            <th>Readiness</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const suppliers = item.Suppliers || []
            const activeQty = suppliers
              .filter((s) => s.IsApproved === null || s.IsApproved === undefined || Number(s.IsApproved) === 1)
              .reduce((sum, s) => sum + Number(s.Qty || 0), 0)
            const remainingQty = Math.max(0, Number(item.Qty || 0) - activeQty)
            const statusMeta = getPoItemStatusMeta(item.StatusCode)
            const subtitle = [item.ProductBrand, item.ProductModel].filter(Boolean).join(" ")
            const showSubtitle = Boolean(subtitle) && !String(item.ProductName || "").includes(subtitle)

            return (
              <tr key={item.Id}>
                <td>
                  <div className="unified-po-product-cell">
                    <div className="unified-po-product-header">
                      {item.ProductCode && (
                        <span className="unified-po-product-code">{item.ProductCode}</span>
                      )}
                      <span className="unified-po-product-name">{item.ProductName}</span>
                    </div>
                    {showSubtitle && <div className="secondary-text">{subtitle}</div>}
                  </div>
                </td>
                <td>
                  <StatusBadge label={item.ProductTypeName || item.ProductTypeCode || "Product"} tone="neutral" />
                </td>
                <td className="text-right unified-po-amount-cell">{formatMoney(item.UnitPrice)}</td>
                <td className="text-right unified-po-amount-cell">{Number(item.DiscountPercent || 0)}%</td>
                <td className="text-right unified-po-amount-cell">{item.Qty}</td>
                <td>
                  {item.AllocatedLocationName ? (
                    <span className="unified-po-location-pill">{item.AllocatedLocationName}</span>
                  ) : (
                    <StatusBadge label="Unallocated" tone="pending" />
                  )}
                </td>
                <td>
                  {suppliers.length === 0 ? (
                    <span className="secondary-text">No suppliers</span>
                  ) : (
                    <div className="unified-po-supplier-list">
                      {suppliers.map((s) => (
                        <SupplierAllocationRow
                          key={s.Id}
                          item={item}
                          supplier={s}
                          poStatusCode={poStatusCode}
                          remainingQty={remainingQty}
                          isUpdatingApproval={isUpdatingApproval}
                          isUpdatingDeliveryDates={isUpdatingDeliveryDates}
                          onApproveSupplier={onApproveSupplier}
                          onReceiveGrn={onReceiveGrn}
                          onReassignSupplier={onReassignSupplier}
                          onUpdateDeliveryDate={onUpdateDeliveryDate}
                        />
                      ))}
                    </div>
                  )}
                </td>
                <td className="text-right unified-po-amount-cell">
                  <strong>{formatMoney(item.LineTotal)}</strong>
                </td>
                <td>
                  <StatusBadge label={statusMeta.label} tone={statusMeta.tone} />
                </td>
                <td>
                  {item.AllocatedLocationName ? (
                    <StatusBadge label="Ready" tone="approved" />
                  ) : (
                    <StatusBadge label="Needs Location" tone="neutral" />
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
