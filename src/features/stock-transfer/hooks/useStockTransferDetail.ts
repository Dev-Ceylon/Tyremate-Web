import { useCallback, useEffect, useState } from "react"
import { stockTransferService } from "../services/stockTransferService"
import {
  downloadStockTransferPdf,
  printStockTransferNote,
} from "../services/stockTransferPrintService"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { usePrinterStore } from "../../../shared/state/printerStore"
import type {
  ReceiveStockTransferPayload,
  StockTransferRecord,
} from "../models/stockTransfer"

export function useStockTransferDetail(transferId: number | null) {
  const { showToast } = useToast()
  const selectedPrinter = usePrinterStore((s) => s.selectedPrinter)

  const [transfer, setTransfer] = useState<StockTransferRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
  const [isPrinting, setIsPrinting] = useState(false)
  const [isPrinterModalOpen, setPrinterModalOpen] = useState(false)

  const loadTransfer = useCallback(async () => {
    if (!transferId || !Number.isInteger(transferId) || transferId <= 0) {
      setError("Invalid stock transfer ID")
      setTransfer(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const data = await stockTransferService.getById(transferId)
      setTransfer(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stock transfer")
    } finally {
      setLoading(false)
    }
  }, [transferId])

  useEffect(() => {
    void loadTransfer()
  }, [loadTransfer])

  const handleDispatch = useCallback(
    async (vehicleNo?: string, driverName?: string) => {
      if (!transfer) return
      setSubmitting(true)
      try {
        const updated = await stockTransferService.dispatch(transfer.ID, {
          VehicleNo: vehicleNo || undefined,
          DriverName: driverName || undefined,
        })
        setTransfer(updated)
        showToast({
          variant: "success",
          title: "Stock Transfer Dispatched",
          message: `${updated.TransferNo} is now In Transit. Source inventory has been deducted.`,
        })
      } catch (err) {
        showToast({
          variant: "error",
          title: "Dispatch Failed",
          message: err instanceof Error ? err.message : "Failed to dispatch transfer",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [transfer, showToast],
  )

  const handleReceive = useCallback(
    async (payload: ReceiveStockTransferPayload) => {
      if (!transfer) return
      setSubmitting(true)
      try {
        const updated = await stockTransferService.receive(transfer.ID, payload)
        setTransfer(updated)
        showToast({
          variant: "success",
          title:
            updated.Status === "PARTIAL_RECEIVED"
              ? "Transfer Partially Received"
              : "Stock Transfer Received",
          message:
            updated.Status === "PARTIAL_RECEIVED"
              ? `${updated.TransferNo} received with ${updated.TotalVarianceQty} unit(s) variance logged.`
              : `${updated.TransferNo} received in full and credited to destination inventory.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Receive Failed",
          message: err instanceof Error ? err.message : "Failed to confirm receipt",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [transfer, showToast],
  )

  const handleCancel = useCallback(
    async (reason?: string) => {
      if (!transfer) return false
      setSubmitting(true)
      try {
        const updated = await stockTransferService.cancel(transfer.ID, { reason })
        setTransfer(updated)
        showToast({
          variant: "info",
          title: "Stock Transfer Cancelled",
          message:
            transfer.Status === "IN_TRANSIT"
              ? `${updated.TransferNo} cancelled and dispatched stock restored to source location.`
              : `${updated.TransferNo} draft cancelled.`,
        })
        return true
      } catch (err) {
        showToast({
          variant: "error",
          title: "Cancellation Failed",
          message: err instanceof Error ? err.message : "Failed to cancel transfer",
        })
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [transfer, showToast],
  )

  const handleDownloadPdf = useCallback(async () => {
    if (!transfer) return
    setIsDownloadingPdf(true)
    try {
      const result = await downloadStockTransferPdf(transfer)
      if (result?.canceled) return
      showToast({
        variant: "success",
        title: "Transfer Note PDF Ready",
        message: result?.filePath ? `Saved ${result.filePath}` : "STN PDF generated.",
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "PDF Download Failed",
        message: err instanceof Error ? err.message : "Failed to generate STN PDF",
      })
    } finally {
      setIsDownloadingPdf(false)
    }
  }, [transfer, showToast])

  const handlePrint = useCallback(async () => {
    if (!transfer) return
    if (!selectedPrinter) {
      setPrinterModalOpen(true)
      return
    }
    setIsPrinting(true)
    try {
      await printStockTransferNote(transfer, selectedPrinter)
      showToast({
        variant: "success",
        title: "Transfer Note Printed",
        message: `${transfer.TransferNo} sent to ${selectedPrinter}.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Print Failed",
        message: err instanceof Error ? err.message : "Failed to print transfer note",
      })
    } finally {
      setIsPrinting(false)
    }
  }, [transfer, selectedPrinter, showToast])

  return {
    transfer,
    loading,
    submitting,
    error,
    refresh: loadTransfer,
    handleDispatch,
    handleReceive,
    handleCancel,
    isDownloadingPdf,
    handleDownloadPdf,
    isPrinting,
    handlePrint,
    isPrinterModalOpen,
    closePrinterModal: () => setPrinterModalOpen(false),
  }
}
