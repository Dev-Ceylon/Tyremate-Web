import { useCallback, useMemo, useState } from "react"
import type { PreSaleDeliveryRecord, PreSaleRecord } from "../models/preSale"
import { preSaleService } from "../services/preSaleService"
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

type UsePreSaleDetailsActionsOptions = {
  preSale: PreSaleRecord | null
  refresh: () => Promise<void>
}

export type PrintablePreSalePaymentOrder = SoDetailedRecord & {
  PaymentDocNumber?: string
  PaymentSummaryCode?: string
}

export function usePreSaleDetailsActions({
  preSale,
  refresh,
}: UsePreSaleDetailsActionsOptions) {
  const confirm = useConfirm()
  const { showToast } = useToast()
  const { hasPermission } = useAuthorization()
  const [completingDeliveryId, setCompletingDeliveryId] = useState<number | null>(null)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [paymentTargetDelivery, setPaymentTargetDelivery] = useState<PreSaleDeliveryRecord | null>(null)
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)
  const [completingChequeId, setCompletingChequeId] = useState<number | null>(null)

  const targetSoId = useMemo(() => {
    if (!preSale) return null
    return preSale.TargetSoID ?? preSale.ConvertedSOID ?? preSale.LinkedSOs?.[0]?.SoID ?? null
  }, [preSale])

  const paymentOrderView = useMemo<PrintablePreSalePaymentOrder | null>(() => {
    if (!preSale) return null

    const payableTotal = Number(preSale.PayableTotal ?? 0)
    const remainingAmount = Number(preSale.RemainingAmount ?? payableTotal)
    const walkin = preSale.Customer?.IsWalkinCustomer ? preSale.Customer : null
    const registeredCustomer =
      preSale.Customer && !preSale.Customer.IsWalkinCustomer ? preSale.Customer : null
    const registeredName = registeredCustomer?.CustomerName || preSale.CustomerName
    const registeredCode = registeredCustomer?.CustomerCode || preSale.CustomerCode

    return {
      SoID: targetSoId ?? preSale.PreSaleID,
      Date: preSale.Date,
      Category: preSale.Category === "battery" ? "battery" : "tyre",
      IsAdminApproved: preSale.IsAdminApproved,
      IsCompleted: preSale.IsCompleted ?? 0,
      IsPaymentCompleted: preSale.IsPaymentCompleted ?? 0,
      Customer: walkin
        ? {
            IsWalkinCustomer: true,
            CustomerName: walkin.CustomerName || "",
            CustomerPhone: walkin.CustomerPhone || "",
            CustomerAddress: walkin.CustomerAddress || "",
            CustomerEmail: walkin.CustomerEmail ?? null,
            VehicleNumber: walkin.VehicleNumber ?? null,
            TinNo: walkin.TinNo ?? null,
            VatNo: walkin.VatNo ?? null,
          }
        : {
            IsWalkinCustomer: false,
            CustomerName: registeredName || undefined,
            CustomerCode: registeredCode || undefined,
          },
      CustomerName: (walkin ? walkin.CustomerName : registeredName) || undefined,
      CustomerCode: registeredCode || undefined,
      TotalSale: payableTotal,
      TotalDiscount: 0,
      RemainingAmount: remainingAmount,
      Payments: preSale.Payments ?? [],
      ...(targetSoId
        ? {}
        : {
            PaymentDocNumber: `Pre Sale #PS-${preSale.PreSaleID}`,
            PaymentSummaryCode: `PS-${preSale.PreSaleID}-PAYMENTS`,
          }),
    }
  }, [preSale, targetSoId])

  const remainingAmount = Math.max(0, Number(preSale?.RemainingAmount ?? preSale?.PayableTotal ?? 0) || 0)
  const modalTotalAmount = useMemo(() => {
    if (!paymentTargetDelivery) return remainingAmount
    const linesAmount = (paymentTargetDelivery.Lines ?? []).reduce(
      (sum, line) => sum + (Number(line.Amount) || 0),
      0,
    )
    const due = paymentTargetDelivery.Invoice
      ? Number(paymentTargetDelivery.Invoice.BalanceDue ?? 0)
      : Number(linesAmount > 0 ? linesAmount : remainingAmount)
    return Math.max(0, Number.isFinite(due) && due > 0 ? due : remainingAmount)
  }, [paymentTargetDelivery, remainingAmount])
  const paymentForm = useSalesOrderPaymentForm({ totalAmount: modalTotalAmount })
  const printPaymentReceipt = usePrintSOPaymentReceipt(paymentOrderView)

  const canEditPreSale = hasPermission("presale.edit")
  const hasPendingChequePayment =
    preSale?.Payments?.some(
      (payment) => payment.PaymentTypeCode === PAYMENT_TYPE_CODES.CHEQUE && !(payment as any).Collected,
    ) ?? false
  const showMakePaymentButton = Boolean(
    canEditPreSale && preSale && preSale.IsPaymentCompleted !== 1 && !hasPendingChequePayment,
  )
  const isAdvancePayment = !targetSoId || (preSale?.LinkedDeliveries?.length ?? 0) === 0
  const paymentModalConfirmLabel = paymentTargetDelivery
    ? `Pay Delivery #${paymentTargetDelivery.ID}`
    : isAdvancePayment
      ? "Confirm Advance Payment"
      : "Record Payment"
  const paymentSubtitle = targetSoId
    ? `Payments recorded here sync automatically with linked Sales Order #${targetSoId}.`
    : "Advance deposits recorded here will automatically attach when this pre sale is converted to a Sales Order."

  const openPreSalePaymentModal = useCallback(() => {
    setPaymentTargetDelivery(null)
    setIsPaymentModalOpen(true)
  }, [])

  const openDeliveryPaymentModal = useCallback((delivery: PreSaleDeliveryRecord) => {
    setPaymentTargetDelivery(delivery)
    setIsPaymentModalOpen(true)
  }, [])

  const closePaymentModal = useCallback(() => {
    setIsPaymentModalOpen(false)
    setPaymentTargetDelivery(null)
  }, [])

  const handleCompleteDelivery = useCallback(
    async (delivery: PreSaleDeliveryRecord) => {
      if (!preSale) return
      const ok = await confirm({
        title: "Mark Delivery Complete",
        message: `Confirm Delivery #${delivery.ID} for SO #${delivery.SoID} as completed?`,
        confirmLabel: "Complete Delivery",
      })
      if (!ok) return

      setCompletingDeliveryId(delivery.ID)
      try {
        const result = await preSaleService.completeDelivery(preSale.PreSaleID, delivery.ID)
        showToast({
          variant: "success",
          title: result?.autoCompleted ? "Delivery & order completed" : "Delivery completed",
          message: result?.autoCompleted
            ? `Delivery #${delivery.ID} completed. All items are delivered and payment is settled — Pre Sale and SO #${delivery.SoID} are now Completed.`
            : `Delivery #${delivery.ID} has been marked as completed.`,
        })
        await refresh()

        const updatedPreSale = result?.preSale
        const updatedDelivery =
          updatedPreSale?.LinkedDeliveries?.find((d) => d.ID === delivery.ID) ?? delivery
        const isOrderPaid = Number(updatedPreSale?.IsPaymentCompleted ?? 0) === 1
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
    [confirm, preSale, refresh, showToast],
  )

  const handleMakePayment = useCallback(
    async (payload: SalesOrderPaymentPayload) => {
      if (!preSale) return
      setIsSubmittingPayment(true)
      try {
        if (paymentTargetDelivery) {
          const result = await preSaleService.makeDeliveryPayment(
            preSale.PreSaleID,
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

        const result = await preSaleService.makePayment(preSale.PreSaleID, {
          ...payload,
          ...(targetSoId ? { SoID: targetSoId } : {}),
        })
        if (result?.success) {
          setIsPaymentModalOpen(false)
          showToast({
            variant: "success",
            title: "Payment recorded",
            message: result.soId
              ? `Payment recorded and synced with linked Sales Order #${result.soId}.`
              : `Advance payment recorded on Pre Sale #PS-${preSale.PreSaleID}. It will link automatically when converted to an SO.`,
          })
          await refresh()
        }
      } catch (err) {
        showToast({
          variant: "error",
          title: "Payment failed",
          message: err instanceof Error ? err.message : "Unable to record pre sale payment.",
        })
      } finally {
        setIsSubmittingPayment(false)
      }
    },
    [preSale, paymentTargetDelivery, refresh, showToast, targetSoId],
  )

  const handleCompleteCheque = useCallback(
    async (paymentId?: number) => {
      if (!preSale || !paymentId) return
      const confirmed = await confirm({
        title: "Mark Cheque as Collected",
        message: "Are you sure you want to mark this cheque as collected?",
        confirmLabel: "Mark Collected",
      })
      if (!confirmed) return

      setCompletingChequeId(paymentId)
      try {
        const result = await preSaleService.completeChequePayment(preSale.PreSaleID, paymentId)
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
    [confirm, preSale, refresh, showToast],
  )

  const handleApproveViolation = useCallback(
    async (violationId: number) => {
      const ok = await confirm({
        title: "Approve Policy Deviation",
        message: "Approve this discount deviation?",
        confirmLabel: "Approve",
      })
      if (!ok) return
      try {
        await violationService.approve(violationId, "Approved from Pre Sale")
        showToast({
          variant: "success",
          title: "Deviation approved",
          message: `Deviation #${violationId} approved.`,
        })
        await refresh()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Approval failed",
          message: err instanceof Error ? err.message : "Failed to approve deviation.",
        })
      }
    },
    [confirm, refresh, showToast],
  )

  return {
    completingDeliveryId,
    handleCompleteDelivery,
    handleApproveViolation,
    paymentOrderView,
    paymentForm,
    paymentSubtitle,
    paymentModalConfirmLabel,
    paymentTargetDelivery,
    showMakePaymentButton,
    isPaymentModalOpen,
    openPreSalePaymentModal,
    openDeliveryPaymentModal,
    closePaymentModal,
    isSubmittingPayment,
    isBusyPaymentAction: isSubmittingPayment || completingChequeId !== null,
    handleMakePayment,
    handleCompleteCheque,
    printPaymentReceipt,
  }
}
