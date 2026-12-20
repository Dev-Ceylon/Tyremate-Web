import { useCallback, useState } from "react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { CreateCustomerDialog } from "../../master-data/customers/components/CreateCustomerDialog"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import { useCustomerCreditEvaluation } from "../../master-data/customers/hooks/useCustomerCreditEvaluation"
import { CreateTyreDialog } from "../../master-data/tyres/components/CreateTyreDialog"
import type { TyreRecord } from "../../master-data/tyres/models/tyre"
import { CreateBatteryDialog } from "../../master-data/batteries/components/CreateBatteryDialog"
import type { BatteryRecord } from "../../master-data/batteries/models/battery"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import { SalesOrderForm } from "../components/SalesOrderForm"
import { QuantitySelectModal } from "../components/QuantitySelectModal"
import { PaymentModalController } from "../../../shared/payment/ui/PaymentModalController"
import { GatePassPaymentOverrideModal } from "../components/GatePassPaymentOverrideModal"
import { WorkflowProgressOverlay } from "../../../shared/ui/WorkflowProgressOverlay"
import type { StorageAllocationInput } from "../models/salesOrder"
import { useSalesOrderForm } from "../hooks/useSalesOrderForm"
import { useSalesOrderPaymentForm } from "../hooks/useSalesOrderPaymentForm"
import { useSalesOrderCreateWorkflow } from "../hooks/useSalesOrderCreateWorkflow"

export default function SalesOrderCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inquiryIdParam = searchParams.get("inquiryId")
  const inquiryId = inquiryIdParam ? Number(inquiryIdParam) : null
  const { showToast } = useToast()
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)
  const [isCreateTyreOpen, setIsCreateTyreOpen] = useState(false)
  const [isCreateBatteryOpen, setIsCreateBatteryOpen] = useState(false)
  const [manageRowId, setManageRowId] = useState<number | null>(null)

  const handleError = useCallback((message: string) => {
    showToast({
      variant: "error",
      title: "Failed to create sales order",
      message,
    })
  }, [showToast])

  const {
    formData,
    lines,
    customers,
    customerTotalCount,
    searchCustomers,
    searchTyres,
    searchBatteries,
    tyres,
    tyreTotalCount,
    batteries,
    batteryTotalCount,
    initializing,
    loadingCustomers,
    loadingTyres,
    loadingBatteries,
    submitting,
    error,
    totalAmount,
    updateField,
    setCategory,
    addLine,
    removeLine,
    updateLine,
    onChangeLineQty,
    onChangeLineTakeNow,
    setLineAllocations,
    setLineTyre,
    setLineBattery,
    reloadCustomers,
    reloadTyres,
    reloadBatteries,
    selectCustomer,
    setCustomerMode,
    updateWalkinCustomer,
    walkinCustomerErrors,
    creditOverride,
    setCreditOverride,
    selectTyreForOrder,
    selectBatteryForOrder,
    submitOrder,
  } = useSalesOrderForm({
    inquiryId,
    onError: handleError,
  })

  const {
    evaluation: creditEvaluation,
    loading: creditEvaluationLoading,
    error: creditEvaluationError,
  } = useCustomerCreditEvaluation({
    customerId: formData.CustomerMode === "registered" ? formData.CustomerID : null,
    orderTotal: totalAmount,
    enabled: formData.CustomerMode === "registered" && Boolean(formData.CustomerID),
  })

  const {
    takingAmount,
    paymentTargetAmount,
    hasTakingNow,
    isPaymentTypeModalOpen,
    setIsPaymentTypeModalOpen,
    pendingGatePass,
    isIssuingOverride,
    isWorkflowBusy,
    workflowStatusText,
    workflowDetailText,
    workflowSlowHint,
    createdSoId,
    handleFormSubmit,
    handleOpenAdvancePaymentModal,
    handleModalConfirm,
    handleSkipPayment,
    finishWithGatePassWithheld,
    handleIssueGatePassOverride,
  } = useSalesOrderCreateWorkflow({
    lines,
    totalAmount,
    isFromInquiry: Boolean(inquiryId),
    submitOrder,
  })
  const paymentForm = useSalesOrderPaymentForm({ totalAmount: paymentTargetAmount })
  const busy = submitting || isWorkflowBusy

  const handleCustomerCreated = useCallback(async (customer: CustomerRecord) => {
    await reloadCustomers()
    selectCustomer(customer.CustomerID)
    showToast({
      variant: "success",
      title: "Customer created",
      message: "New customer is ready and selected for this sales order.",
    })
  }, [reloadCustomers, selectCustomer, showToast])

  const handleTyreCreated = useCallback(async (tyre: TyreRecord) => {
    await reloadTyres()
    selectTyreForOrder(tyre.Id)
    showToast({
      variant: "success",
      title: "Tyre created",
      message: "New tyre is ready and added to this sales order.",
    })
  }, [reloadTyres, selectTyreForOrder, showToast])

  const handleBatteryCreated = useCallback(async (battery: BatteryRecord) => {
    await reloadBatteries()
    selectBatteryForOrder(battery.Id)
    showToast({
      variant: "success",
      title: "Battery created",
      message: "New battery is ready and added to this sales order.",
    })
  }, [reloadBatteries, selectBatteryForOrder, showToast])

  const isBattery = formData.Category === "battery"
  const managedLine =
    manageRowId !== null ? lines.find((line) => line.RowId === manageRowId) ?? null : null

  const getItemLabel = (id: number) => {
    if (isBattery) {
      const battery = batteries.find((b) => b.Id === id)
      return battery ? `${battery.Brand || "NA"} ${battery.Model || "NA"} (${battery.Capacity || "NA"} ${battery.Voltage || "NA"})` : ""
    }
    const tyre = tyres.find((tyre) => tyre.Id === id)
    return tyre ? `${tyre.Brand || "NA"} / ${tyre.Size || "NA"}` : ""
  }

  const handleManageClose = useCallback(() => {
    setManageRowId(null)
  }, [])

  const handleManageConfirm = useCallback(
    (allocations: StorageAllocationInput[]) => {
      if (manageRowId !== null) {
        setLineAllocations(manageRowId, allocations)
      }
      setManageRowId(null)
    },
    [manageRowId, setLineAllocations],
  )

  const managedItemId = managedLine
    ? isBattery
      ? managedLine.BatteryID !== "" && managedLine.BatteryID !== undefined
        ? Number(managedLine.BatteryID)
        : null
      : managedLine.TyreID !== ""
        ? Number(managedLine.TyreID)
        : null
    : null

  return (
    <main className="app-shell">
      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Sales Order</p>
            <h2>Create Sales Order{inquiryId ? ` from Inquiry #${inquiryId}` : ""}</h2>
          </div>
        </div>

        {initializing ? <LoadingState message="Loading options..." /> : null}
        {error ? <p className="hero-text">{error}</p> : null}
        {busy && workflowStatusText ? (
          <p className="secondary-text tm-inline-workflow-status" role="status" aria-live="polite">
            {workflowStatusText}
          </p>
        ) : null}

        <SalesOrderForm
          state={{
            formData,
            lines,
            customers,
            customerTotalCount,
            tyres,
            tyreTotalCount,
            batteries,
            batteryTotalCount,
            initializing,
            loadingCustomers,
            loadingTyres,
            loadingBatteries,
            totalAmount,
            takingAmount,
            isFromInquiry: Boolean(inquiryId),
            submitting: busy,
            walkinCustomerErrors,
            creditEvaluation,
            creditEvaluationLoading,
            creditEvaluationError,
            creditOverride,
          }}
          actions={{
            onCategoryChange: setCategory,
            onChangeDate: (value) => updateField("Date", value),
            onChangeCustomerMode: setCustomerMode,
            onChangeCustomer: (value) => updateField("CustomerID", value),
            onSearchCustomers: searchCustomers,
            onSearchTyres: searchTyres,
            onSearchBatteries: searchBatteries,
            onChangeWalkinCustomer: updateWalkinCustomer,
            onChangeCreditOverride: setCreditOverride,
            onOpenCreateCustomer: () => setIsCreateCustomerOpen(true),
            onOpenCreateTyre: () => setIsCreateTyreOpen(true),
            onOpenCreateBattery: () => setIsCreateBatteryOpen(true),
            onAddLine: addLine,
            onRemoveLine: removeLine,
            onChangeLineTyre: (rowId, value) => setLineTyre(rowId, value),
            onChangeLineBattery: (rowId, value) => setLineBattery(rowId, value),
            onChangeLinePrice: (rowId, value) => updateLine(rowId, "Price", value),
            onChangeLineDiscount: (rowId, value) => updateLine(rowId, "Discount", value),
            onChangeLineQty,
            onChangeLineTakeNow,
            onManageStock: (rowId) => setManageRowId(rowId),
            onChangeLineTotal: (rowId, value) => updateLine(rowId, "LineTotal", value),
            onSubmit: handleFormSubmit,
            onOpenAdvancePayment: handleOpenAdvancePaymentModal,
            onCancel: () => {
              if (busy) return
              if (inquiryId) navigate(`/inquiries/${inquiryId}`)
              else navigate("/sales-orders")
            },
          }}
        />

        <CreateCustomerDialog
          isOpen={isCreateCustomerOpen}
          onClose={() => setIsCreateCustomerOpen(false)}
          onCreated={handleCustomerCreated}
        />

        <CreateTyreDialog
          isOpen={isCreateTyreOpen}
          onClose={() => setIsCreateTyreOpen(false)}
          onCreated={handleTyreCreated}
        />

        <CreateBatteryDialog
          isOpen={isCreateBatteryOpen}
          onClose={() => setIsCreateBatteryOpen(false)}
          onCreated={handleBatteryCreated}
        />

        <PaymentModalController
          isOpen={isPaymentTypeModalOpen}
          onClose={() => {
            if (busy) return
            setIsPaymentTypeModalOpen(false)
          }}
          onConfirm={handleModalConfirm}
          confirmLabel={hasTakingNow ? "Pay & Create Invoice" : "Confirm Advance Payment & Create SO"}
          onSkip={handleSkipPayment}
          skipLabel={hasTakingNow ? "Skip payment & Create SO" : "Create SO (No Advance)"}
          submitting={busy}
          statusText={busy ? workflowStatusText : null}
          slowHint={busy ? workflowSlowHint : null}
          form={paymentForm}
        />

        <GatePassPaymentOverrideModal
          isOpen={pendingGatePass !== null}
          shortfall={pendingGatePass?.eligibility.Shortfall ?? 0}
          settledAmount={pendingGatePass?.eligibility.SettledAmount ?? 0}
          requiredCoverage={pendingGatePass?.eligibility.RequiredCoverage ?? 0}
          submitting={isIssuingOverride}
          onIssueAnyway={handleIssueGatePassOverride}
          onKeepWithheld={finishWithGatePassWithheld}
        />

        <QuantitySelectModal
          isOpen={manageRowId !== null && managedLine !== null}
          category={formData.Category}
          itemId={managedItemId}
          itemLabel={managedItemId !== null ? getItemLabel(managedItemId) : ""}
          initialAllocations={managedLine?.Allocations ?? []}
          hideTakeNow={Boolean(inquiryId)}
          onClose={handleManageClose}
          onConfirm={handleManageConfirm}
        />

        <WorkflowProgressOverlay
          open={busy && !isPaymentTypeModalOpen && pendingGatePass === null}
          title={workflowStatusText || "Processing..."}
          detail={workflowDetailText ?? undefined}
          slowHint={workflowSlowHint ?? undefined}
          createdSoId={createdSoId}
        />
      </section>
    </main>
  )
}
