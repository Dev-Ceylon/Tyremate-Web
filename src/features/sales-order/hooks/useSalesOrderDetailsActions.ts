import { useCallback, useState } from "react"
import type { SalesOrderPaymentPayload } from "../models/payment"
import type { SoBatteryRecord, SoDetailedRecord, SoTyreRecord, ReturnAllocationItem } from "../models/salesOrder"
import type { SoDeliveryProgress, SoDeliveryRecord } from "../models/delivery"
import { PAYMENT_TYPE_CODES } from "../../../shared/payment/constants/paymentTypeConstants"
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useSalesOrderPaymentForm } from "./useSalesOrderPaymentForm"
import { salesOrderService } from "../services/salesOrderService"
import { salesReturnService } from "../../sales-return/services/salesReturnService"

type Options = {
  order: SoDetailedRecord | null
  deliveries?: SoDeliveryRecord[]
  deliveryProgress?: SoDeliveryProgress | null
  makePayment: (payment: SalesOrderPaymentPayload) => Promise<boolean>
  completeChequePayment: (paymentId: number) => Promise<boolean>
  refreshOrder: () => Promise<void>
  refreshDeliveries: () => Promise<void>
  refreshDeliveryInvoices?: () => Promise<void>
}

export function useSalesOrderDetailsActions({
  order,
  deliveries = [],
  deliveryProgress,
  makePayment,
  completeChequePayment,
  refreshOrder,
  refreshDeliveries,
  refreshDeliveryInvoices,
}: Options) {
  const confirm = useConfirm()
  const { showToast } = useToast()
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false)
  const [tyreToReturn, setTyreToReturn] = useState<(SoTyreRecord | SoBatteryRecord) | null>(null)
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)
  const [issuingGatePassId, setIssuingGatePassId] = useState<number | null>(null)

  const netTotal = (order?.TotalSale ?? 0) - (order?.TotalDiscount ?? 0)
  const paymentAmount = order
    ? (order.RemainingAmount ?? (order.TotalSale ?? 0) - (order.TotalDiscount ?? 0))
    : 0
  const paymentForm = useSalesOrderPaymentForm({ totalAmount: paymentAmount })

  const hasChequePayment = order?.Payments?.some(
    (payment) => payment.PaymentTypeCode === PAYMENT_TYPE_CODES.CHEQUE,
  ) ?? false
  const showMakePaymentButton = order?.IsPaymentCompleted !== 1 && !hasChequePayment
  const isLinkedInquiry = (order?.LinkedInquiries?.length ?? 0) > 0
  const isInquiryDeliverySatisfied =
    !isLinkedInquiry || Boolean(deliveryProgress?.IsFullyDelivered)
  const showCompleteSalesOrderButton = Boolean(
    order &&
      (order.PO?.IsPOArrived ?? true) &&
      order.IsPaymentCompleted === 1 &&
      order.IsCompleted !== 1 &&
      isInquiryDeliverySatisfied,
  )

  const handleMakePayment = useCallback(async (payload: SalesOrderPaymentPayload) => {
    setIsSubmittingPayment(true)
    try {
      const isAdvance = (deliveries?.length ?? 0) === 0
      if (await makePayment({ ...payload, IsAdvance: isAdvance })) {
        setIsPaymentModalOpen(false)
        showToast({
          variant: "success",
          title: "Payment recorded",
          message: "Print or download the customer receipt from this payment's card below.",
        })
        // Settling a payment can release a withheld gate pass and settle invoices,
        // so refresh the delivery rows and invoices to show the new state immediately.
        await Promise.all([refreshDeliveries(), refreshDeliveryInvoices?.()])
      }
    } finally {
      setIsSubmittingPayment(false)
    }
  }, [makePayment, refreshDeliveries, refreshDeliveryInvoices, showToast])

  const handleOpenReturnModal = useCallback(async (line: SoTyreRecord | SoBatteryRecord) => {
    if (!order?.SoID) return
    try {
      const alreadyReturned = Number(line.returnedQty) || 0
      const maxQty = Math.max(0, (Number(line.Qty) || 0) - alreadyReturned)
      if (maxQty <= 0) {
        showToast({
          variant: "info",
          title: "Nothing to return",
          message: "This line has no returnable quantity left.",
        })
        return
      }
      setTyreToReturn({ ...line, maxReturnQty: maxQty } as (SoTyreRecord | SoBatteryRecord) & { maxReturnQty?: number })
      setIsReturnModalOpen(true)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Error",
        message: err instanceof Error ? err.message : "Failed to check returnable quantity",
      })
    }
  }, [order?.SoID, showToast])

  const handleCloseReturnModal = useCallback(() => {
    setIsReturnModalOpen(false)
    setTyreToReturn(null)
  }, [])

  const handleConfirmReturn = useCallback(async (items: ReturnAllocationItem[], reason?: string, returnType = "UNUSED") => {
    if (!order || !tyreToReturn) return

    const isBattery = order.Category === "battery"
    const totalReturnQty = items.reduce((sum, i) => sum + i.returnQty, 0)
    const itemLabel = isBattery
      ? `${(tyreToReturn as SoBatteryRecord).Brand || "NA"} / ${(tyreToReturn as SoBatteryRecord).Model || "NA"}`
      : `${(tyreToReturn as SoTyreRecord).Brand || "NA"} / ${(tyreToReturn as SoTyreRecord).Size || "NA"} - ${(tyreToReturn as SoTyreRecord).Pattern || "NA"}`

    const confirmed = await confirm({
      title: isBattery ? "Confirm Battery Return" : "Confirm Return",
      message: `Receive ${totalReturnQty} ${isBattery ? "battery(ies)" : "tyre(s)"} from ${itemLabel} into quarantine for inspection?`,
      confirmLabel: "Receive into Quarantine",
      danger: false,
    })

    if (!confirmed) return

    setIsSubmittingPayment(true)
    try {
      const created = await salesReturnService.createRequest({
        soId: order.SoID,
        returnType,
        notes: reason,
        lines: items.map((item) =>
          isBattery
            ? {
                soBatteryId: tyreToReturn.ID,
                returnedQty: item.returnQty,
                unitPrice: tyreToReturn.Price,
                discount: tyreToReturn.Discount,
                returnReason: reason,
                batteryAllocationId: item.allocationId,
                batteryStorageManagerId: item.storageManagerId,
                batteryStorageManagerBatchId: item.storageManagerBatchId,
                serialNo: null,
              }
            : {
                soTyreId: tyreToReturn.ID,
                returnedQty: item.returnQty,
                unitPrice: tyreToReturn.Price,
                discount: tyreToReturn.Discount,
                returnReason: reason,
                allocationId: item.allocationId,
                storageManagerId: item.storageManagerId,
                storageManagerBatchId: item.storageManagerBatchId,
                serialNo: null,
              }
        ),
      })
      if (!created?.SalesReturnID) throw new Error("Return request was not created")
      setIsReturnModalOpen(false)
      await refreshOrder()
      showToast({
        variant: "success",
        title: "Return received into quarantine",
        message: `${created.ReturnNo} is awaiting inspection. No saleable stock was increased.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Return could not be recorded",
        message: err instanceof Error ? err.message : "Failed to create sales return",
      })
    } finally {
      setIsSubmittingPayment(false)
      setTyreToReturn(null)
    }
  }, [order, tyreToReturn, confirm, showToast, refreshOrder])

  const handleCompleteCheque = useCallback(async (paymentId?: number) => {
    if (!paymentId) return
    const confirmed = await confirm({
      title: "Mark Cheque as Collected",
      message: "Are you sure you want to mark this cheque as collected?",
      confirmLabel: "Mark Collected",
    })
    if (!confirmed) return

    // A collected cheque becomes settled money, so it can release a pass and settle invoices.
    const completed = await completeChequePayment(paymentId)
    if (completed) {
      await Promise.all([refreshDeliveries(), refreshDeliveryInvoices?.()])
    }
  }, [completeChequePayment, confirm, refreshDeliveries, refreshDeliveryInvoices])

  const handleIssueGatePass = useCallback(async (deliveryId: number) => {
    if (!order?.SoID) return
    setIssuingGatePassId(deliveryId)
    try {
      const delivery = await salesOrderService.issueDeliveryGatePass(order.SoID, deliveryId)
      await refreshDeliveries()
      showToast({
        variant: "success",
        title: "SO Gate Pass issued",
        message: `${delivery.GatePassNo} was issued for Delivery #${deliveryId}.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Could not issue gate pass",
        message: err instanceof Error ? err.message : "Failed to issue the delivery gate pass.",
      })
    } finally {
      setIssuingGatePassId(null)
    }
  }, [order?.SoID, refreshDeliveries, showToast])

  return {
    netTotal,
    showMakePaymentButton,
    showCompleteSalesOrderButton,
    paymentForm,
    isPaymentModalOpen,
    setIsPaymentModalOpen,
    isReturnModalOpen,
    tyreToReturn,
    isSubmittingPayment,
    issuingGatePassId,
    handleMakePayment,
    handleOpenReturnModal,
    handleCloseReturnModal,
    handleConfirmReturn,
    handleCompleteCheque,
    handleIssueGatePass,
  }
}
