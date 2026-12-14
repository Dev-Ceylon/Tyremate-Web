import { useCallback, useMemo, useState } from "react"
import type { InquiryDeliveryRecord, InquiryRecord } from "../models/inquiry"
import { inquiryService } from "../services/inquiryService"
import type { SalesOrderPaymentPayload } from "../../sales-order/models/payment"
import type { SoDetailedRecord } from "../../sales-order/models/salesOrder"
import { violationService } from "../../violations/services/violationService"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { PAYMENT_TYPE_CODES } from "../../../shared/payment/constants/paymentTypeConstants"
import { INVOICE_STATUS_CODES } from "../../invoice/models/invoice"
import { useSalesOrderPaymentForm } from "../../sales-order/hooks/useSalesOrderPaymentForm"
import { usePrintSOPaymentReceipt } from "../../sales-order/hooks/usePrintSOPaymentReceipt"
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

type UseInquiryDetailsActionsOptions = {
  inquiry: InquiryRecord | null
  refresh: () => Promise<void>
}

export type PrintableInquiryPaymentOrder = SoDetailedRecord & {
  PaymentDocNumber?: string
  PaymentSummaryCode?: string
}

export function useInquiryDetailsActions({
  inquiry,
  refresh,
}: UseInquiryDetailsActionsOptions) {
  const confirm = useConfirm()
  const { showToast } = useToast()
  const { hasPermission } = useAuthorization()
  const [completingDeliveryId, setCompletingDeliveryId] = useState<number | null>(null)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [paymentTargetDelivery, setPaymentTargetDelivery] = useState<InquiryDeliveryRecord | null>(null)
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)
  const [completingChequeId, setCompletingChequeId] = useState<number | null>(null)

  const targetSoId = useMemo(() => {
    if (!inquiry) return null
    return inquiry.TargetSoID ?? inquiry.ConvertedSOID ?? inquiry.LinkedSOs?.[0]?.SoID ?? null
  }, [inquiry])

  const paymentOrderView = useMemo<PrintableInquiryPaymentOrder | null>(() => {
    if (!inquiry) return null

    const payableTotal = Number(inquiry.PayableTotal ?? 0)
    const remainingAmount = Number(inquiry.RemainingAmount ?? payableTotal)
    const walkin = inquiry.Customer?.IsWalkinCustomer ? inquiry.Customer : null
    const registeredCustomer =
      inquiry.Customer && !inquiry.Customer.IsWalkinCustomer ? inquiry.Customer : null
    const registeredName = registeredCustomer?.CustomerName || inquiry.CustomerName
    const registeredCode = registeredCustomer?.CustomerCode || inquiry.CustomerCode

    return {
      SoID: targetSoId ?? inquiry.InquiryID,
      Date: inquiry.Date,
      Category: inquiry.Category === "battery" ? "battery" : "tyre",
      IsAdminApproved: inquiry.IsAdminApproved,
      IsCompleted: inquiry.IsCompleted ?? 0,
      IsPaymentCompleted: inquiry.IsPaymentCompleted ?? 0,
      Customer: walkin
        ? {
            IsWalkinCustomer: true,
            CustomerName: walkin.CustomerName,
            CustomerPhone: walkin.CustomerPhone,
            CustomerAddress: walkin.CustomerAddress,
            CustomerEmail: walkin.CustomerEmail,
            VehicleNumber: walkin.VehicleNumber,
            TinNo: walkin.TinNo,
            VatNo: walkin.VatNo,
          }
        : {
            IsWalkinCustomer: false,
            CustomerName: registeredName,
            CustomerCode: registeredCode,
          },
      CustomerName: walkin ? walkin.CustomerName : registeredName,
      CustomerCode: registeredCode,
      TotalSale: payableTotal,
      TotalDiscount: 0,
      RemainingAmount: remainingAmount,
      Payments: inquiry.Payments ?? [],
      ...(targetSoId
        ? {}
        : {
            PaymentDocNumber: `Inquiry #${inquiry.InquiryID}`,
            PaymentSummaryCode: `INQ-${inquiry.InquiryID}-PAYMENTS`,
          }),
    }
  }, [inquiry, targetSoId])

  const remainingAmount = Math.max(0, Number(inquiry?.RemainingAmount ?? inquiry?.PayableTotal ?? 0) || 0)
  const modalTotalAmount = useMemo(() => {
    if (!paymentTargetDelivery) return remainingAmount
    const linesAmount = (paymentTargetDelivery.Lines ?? []).reduce(
      (sum, line) => sum + (Number(line.Amount) || 0),
      0,
    )
    const due = paymentTargetDelivery.Invoice
      ? Number(paymentTargetDelivery.Invoice.BalanceDue ?? 0)
      : Number(paymentTargetDelivery.DeliveryAmount ?? (linesAmount > 0 ? linesAmount : remainingAmount))
    return Math.max(0, Number.isFinite(due) && due > 0 ? due : remainingAmount)
  }, [paymentTargetDelivery, remainingAmount])
  const paymentForm = useSalesOrderPaymentForm({ totalAmount: modalTotalAmount })
  const printPaymentReceipt = usePrintSOPaymentReceipt(paymentOrderView)

  const canEditInquiry = hasPermission("inquiry.edit")
  const hasPendingChequePayment =
    inquiry?.Payments?.some(
      (payment) => payment.PaymentTypeCode === PAYMENT_TYPE_CODES.CHEQUE && !payment.Collected,
    ) ?? false
  const showMakePaymentButton = Boolean(
    canEditInquiry && inquiry && inquiry.IsPaymentCompleted !== 1 && !hasPendingChequePayment,
  )
  const isAdvancePayment =
    !targetSoId || (inquiry?.LinkedDeliveries?.length ?? 0) === 0
  const paymentModalConfirmLabel = paymentTargetDelivery
    ? `Pay Delivery #${paymentTargetDelivery.ID}`
    : isAdvancePayment
      ? "Confirm Advance Payment"
      : "Record Payment"
  const paymentSubtitle = targetSoId
    ? `Payments recorded here sync automatically with linked Sales Order #${targetSoId}.`
    : "Advance deposits recorded here will automatically attach when this inquiry is converted to a Sales Order."

  const openInquiryPaymentModal = useCallback(() => {
    setPaymentTargetDelivery(null)
    setIsPaymentModalOpen(true)
  }, [])

  const openDeliveryPaymentModal = useCallback((delivery: InquiryDeliveryRecord) => {
    setPaymentTargetDelivery(delivery)
    setIsPaymentModalOpen(true)
  }, [])

  const closePaymentModal = useCallback(() => {
    setIsPaymentModalOpen(false)
    setPaymentTargetDelivery(null)
  }, [])

  const handleCompleteDelivery = useCallback(
    async (delivery: InquiryDeliveryRecord) => {
      if (!inquiry) return
      const ok = await confirm({
        title: "Mark Delivery Complete",
        message: `Confirm Delivery #${delivery.ID} for SO #${delivery.SoID} as completed?`,
        confirmLabel: "Complete Delivery",
      })
      if (!ok) return

      setCompletingDeliveryId(delivery.ID)
      try {
        const result = await inquiryService.completeDelivery(inquiry.InquiryID, delivery.ID)
        showToast({
          variant: "success",
          title: result?.autoCompleted ? "Delivery & order completed" : "Delivery completed",
          message: result?.autoCompleted
            ? `Delivery #${delivery.ID} completed. All items are delivered and payment is settled — Inquiry and SO #${delivery.SoID} are now Completed.`
            : `Delivery #${delivery.ID} has been marked as completed.`,
        })
        await refresh()

        // Mirror SO delivery flow: automatically prompt for payment on the completed
        // delivery when it still has an unpaid balance.
        const updatedInquiry = result?.inquiry
        const updatedDelivery =
          updatedInquiry?.LinkedDeliveries?.find((d) => d.ID === delivery.ID) ?? delivery
        const isOrderPaid = Number(updatedInquiry?.IsPaymentCompleted ?? 0) === 1
        const deliveryInvoice = updatedDelivery.Invoice ?? null
        const isInvoiceCancelled = deliveryInvoice?.Status === INVOICE_STATUS_CODES.CANCELLED
        const hasBalanceDue = deliveryInvoice ? Number(deliveryInvoice.BalanceDue ?? 0) > 0 : true

        if (!isOrderPaid && !isInvoiceCancelled && hasBalanceDue) {
          setPaymentTargetDelivery(updatedDelivery)
          setIsPaymentModalOpen(true)
        }
      } catch (err) {
        showToast({
          variant: "error",
          title: "Failed to complete delivery",
          message: err instanceof Error ? err.message : "Unable to mark delivery as completed.",
        })
      } finally {
        setCompletingDeliveryId(null)
      }
    },
    [confirm, inquiry, refresh, showToast],
  )

  const handleMakePayment = useCallback(
    async (payload: SalesOrderPaymentPayload) => {
      if (!inquiry) return
      setIsSubmittingPayment(true)
      try {
        if (paymentTargetDelivery) {
          const result = await inquiryService.makeDeliveryPayment(
            inquiry.InquiryID,
            paymentTargetDelivery.ID,
            payload,
          )
          if (result?.success) {
            setIsPaymentModalOpen(false)
            setPaymentTargetDelivery(null)
            showToast({
              variant: "success",
              title: "Delivery payment recorded",
              message: `Payment for Delivery #${paymentTargetDelivery.ID} was recorded and synced with Sales Order #${result.soId}.`,
            })
            await refresh()
          }
          return
        }

        const result = await inquiryService.makePayment(inquiry.InquiryID, {
          ...payload,
          ...(targetSoId ? { SoID: targetSoId } : {}),
          IsAdvance: isAdvancePayment,
        })
        if (result?.success) {
          setIsPaymentModalOpen(false)
          showToast({
            variant: "success",
            title: "Payment recorded",
            message: result.soId
              ? `Payment recorded and synced with linked Sales Order #${result.soId}.`
              : `Advance payment recorded on Inquiry #${inquiry.InquiryID}. It will link automatically when converted to an SO.`,
          })
          await refresh()
        }
      } catch (err) {
        showToast({
          variant: "error",
          title: "Payment failed",
          message: err instanceof Error ? err.message : "Unable to record inquiry payment.",
        })
      } finally {
        setIsSubmittingPayment(false)
      }
    },
    [inquiry, isAdvancePayment, paymentTargetDelivery, refresh, showToast, targetSoId],
  )

  const handleCompleteCheque = useCallback(
    async (paymentId?: number) => {
      if (!inquiry || !paymentId) return
      const confirmed = await confirm({
        title: "Mark Cheque as Collected",
        message: "Are you sure you want to mark this cheque as collected?",
        confirmLabel: "Mark Collected",
      })
      if (!confirmed) return

      setCompletingChequeId(paymentId)
      try {
        const result = await inquiryService.completeChequePayment(inquiry.InquiryID, paymentId)
        showToast({
          variant: "success",
          title: "Cheque collected",
          message: result?.soId
            ? `Cheque #${paymentId} marked as collected and synced with SO #${result.soId}.`
            : `Cheque #${paymentId} marked as collected.`,
        })
        await refresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Failed to complete cheque",
          message: err instanceof Error ? err.message : "Unable to mark cheque as collected.",
        })
      } finally {
        setCompletingChequeId(null)
      }
    },
    [confirm, inquiry, refresh, showToast],
  )

  const handleApproveViolation = useCallback(
    async (violationId: number, approveNote?: string) => {
      try {
        await violationService.approve(violationId, approveNote)
        showToast({
          variant: "success",
          title: "Deviation approved",
          message: `Policy deviation #${violationId} has been approved.`,
        })
        await refresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Failed to approve deviation",
          message: err instanceof Error ? err.message : "Unable to approve deviation.",
        })
      }
    },
    [refresh, showToast],
  )

  return {
    completingDeliveryId,
    handleCompleteDelivery,
    handleApproveViolation,
    targetSoId,
    paymentOrderView,
    paymentForm,
    paymentSubtitle,
    paymentModalConfirmLabel,
    paymentTargetDelivery,
    showMakePaymentButton,
    isPaymentModalOpen,
    openInquiryPaymentModal,
    openDeliveryPaymentModal,
    closePaymentModal,
    isSubmittingPayment,
    isBusyPaymentAction: isSubmittingPayment || completingChequeId !== null,
    handleMakePayment,
    handleCompleteCheque,
    printPaymentReceipt,
  }
}
