import { usePurchaseOrderDetailsPage } from "../hooks/usePurchaseOrderDetailsPage"
import { PrinterModal } from "../../printer/components/PrinterModal"
import { STATUS_CODES } from "../../../shared/constants/statusConstants"
import { PO_EDITABLE_STATUSES, PO_LOCATION_ALLOCATABLE_STATUSES, PO_DELETABLE_STATUSES } from "../constants/poStatusConstants"
import { OrderSummaryCard } from "../components/OrderSummaryCard"
import { ProcurementValueCard } from "../components/ProcurementValueCard"
import { PurchaseOrderLineRow } from "../components/PurchaseOrderLineRow"
import { PurchaseOrderUnifiedItemsTable } from "../components/PurchaseOrderUnifiedItemsTable"
import { ReassignPoSupplierModal } from "../components/ReassignPoSupplierModal"
import { GoodsReceiptModal } from "../../goods-receipt/components/GoodsReceiptModal"
import { LinkedInquiriesCard } from "../../inquiry/components/LinkedInquiriesCard"
import { LoadingState } from "../../../shared/ui/progress"

export default function PurchaseOrderDetailsPage() {
  const {
    order,
    loading,
    error,
    statusCode,
    displayRows,
    goodsReceipts,
    totals,
    lineItemCount,
    expandedRowKey,
    isUpdatingApproval,
    isUpdatingDeliveryDates,
    isPostingGoodsReceipt,
    isDeleting,
    isPrinting,
    isDownloadingPdf,
    isPrinterModalOpen,
    goodsReceiptTarget,
    goodsReceiptAllocationId,
    goodsReceiptReceivedToDate,
    goodsReceiptItemLabel,
    unifiedGrnProps,
    reassignTarget,
    actions,
    handleAssignSuppliersClick,
    handleAllocateLocationClick,
    handleBackToListClick,
    handleDeletePoClick,
    handlePrintClick,
    handleDownloadPdfClick,
    handleClosePrinterModal,
    handleToggleExpansion,
    handleCreateGoodsReceipt,
    handleCloseGoodsReceipt,
    handleUnifiedApproveSupplier,
    handleUnifiedReceiveGrn,
    handleCloseUnifiedGrn,
    handleOpenReassignSupplier,
    handleCloseReassignSupplier,
    handleReassignSupplierSubmit,
    handleUpdateUnifiedDeliveryDate,
  } = usePurchaseOrderDetailsPage()

  if (loading) return <main className="app-shell"><LoadingState message="Loading order details…" /></main>
  if (error || !order) return <main className="app-shell"><p className="hero-text error-text">{error || "Purchase order not found"}</p></main>

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Purchase Order Detail</p>
          <h1>PO #{order.ID}</h1>
          <p className="hero-text">Overview of supplier procurement requirements and allocation status.</p>
        </div>
        <div className="header-actions">
          {statusCode === STATUS_CODES.PENDING && !order.SupplierFeedback && (
            <span className="secondary-text">Awaiting supplier feedback before sending</span>
          )}
          {PO_EDITABLE_STATUSES.includes(statusCode) && (
            <button className="secondary-action" onClick={handleAssignSuppliersClick}>
              Assign Suppliers
            </button>
          )}
          {PO_LOCATION_ALLOCATABLE_STATUSES.includes(statusCode) && (
            <button className="secondary-action" onClick={handleAllocateLocationClick}>
              Allocate Location
            </button>
          )}
          {PO_DELETABLE_STATUSES.includes(statusCode) && (
            <button
              className="danger-action"
              onClick={handleDeletePoClick}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete PO"}
            </button>
          )}
          <button className="secondary-action" onClick={handlePrintClick} disabled={isPrinting}>
            {isPrinting ? "Printing..." : "Print"}
          </button>
          <button className="secondary-action" onClick={handleDownloadPdfClick} disabled={isDownloadingPdf}>
            {isDownloadingPdf ? "Preparing PDF..." : "Download PDF"}
          </button>
          <button className="secondary-action" onClick={handleBackToListClick}>
            Back to List
          </button>
        </div>
      </section>

      <section className="content-grid">
        <OrderSummaryCard order={order} />
        <ProcurementValueCard totals={totals} />
      </section>

      <section className="table-panel panel panel-strong mt-6">
        <div className="table-panel-header">
          <h2>
            {order.Category === "unified"
              ? "Product Line Items"
              : order.Category === "battery"
                ? "Battery Line Items"
                : "Tyre Line Items"}
          </h2>
          <div className="header-actions">
            {PO_EDITABLE_STATUSES.includes(statusCode) && (
              <button className="secondary-action" onClick={handleAssignSuppliersClick}>
                Assign Suppliers
              </button>
            )}
            <span className="stat-badge">
              {lineItemCount} allocation{lineItemCount !== 1 ? "s" : ""}
            </span>
            <span className="stat-badge">
              Rs {totals.netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
        {order.Category === "unified" ? (
          <PurchaseOrderUnifiedItemsTable
            items={order.Items ?? []}
            poStatusCode={statusCode}
            isUpdatingApproval={isUpdatingApproval}
            isUpdatingDeliveryDates={isUpdatingDeliveryDates}
            onApproveSupplier={handleUnifiedApproveSupplier}
            onReceiveGrn={handleUnifiedReceiveGrn}
            onReassignSupplier={handleOpenReassignSupplier}
            onUpdateDeliveryDate={handleUpdateUnifiedDeliveryDate}
          />
        ) : (
          <div className="table-scroll">
            <table className="product-table">
              <thead>
                <tr>
                  <th>{order.Category === "battery" ? "Battery (Brand / Model / Spec)" : "Tyre (Brand / Size / Pattern)"}</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Disc %</th>
                  <th className="text-right">Qty</th>
                  <th>Line Status</th>
                  <th>Supplier Allocations</th>
                  <th>Location</th>
                  <th className="text-right">Line Total</th>
                  {order.StatusCode !== STATUS_CODES.COMPLETED && <th>Supplier Status</th>}
                </tr>
              </thead>
              <tbody>
                {displayRows.map((row) => (
                  <PurchaseOrderLineRow
                    key={row.rowKey}
                    row={row}
                    poStatusCode={statusCode}
                    isUpdatingApproval={isUpdatingApproval}
                    isUpdatingDeliveryDates={isUpdatingDeliveryDates}
                    isExpanded={expandedRowKey === row.rowKey}
                    onToggleExpand={handleToggleExpansion}
                    onUpdateApproval={actions.updateApproval}
                    onUpdateSupplierDates={actions.updateSupplierDates}
                    onCreateGoodsReceipt={handleCreateGoodsReceipt}
                    goodsReceipts={goodsReceipts}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <LinkedInquiriesCard inquiries={order.LinkedInquiries} />

      <PrinterModal
        isOpen={isPrinterModalOpen}
        onClose={handleClosePrinterModal}
      />
      <GoodsReceiptModal
        isOpen={goodsReceiptTarget !== null}
        poId={order.ID}
        category={order.Category}
        supplierAllocationId={goodsReceiptAllocationId}
        supplierName={goodsReceiptTarget?.displaySupplier?.SupplierName ?? ""}
        tyreLabel={goodsReceiptItemLabel}
        allocationQty={goodsReceiptTarget?.displaySupplier?.Qty ?? 0}
        receivedToDate={goodsReceiptReceivedToDate}
        locationName={goodsReceiptTarget?.LocationName ?? ""}
        isSaving={isPostingGoodsReceipt}
        onClose={handleCloseGoodsReceipt}
        onPost={actions.postGoodsReceipt}
      />
      {unifiedGrnProps && (
        <GoodsReceiptModal
          isOpen
          poId={order.ID}
          category="unified"
          trackBatch={unifiedGrnProps.trackBatch}
          trackExpiry={unifiedGrnProps.trackExpiry}
          supplierAllocationId={unifiedGrnProps.supplierAllocationId}
          supplierName={unifiedGrnProps.supplierName}
          tyreLabel={unifiedGrnProps.tyreLabel}
          allocationQty={unifiedGrnProps.allocationQty}
          receivedToDate={0}
          locationName={unifiedGrnProps.locationName}
          isSaving={isPostingGoodsReceipt}
          onClose={handleCloseUnifiedGrn}
          onPost={actions.postGoodsReceipt}
        />
      )}
      <ReassignPoSupplierModal
        isOpen={reassignTarget !== null}
        item={reassignTarget?.item ?? null}
        rejectedSupplier={reassignTarget?.supplier ?? null}
        onClose={handleCloseReassignSupplier}
        onSubmit={handleReassignSupplierSubmit}
      />
    </main>
  )
}
