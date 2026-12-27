import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { INVOICE_STATUS_CODES, type InvoiceDetailedRecord, type InvoiceRecord } from "../../invoice/models/invoice"
import { invoiceService } from "../../invoice/services/invoiceService"
import { useInvoicePaymentForm } from "../../invoice/hooks/useInvoicePaymentForm"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { RecordSoDeliveryPayload, SoDeliveryRecord } from "../models/delivery"

type UseRecordDeliveryInvoiceOptions = {
  salesOrderId: number | null
  hasLinkedInquiry?: boolean
  recordDelivery: (payload: RecordSoDeliveryPayload) => Promise<SoDeliveryRecord>
  refresh: () => Promise<void>
  refreshDeliveries?: () => Promise<void>
  deliveries: SoDeliveryRecord[]
  onDeliveryRecorded?: () => void
}

function formatMoney(value: number) {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function useRecordDeliveryInvoice({
  salesOrderId,
  hasLinkedInquiry = false,
  recordDelivery,
  refresh,
  refreshDeliveries,
  deliveries,
  onDeliveryRecorded,
}: UseRecordDeliveryInvoiceOptions) {
  const { showToast } = useToast()
  const [isRecordingDelivery, setIsRecordingDelivery] = useState(false)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const [preparingPaymentDeliveryId, setPreparingPaymentDeliveryId] = useState<number | null>(null)
  const [deliveryInvoices, setDeliveryInvoices] = useState<Map<number, InvoiceRecord>>(new Map())
  const [invoice, setInvoice] = useState<InvoiceDetailedRecord | null>(null)
  const paymentForm = useInvoicePaymentForm({ totalAmount: invoice?.BalanceDue ?? 0 })
  const fetchSeqRef = useRef(0)

  const deliveryIdKey = useMemo(
    () => deliveries.map((d) => d.ID).join(","),
    [deliveries],
  )

  const refreshDeliveryInvoices = useCallback(async () => {
    const seq = ++fetchSeqRef.current
    const deliveryIds = deliveryIdKey
      ? deliveryIdKey.split(",").map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : []
    if (deliveryIds.length === 0) {
      setDeliveryInvoices(new Map())
      return
    }

    try {
      const invoices = await invoiceService.getBySourceIds("delivery", deliveryIds)
      if (seq !== fetchSeqRef.current) return
      const invoicesByDelivery = new Map<number, InvoiceRecord>()
      invoices.forEach((row) => {
        if (row.SourceID !== null && !invoicesByDelivery.has(row.SourceID)) {
          invoicesByDelivery.set(row.SourceID, row)
        }
      })
      setDeliveryInvoices(invoicesByDelivery)
    } catch {
      if (seq === fetchSeqRef.current) {
        setDeliveryInvoices(new Map())
      }
    }
  }, [deliveryIdKey])

  useEffect(() => {
    void refreshDeliveryInvoices()
  }, [refreshDeliveryInvoices])

  const handleRecordDelivery = useCallback(async (payload: RecordSoDeliveryPayload) => {
    setIsRecordingDelivery(true)
    let deliveryWasRecorded = false
    try {
      const delivery = await recordDelivery(payload)
      deliveryWasRecorded = true
      onDeliveryRecorded?.()

      const isInquiryLinked = hasLinkedInquiry || Number(delivery.IsCompleted ?? 1) === 0
      const gatePassWithheld = Boolean(
        delivery.GatePass && !delivery.GatePass.Issued && !delivery.GatePass.CanIssue,
      )

      // The delivery is always recorded. The gate pass is not, until the
      // hand-over is covered by settled payments.
      if (gatePassWithheld && delivery.GatePass) {
        showToast({
          variant: "info",
          title: "Gate pass withheld",
          message: `Delivery recorded, but LKR ${formatMoney(delivery.GatePass.Shortfall)} is still unpaid. The gate pass will be issued once the payment settles.`,
        })
      }

      const createdInvoice = await invoiceService.generateFromDelivery(delivery.ID)
      setDeliveryInvoices((prev) => {
        const next = new Map(prev)
        next.set(delivery.ID, createdInvoice)
        return next
      })
      await refresh()

      if (isInquiryLinked) {
        if (!gatePassWithheld) {
          showToast({
            variant: "success",
            title: "Delivery created",
            message: "Delivery is pending completion on the linked inquiry.",
          })
        }
        return
      }

      setInvoice(createdInvoice)
      if (createdInvoice.BalanceDue > 0) {
        setIsPaymentModalOpen(true)
      } else if (createdInvoice.AmountPaid > 0) {
        showToast({
          variant: "success",
          title: "Delivery recorded & invoice settled",
          message: `${createdInvoice.InvoiceNumber} was created and fully covered by the sales order advance deposit.`,
        })
      } else {
        showToast({
          variant: "success",
          title: "Delivery recorded",
          message: `${createdInvoice.InvoiceNumber} was created.`,
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: deliveryWasRecorded ? "Delivery recorded, invoice creation failed" : "Delivery failed",
        message: err instanceof Error ? err.message : "Failed to record the delivery and create its invoice.",
      })
    } finally {
      setIsRecordingDelivery(false)
    }
  }, [hasLinkedInquiry, onDeliveryRecorded, recordDelivery, refresh, showToast])

  const handlePayment = useCallback(async (payload: { Payment: unknown }) => {
    if (!invoice) return
    setIsPaying(true)
    try {
      const updatedInvoice = await invoiceService.recordPayment(invoice.InvoiceID, payload)
      if (invoice.SourceType === "delivery" && invoice.SourceID !== null) {
        setDeliveryInvoices((prev) => {
          const next = new Map(prev)
          next.set(invoice.SourceID as number, updatedInvoice)
          return next
        })
      }
      setIsPaymentModalOpen(false)
      setInvoice(null)
      await Promise.all([refresh(), refreshDeliveries?.()])
      showToast({
        variant: "success",
        title: "Payment recorded",
        message: `${updatedInvoice.InvoiceNumber} has been updated.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Payment failed",
        message: err instanceof Error ? err.message : "Failed to record invoice payment.",
      })
    } finally {
      setIsPaying(false)
    }
  }, [invoice, refresh, refreshDeliveries, showToast])

  const openDeliveryPayment = useCallback(async (deliveryId: number) => {
    setPreparingPaymentDeliveryId(deliveryId)
    try {
      const existingInvoice = await invoiceService.generateFromDelivery(deliveryId)
      setDeliveryInvoices((prev) => {
        const next = new Map(prev)
        next.set(deliveryId, existingInvoice)
        return next
      })
      if (existingInvoice.Status === INVOICE_STATUS_CODES.CANCELLED) {
        showToast({
          variant: "error",
          title: "Invoice cancelled",
          message: `${existingInvoice.InvoiceNumber} cannot accept payments.`,
        })
        return
      }

      if (existingInvoice.BalanceDue <= 0) {
        await Promise.all([refresh(), refreshDeliveries?.()])
        showToast({
          variant: "info",
          title: "Invoice already settled",
          message: `${existingInvoice.InvoiceNumber} has no remaining balance.`,
        })
        return
      }

      setInvoice(existingInvoice)
      setIsPaymentModalOpen(true)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Unable to load delivery invoice",
        message: err instanceof Error ? err.message : "Failed to load the invoice for this delivery.",
      })
    } finally {
      setPreparingPaymentDeliveryId(null)
    }
  }, [refresh, refreshDeliveries, showToast])

  const handleClosePayment = useCallback(() => {
    setIsPaymentModalOpen(false)
    setInvoice(null)
  }, [])

  return {
    isRecordingDelivery,
    isPaymentModalOpen,
    isPaying,
    preparingPaymentDeliveryId,
    deliveryInvoices,
    refreshDeliveryInvoices,
    paymentForm,
    handleRecordDelivery,
    handlePayment,
    handleClosePayment,
    openDeliveryPayment,
  }
}
