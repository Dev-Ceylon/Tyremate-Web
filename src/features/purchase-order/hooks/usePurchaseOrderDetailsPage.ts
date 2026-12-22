import { useCallback, useMemo, useState } from "react"
import { useNavigate } from "@/lib/router"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { STATUS_CODES, type StatusCode } from "../../../shared/constants/statusConstants"
import { formatOrderItemLabel } from "../../../shared/item/models/itemDisplay"
import { poClient } from "../services/poClient"
import { usePurchaseOrderDetails, type PurchaseOrderDisplayRow } from "./usePurchaseOrderDetails"
import { useDeletePurchaseOrder } from "./useDeletePurchaseOrder"
import { usePrintPurchaseOrder } from "./usePrintPurchaseOrder"
import type { PoItemRecord, PoItemSupplierRecord } from "../models/purchaseOrder"

export function usePurchaseOrderDetailsPage() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [goodsReceiptTarget, setGoodsReceiptTarget] = useState<PurchaseOrderDisplayRow | null>(null)
  const [unifiedGrnTarget, setUnifiedGrnTarget] = useState<{ item: PoItemRecord; supplierId: number } | null>(null)
  const [reassignTarget, setReassignTarget] = useState<{
    item: PoItemRecord
    supplier: PoItemSupplierRecord
  } | null>(null)
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null)
  const [isUpdatingUnifiedApproval, setIsUpdatingUnifiedApproval] = useState(false)
  const [isUpdatingUnifiedDeliveryDate, setIsUpdatingUnifiedDeliveryDate] = useState(false)

  const {
    order,
    loading,
    error,
    displayRows,
    goodsReceipts,
    totals,
    isUpdatingApproval,
    isUpdatingDeliveryDates,
    isPostingGoodsReceipt,
    actions,
  } = usePurchaseOrderDetails()

  const { isDeleting, handleDelete: handleDeletePoClick } = useDeletePurchaseOrder(order?.ID ?? null)
  const {
    isPrinting,
    isDownloadingPdf,
    isPrinterModalOpen,
    handlePrint,
    handleDownloadPdf,
    handleClosePrinterModal,
  } = usePrintPurchaseOrder(order?.ID ?? null)

  const handleAssignSuppliersClick = useCallback(() => {
    if (order) navigate(`/purchase-orders/${order.ID}/edit`)
  }, [navigate, order])

  const handleAllocateLocationClick = useCallback(() => {
    if (order) navigate(`/purchase-orders/${order.ID}/allocate`)
  }, [navigate, order])

  const handleBackToListClick = useCallback(() => {
    navigate("/purchase-orders")
  }, [navigate])

  const handleToggleExpansion = useCallback((rowKey: string) => {
    setExpandedRowKey((current) => (current === rowKey ? null : rowKey))
  }, [])

  const handleCreateGoodsReceipt = useCallback((row: PurchaseOrderDisplayRow) => {
    setGoodsReceiptTarget(row)
  }, [])

  const handleCloseGoodsReceipt = useCallback(() => {
    setGoodsReceiptTarget(null)
  }, [])

  const handleUnifiedApproveSupplier = useCallback(async (supplierId: number, isApproved: boolean) => {
    setIsUpdatingUnifiedApproval(true)
    try {
      await poClient.updateItemSupplierApproval(supplierId, isApproved)
      showToast({
        variant: "success",
        title: isApproved ? "Allocation Approved" : "Allocation Rejected",
        message: `Supplier allocation was ${isApproved ? "approved" : "rejected"}.`,
      })
      await actions.refresh({ silent: true })
    } catch (err: any) {
      showToast({
        variant: "error",
        title: "Approval Update Failed",
        message: err?.message || "Failed to update supplier approval.",
      })
    } finally {
      setIsUpdatingUnifiedApproval(false)
    }
  }, [actions, showToast])

  const handleUnifiedReceiveGrn = useCallback((item: PoItemRecord, supplierId: number) => {
    setUnifiedGrnTarget({ item, supplierId })
  }, [])

  const handleCloseUnifiedGrn = useCallback(() => {
    setUnifiedGrnTarget(null)
  }, [])

  const handleOpenReassignSupplier = useCallback(
    (item: PoItemRecord, supplier: PoItemSupplierRecord) => {
      setReassignTarget({ item, supplier })
    },
    [],
  )

  const handleCloseReassignSupplier = useCallback(() => {
    setReassignTarget(null)
  }, [])

  const handleReassignSupplierSubmit = useCallback(
    async (payload: {
      SupplierId: number
      Qty: number
      UnitCost: number
    }) => {
      if (!reassignTarget) return
      await poClient.reassignItemSupplier(reassignTarget.supplier.Id, payload)
      showToast({
        variant: "success",
        title: "Supplier Reassigned",
        message: "A new pending supplier allocation has been created.",
      })
      setReassignTarget(null)
      await actions.refresh({ silent: true })
    },
    [actions, reassignTarget, showToast],
  )

  const handleUpdateUnifiedDeliveryDate = useCallback(
    async (supplierId: number, expectedDeliveryDate: string | null) => {
      setIsUpdatingUnifiedDeliveryDate(true)
      try {
        await poClient.updateItemSupplierDeliveryDates(supplierId, {
          ExpectedDeliveryDate: expectedDeliveryDate,
        })
        showToast({
          variant: "success",
          title: "Delivery Date Updated",
          message: expectedDeliveryDate
            ? `Expected delivery date set to ${expectedDeliveryDate}.`
            : "Expected delivery date cleared.",
        })
        await actions.refresh({ silent: true })
      } catch (err: any) {
        showToast({
          variant: "error",
          title: "Delivery Date Update Failed",
          message: err?.message || "Failed to update expected delivery date.",
        })
        throw err
      } finally {
        setIsUpdatingUnifiedDeliveryDate(false)
      }
    },
    [actions, showToast],
  )

  const handlePrintClick = useCallback(() => {
    handlePrint()
  }, [handlePrint])

  const handleDownloadPdfClick = useCallback(() => {
    handleDownloadPdf()
  }, [handleDownloadPdf])

  const statusCode = (order?.StatusCode as StatusCode) ?? STATUS_CODES.PENDING
  const lineItemCount = order?.Category === "unified" ? (order.Items?.length ?? 0) : displayRows.length

  const goodsReceiptAllocationId = goodsReceiptTarget?.displaySupplier?.ID ?? null

  const goodsReceiptReceivedToDate = useMemo(() => {
    if (!goodsReceiptAllocationId) return 0
    return goodsReceipts
      .filter((receipt) => (receipt.PoBatterySupplierID ?? receipt.PoTyresSupplierID) === goodsReceiptAllocationId)
      .reduce((total, receipt) => total + receipt.ReceivedQty, 0)
  }, [goodsReceiptAllocationId, goodsReceipts])

  const goodsReceiptItemLabel = useMemo(() => {
    if (!order) return ""
    return formatOrderItemLabel(goodsReceiptTarget, order.Category)
  }, [goodsReceiptTarget, order])

  const unifiedGrnProps = useMemo(() => {
    if (!unifiedGrnTarget) return null
    const matchedSupplier = unifiedGrnTarget.item.Suppliers?.find(
      (s) => s.Id === unifiedGrnTarget.supplierId,
    )
    return {
      supplierAllocationId: unifiedGrnTarget.supplierId,
      supplierName: matchedSupplier?.SupplierName ?? "",
      allocationQty: matchedSupplier?.Qty ?? unifiedGrnTarget.item.Qty,
      tyreLabel: `${unifiedGrnTarget.item.ProductCode ?? ""} — ${unifiedGrnTarget.item.ProductName ?? ""}`,
      locationName: unifiedGrnTarget.item.AllocatedLocationName ?? "",
      trackBatch: Boolean(unifiedGrnTarget.item.TrackBatch),
      trackExpiry: Boolean(unifiedGrnTarget.item.TrackExpiry),
    }
  }, [unifiedGrnTarget])

  return {
    order,
    loading,
    error,
    statusCode,
    displayRows,
    goodsReceipts,
    totals,
    lineItemCount,
    expandedRowKey,
    isUpdatingApproval: isUpdatingApproval || isUpdatingUnifiedApproval,
    isUpdatingDeliveryDates: isUpdatingDeliveryDates || isUpdatingUnifiedDeliveryDate,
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
  }
}
