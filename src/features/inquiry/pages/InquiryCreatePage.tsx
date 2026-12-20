import { useCallback, useState } from "react"
import { Navigate, useNavigate, useSearchParams } from "@/lib/router"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { CreateCustomerDialog } from "../../master-data/customers/components/CreateCustomerDialog"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import { CreateTyreDialog } from "../../master-data/tyres/components/CreateTyreDialog"
import type { TyreRecord } from "../../master-data/tyres/models/tyre"
import { CreateBatteryDialog } from "../../master-data/batteries/components/CreateBatteryDialog"
import type { BatteryRecord } from "../../master-data/batteries/models/battery"
import { InquiryForm } from "../components/InquiryForm"
import { useInquiryForm } from "../hooks/useInquiryForm"
import { LoadingState } from "../../../shared/ui/progress"
import type { InquiryCategory } from "../models/inquiry"
import PermissionGate from "../../../shared/components/PermissionGate"

export default function InquiryCreatePage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const [searchParams] = useSearchParams()
  const categoryParam = (searchParams.get("category") || "tyre").toLowerCase() as InquiryCategory
  const initialCategory: InquiryCategory = categoryParam === "battery" ? "battery" : "tyre"

  const { showToast } = useToast()
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)
  const [isCreateTyreOpen, setIsCreateTyreOpen] = useState(false)
  const [isCreateBatteryOpen, setIsCreateBatteryOpen] = useState(false)

  if (!hasPermission("inquiry.create")) {
    return <Navigate to="/inquiries" replace />
  }

  const handleSuccess = useCallback(({ discountViolationCount }: { discountViolationCount: number }) => {
    if (discountViolationCount > 0) {
      showToast({
        variant: "info",
        title: "Inquiry created with discount deviation",
        message: `Saved successfully. ${discountViolationCount} over-max-discount ${
          discountViolationCount === 1 ? "violation was" : "violations were"
        } logged for Admin / Manager review.`,
      })
    } else {
      showToast({
        variant: "success",
        title: "Inquiry created",
        message: "The inquiry has been saved successfully.",
      })
    }
    navigate("/inquiries")
  }, [navigate, showToast])

  const handleError = useCallback((msg: string) => {
    showToast({
      variant: "error",
      title: "Failed to create inquiry",
      message: msg,
    })
  }, [showToast])

  const {
    formData,
    lines,
    customers,
    customerTotalCount,
    searchCustomers,
    tyres,
    tyreTotalCount,
    searchTyres,
    batteries,
    batteryTotalCount,
    searchBatteries,
    initializing,
    loadingCustomers,
    loadingTyres,
    loadingBatteries,
    submitting,
    error,
    totalAmount,
    updateField,
    changeCategory,
    addLine,
    removeLine,
    updateLine,
    setLineTyre,
    setLineBattery,
    reloadCustomers,
    reloadTyres,
    reloadBatteries,
    changeCustomerMode,
    changeWalkinCustomer,
    selectCustomer,
    selectTyreForInquiry,
    selectBatteryForInquiry,
    walkinCustomerErrors,
    discountViolations,
    handleSubmit,
  } = useInquiryForm({ onSuccess: handleSuccess, onError: handleError, initialCategory })

  const handleCloseCustomerDialog = useCallback(() => setIsCreateCustomerOpen(false), [])
  const handleCloseTyreDialog = useCallback(() => setIsCreateTyreOpen(false), [])
  const handleCloseBatteryDialog = useCallback(() => setIsCreateBatteryOpen(false), [])

  const handleCustomerCreated = useCallback(
    async (customer: CustomerRecord) => {
      await reloadCustomers(customer)
      selectCustomer(customer.CustomerID)
    },
    [reloadCustomers, selectCustomer],
  )

  const handleTyreCreated = useCallback(
    async (tyre: TyreRecord) => {
      await reloadTyres(tyre)
      selectTyreForInquiry(tyre.Id)
    },
    [reloadTyres, selectTyreForInquiry],
  )

  const handleBatteryCreated = useCallback(
    async (battery: BatteryRecord) => {
      await reloadBatteries(battery)
      selectBatteryForInquiry(battery.Id)
    },
    [reloadBatteries, selectBatteryForInquiry],
  )

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Sales</p>
          <h1>Create Inquiry</h1>
          <p className="hero-text">Log a new customer inquiry and track product specifications for review.</p>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        {initializing ? <LoadingState message="Loading options…" /> : null}
        {error && !submitting ? <p className="hero-text error-text">{error}</p> : null}

        <InquiryForm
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
            submitting,
            totalAmount,
            walkinCustomerErrors,
            discountViolations,
          }}
          actions={{
            onChangeDate: (v) => updateField("Date", v),
            onChangeCategory: changeCategory,
            onChangeCustomer: (v) => updateField("CustomerID", v),
            onSearchCustomers: searchCustomers,
            onChangeCustomerMode: changeCustomerMode,
            onChangeWalkinCustomer: changeWalkinCustomer,
            onChangeNotes: (v) => updateField("Notes", v),
            onOpenCreateCustomer: () => setIsCreateCustomerOpen(true),
            onOpenCreateTyre: () => setIsCreateTyreOpen(true),
            onOpenCreateBattery: () => setIsCreateBatteryOpen(true),
            onAddLine: addLine,
            onRemoveLine: removeLine,
            onChangeLineTyre: setLineTyre,
            onChangeLineBattery: setLineBattery,
            onSearchTyres: searchTyres,
            onSearchBatteries: searchBatteries,
            onChangeLinePrice: (id, v) => updateLine(id, "Price", v),
            onChangeLineDiscount: (id, v) => updateLine(id, "Discount", v),
            onChangeLineQty: (id, v) => updateLine(id, "Qty", v),
            onSubmit: handleSubmit,
            onCancel: () => navigate("/inquiries"),
          }}
        />
      </section>

      <PermissionGate permission="customers.manage">
        <CreateCustomerDialog
          isOpen={isCreateCustomerOpen}
          onClose={handleCloseCustomerDialog}
          onCreated={handleCustomerCreated}
        />
      </PermissionGate>
      <PermissionGate permission="inventory.manage">
        <CreateTyreDialog
          isOpen={isCreateTyreOpen}
          onClose={handleCloseTyreDialog}
          onCreated={handleTyreCreated}
        />
        <CreateBatteryDialog
          isOpen={isCreateBatteryOpen}
          onClose={handleCloseBatteryDialog}
          onCreated={handleBatteryCreated}
        />
      </PermissionGate>
    </main>
  )
}
