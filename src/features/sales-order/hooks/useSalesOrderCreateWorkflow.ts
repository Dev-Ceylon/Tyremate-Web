import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "@/lib/router"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { invoiceService } from "../../invoice/services/invoiceService"
import { salesOrderService } from "../services/salesOrderService"
import type { SalesOrderPaymentInput } from "../models/salesOrder"
import type { CreateSalesOrderWithAutoPOResult } from "../models/salesOrder"
import type { SalesOrderLineForm } from "./useSalesOrderForm"
import type { SoDeliveryRecord } from "../models/delivery"

export type CreateWorkflowStage =
  | "idle"
  | "validating"
  | "creating_so"
  | "generating_invoice"
  | "recording_payment"
  | "checking_deliveries"
  | "navigating"
  | "partial_error"

type SubmitOrder = (
  payment?: SalesOrderPaymentInput,
  submitOptions?: { upfrontPaymentAmount?: number },
) => Promise<CreateSalesOrderWithAutoPOResult | null>

function computeSettledUpfrontAmount(payment?: SalesOrderPaymentInput): number {
  if (!payment) return 0
  let settled = 0
  if (payment.CashPayment) {
    const received = Number(payment.CashPayment.AmountReceived ?? 0)
    const change = Number(payment.CashPayment.BalanceToReturn ?? 0)
    if (Number.isFinite(received) && Number.isFinite(change)) {
      settled += Math.max(0, received - change)
    }
  }
  if (payment.BankTransferPayment) {
    const amount = Number(payment.BankTransferPayment.Amount ?? 0)
    if (Number.isFinite(amount) && amount > 0) {
      settled += amount
    }
  }
  return Math.round((settled + Number.EPSILON) * 100) / 100
}

function formatMoney(value: number) {
  return `LKR ${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function stageTitle(stage: CreateWorkflowStage, hasPayment: boolean): string {
  switch (stage) {
    case "validating":
      return "Checking order details..."
    case "creating_so":
      return hasPayment ? "Saving payment and creating sales order..." : "Creating sales order..."
    case "generating_invoice":
      return "Generating invoice from delivery..."
    case "recording_payment":
      return "Recording payment..."
    case "checking_deliveries":
      return "Checking gate-pass status..."
    case "partial_error":
      return "Order created; finishing up..."
    case "navigating":
      return "Opening sales order..."
    default:
      return ""
  }
}

function stageDetail(stage: CreateWorkflowStage, createdSoId: number | null): string | null {
  switch (stage) {
    case "creating_so":
      return "Please keep this page open while we save the sales order."
    case "generating_invoice":
      return createdSoId ? `Sales order #${createdSoId} was created. Finalizing the invoice...` : "Finalizing the invoice..."
    case "recording_payment":
      return "Saving the payment against the invoice..."
    case "checking_deliveries":
      return "Verifying delivery and gate-pass details..."
    case "partial_error":
      return createdSoId
        ? `Sales order #${createdSoId} was created. Opening order details so you can review the remaining step.`
        : "Opening order details so you can review the remaining step."
    case "navigating":
      return "Taking you to the sales order details page."
    default:
      return null
  }
}

export function useSalesOrderCreateWorkflow({
  lines,
  totalAmount,
  isFromInquiry = false,
  submitOrder,
}: {
  lines: SalesOrderLineForm[]
  totalAmount: number
  isFromInquiry?: boolean
  submitOrder: SubmitOrder
}) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [isPaymentTypeModalOpen, setIsPaymentTypeModalOpen] = useState(false)
  const [pendingGatePass, setPendingGatePass] = useState<{
    soId: number
    deliveryId: number
    invoiceId: number
    paymentRecorded: boolean
    eligibility: NonNullable<SoDeliveryRecord["GatePass"]>
  } | null>(null)
  const [isIssuingOverride, setIsIssuingOverride] = useState(false)
  const [workflowStage, setWorkflowStage] = useState<CreateWorkflowStage>("idle")
  const [createdSoId, setCreatedSoId] = useState<number | null>(null)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [hasPaymentInFlow, setHasPaymentInFlow] = useState(false)
  const inFlightRef = useRef(false)

  const isWorkflowBusy = workflowStage !== "idle"

  useEffect(() => {
    if (!isWorkflowBusy) {
      setElapsedMs(0)
      return
    }
    const startedAt = Date.now()
    setElapsedMs(0)
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAt)
    }, 1000)
    return () => window.clearInterval(id)
  }, [isWorkflowBusy, workflowStage])

  const takingAmount = useMemo(
    () =>
      isFromInquiry
        ? 0
        : lines.reduce((sum, line) => sum + line.Price * line.TakeNowQty * (1 - line.Discount / 100), 0),
    [isFromInquiry, lines],
  )
  const roundedTakingAmount = Math.round((takingAmount + Number.EPSILON) * 100) / 100
  const roundedTotalAmount = Math.round((totalAmount + Number.EPSILON) * 100) / 100
  const hasTakingNow = !isFromInquiry && lines.some((line) => line.TakeNowQty > 0)
  const paymentTargetAmount = hasTakingNow ? roundedTakingAmount : roundedTotalAmount
  const isSlowConnection = isWorkflowBusy && elapsedMs >= 5000
  const workflowStatusText = stageTitle(workflowStage, hasPaymentInFlow)
  const workflowDetailText = stageDetail(workflowStage, createdSoId)
  const workflowSlowHint = isSlowConnection
    ? "This is taking longer than usual. The connection may be slow—please keep this page open."
    : null

  const handleCreatedOrder = useCallback((soId: number, invoiceId?: number, paymentRecorded = false) => {
    showToast({
      variant: "success",
      title: invoiceId
        ? "Invoice created"
        : paymentRecorded
          ? "Sales order & advance payment recorded"
          : "Sales order created",
      message: invoiceId
        ? paymentRecorded
          ? "The taken tyres were invoiced and the payment was recorded. Print or download its customer receipt from the payment card."
          : "The taken tyres were invoiced."
        : paymentRecorded
          ? "The sales order was saved and advance payment was recorded. Customer receipt is available in the order details."
          : isFromInquiry
            ? "Sales order created from inquiry. Record deliveries and payments from the order details page."
            : "The sales order was saved successfully.",
    })
    setWorkflowStage("navigating")
    navigate(`/sales-orders/${soId}`)
  }, [isFromInquiry, navigate, showToast])

  const createOrderAndInvoice = useCallback(async (payment?: SalesOrderPaymentInput): Promise<boolean> => {
    if (inFlightRef.current) return false
    inFlightRef.current = true
    setHasPaymentInFlow(Boolean(payment))
    setCreatedSoId(null)
    setWorkflowStage("creating_so")

    try {
      if (isFromInquiry) {
        const result = await submitOrder()
        if (!result) {
          setWorkflowStage("idle")
          return false
        }
        setCreatedSoId(result.so.SoID)
        handleCreatedOrder(result.so.SoID)
        return true
      }

      const upfrontPaymentAmount = hasTakingNow && payment ? computeSettledUpfrontAmount(payment) : undefined
      const result = await submitOrder(
        !hasTakingNow ? payment : undefined,
        upfrontPaymentAmount !== undefined ? { upfrontPaymentAmount } : undefined,
      )
      if (!result) {
        setWorkflowStage("idle")
        return false
      }

      setCreatedSoId(result.so.SoID)

      if (!hasTakingNow) {
        handleCreatedOrder(result.so.SoID, undefined, Boolean(payment))
        return true
      }

      try {
        if (!result.delivery?.ID) throw new Error("The initial tyre hand-over was not recorded.")

        setWorkflowStage("generating_invoice")
        const invoice = await invoiceService.generateFromDelivery(result.delivery.ID)

        if (payment) {
          setWorkflowStage("recording_payment")
          await invoiceService.recordPayment(invoice.InvoiceID, { Payment: payment })
        }

        let delivery: SoDeliveryRecord | undefined
        try {
          setWorkflowStage("checking_deliveries")
          const deliveries = await salesOrderService.getDeliveries(result.so.SoID)
          delivery = deliveries.find((row) => row.ID === result.delivery?.ID)
        } catch (refreshErr) {
          console.error("Failed to read gate pass state after payment", refreshErr)
        }

        if (delivery?.GatePass && !delivery.GatePass.Issued && !delivery.GatePass.CanIssue) {
          setWorkflowStage("idle")
          setPendingGatePass({
            soId: result.so.SoID,
            deliveryId: result.delivery.ID,
            invoiceId: invoice.InvoiceID,
            paymentRecorded: Boolean(payment),
            eligibility: delivery.GatePass,
          })
          return true
        }

        handleCreatedOrder(result.so.SoID, invoice.InvoiceID, Boolean(payment))
        return true
      } catch (err) {
        setWorkflowStage("partial_error")
        showToast({
          variant: "error",
          title: "Sales order created, invoice/payment needs attention",
          message: err instanceof Error ? err.message : "Failed to invoice or pay for the taken tyres.",
        })
        setIsPaymentTypeModalOpen(false)
        setWorkflowStage("navigating")
        navigate(`/sales-orders/${result.so.SoID}`)
        return true
      }
    } finally {
      inFlightRef.current = false
      // keep non-idle navigating/partial_error state only until navigation unmounts; safe reset for failures
      setWorkflowStage((prev) => (prev === "navigating" ? prev : prev === "partial_error" ? prev : "idle"))
      setHasPaymentInFlow(false)
    }
  }, [handleCreatedOrder, hasTakingNow, isFromInquiry, navigate, showToast, submitOrder])

  const handleFormSubmit = useCallback((event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (inFlightRef.current || isWorkflowBusy) return
    if (!isFromInquiry && hasTakingNow) {
      if (roundedTakingAmount > 0) setIsPaymentTypeModalOpen(true)
      else void createOrderAndInvoice()
    } else {
      void createOrderAndInvoice()
    }
  }, [createOrderAndInvoice, hasTakingNow, isFromInquiry, isWorkflowBusy, roundedTakingAmount])

  const handleOpenAdvancePaymentModal = useCallback(() => {
    if (isWorkflowBusy) return
    setIsPaymentTypeModalOpen(true)
  }, [isWorkflowBusy])

  const handleModalConfirm = useCallback(async (payment: SalesOrderPaymentInput) => {
    if (inFlightRef.current) return
    const created = await createOrderAndInvoice(payment)
    if (created) setIsPaymentTypeModalOpen(false)
  }, [createOrderAndInvoice])

  const handleSkipPayment = useCallback(async () => {
    if (inFlightRef.current) return
    const created = await createOrderAndInvoice()
    if (created) setIsPaymentTypeModalOpen(false)
  }, [createOrderAndInvoice])

  const finishWithGatePassWithheld = useCallback(() => {
    if (!pendingGatePass || isIssuingOverride) return
    const pending = pendingGatePass
    setPendingGatePass(null)
    showToast({
      variant: "info",
      title: "Gate pass withheld",
      message: `${formatMoney(pending.eligibility.Shortfall)} remains unpaid. The pass can be issued after settled payments cover the delivery.`,
    })
    handleCreatedOrder(pending.soId, pending.invoiceId, pending.paymentRecorded)
  }, [handleCreatedOrder, isIssuingOverride, pendingGatePass, showToast])

  const handleIssueGatePassOverride = useCallback(async () => {
    if (!pendingGatePass || isIssuingOverride) return
    setIsIssuingOverride(true)
    try {
      const issued = await salesOrderService.issueDeliveryGatePass(
        pendingGatePass.soId,
        pendingGatePass.deliveryId,
        true,
      )
      setPendingGatePass(null)
      showToast({
        variant: "success",
        title: issued.GatePassPaymentOverride ? "Gate pass issued with payment override" : "Gate pass issued",
        message: issued.GatePassPaymentOverride
          ? `${issued.GatePassNo || "Gate pass"} was issued with ${formatMoney(issued.GatePassPaymentOverrideShortfall ?? 0)} unpaid. This action was recorded for monitoring.`
          : `${issued.GatePassNo || "Gate pass"} was issued. The payment balance was covered before the pass was created.`,
      })
      navigate(`/sales-orders/${pendingGatePass.soId}`)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Could not issue gate pass",
        message: err instanceof Error ? err.message : "Failed to issue the gate pass override.",
      })
    } finally {
      setIsIssuingOverride(false)
    }
  }, [isIssuingOverride, navigate, pendingGatePass, showToast])

  return {
    takingAmount,
    roundedTakingAmount,
    roundedTotalAmount,
    paymentTargetAmount,
    hasTakingNow,
    isPaymentTypeModalOpen,
    setIsPaymentTypeModalOpen,
    pendingGatePass,
    isIssuingOverride,
    isWorkflowBusy,
    workflowStage,
    workflowStatusText,
    workflowDetailText,
    workflowSlowHint,
    isSlowConnection,
    createdSoId,
    handleFormSubmit,
    handleOpenAdvancePaymentModal,
    handleModalConfirm,
    handleSkipPayment,
    finishWithGatePassWithheld,
    handleIssueGatePassOverride,
  }
}
