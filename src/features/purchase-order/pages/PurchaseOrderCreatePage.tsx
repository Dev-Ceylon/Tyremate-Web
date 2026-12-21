import { useState, useCallback } from "react"
import { useSearchParams, useNavigate } from "@/lib/router"
import { PurchaseOrderForm } from "../components/PurchaseOrderForm"
import { SupplierSelectionModal } from "../components/SupplierSelectionModal"
import { CreateTyreDialog } from "../../master-data/tyres/components/CreateTyreDialog"
import { CreateBatteryDialog } from "../../master-data/batteries/components/CreateBatteryDialog"
import { usePurchaseOrderCreate } from "../hooks/usePurchaseOrderCreate"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import type { TyreRecord } from "../../master-data/tyres/models/tyre"
import type { BatteryRecord } from "../../master-data/batteries/models/battery"
import type { POCategory } from "@/shared/constants/poCategoryConstants"

export default function PurchaseOrderCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inquiryIdParam = searchParams.get("inquiryId")
  const categoryParam = searchParams.get("category") as POCategory | null
  const initialCategory: POCategory = categoryParam === "battery" ? "battery" : "tyre"
  const inquiryId = inquiryIdParam ? Number(inquiryIdParam) : null
  const { formState, formActions, modalState, modalActions } = usePurchaseOrderCreate(inquiryId, initialCategory)
  const { showToast } = useToast()
  const [isCreateTyreOpen, setIsCreateTyreOpen] = useState(false)
  const [isCreateBatteryOpen, setIsCreateBatteryOpen] = useState(false)

  const handleTyreCreated = useCallback(
    async (tyre: TyreRecord) => {
      await formActions.reloadTyres()
      formActions.selectTyreForOrder(tyre.Id)
      showToast({
        variant: "success",
        title: "Tyre created",
        message: "New tyre is ready and added to this purchase order.",
      })
    },
    [formActions, showToast],
  )

  const handleBatteryCreated = useCallback(
    async (battery: BatteryRecord) => {
      await formActions.reloadBatteries()
      formActions.selectBatteryForOrder(battery.Id)
      showToast({
        variant: "success",
        title: "Battery created",
        message: "New battery is ready and added to this purchase order.",
      })
    },
    [formActions, showToast],
  )

  const handleCancel = () => {
    if (inquiryId) {
      navigate(`/inquiries/${inquiryId}`)
    } else {
      navigate("/purchase-orders")
    }
  }

  return (
    <main className="app-shell">
      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Purchase Order</p>
            <h2>Create Purchase Order{inquiryId ? ` from Inquiry #${inquiryId}` : ""}</h2>
          </div>
        </div>

        {formState.initializing ? <LoadingState message="Loading options…" /> : null}
        {formState.error ? <p className="hero-text">{formState.error}</p> : null}

        <PurchaseOrderForm
          state={formState}
          actions={{
            ...formActions,
            onCategoryChange: formState.setCategory,
          }}
          onOpenCreateTyre={() => setIsCreateTyreOpen(true)}
          onOpenCreateBattery={() => setIsCreateBatteryOpen(true)}
          onCancel={handleCancel}
        />

        {modalState.activeLine && (
          <SupplierSelectionModal
            isOpen={modalState.isOpen}
            onClose={modalActions.onClose}
            category={modalState.category === "battery" ? "battery" : "tyre"}
            itemId={modalState.itemId}
            itemLabel={modalState.itemLabel}
            tyreId={modalState.activeLine.TyreID}
            batteryId={modalState.activeLine.BatteryID}
            tyreLabel={modalState.tyreLabel}
            lineQty={modalState.activeLine.Qty}
            existingSuppliers={modalState.activeLine.Suppliers}
            onConfirm={modalActions.onConfirm}
          />
        )}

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
      </section>
    </main>
  )
}
