import { useCallback, type ChangeEvent } from "react"
import { useNavigate, useParams } from "@/lib/router"
import { usePurchaseOrderStorageAllocation } from "../hooks/usePurchaseOrderStorageAllocation"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LocationOptions } from "../components/LocationOptions"
import { saveButtonLabel } from "../../../shared/ui/saveButtonLabel"
import { formatOrderItemLabel } from "../../../shared/item/models/itemDisplay"
import { LoadingState } from "../../../shared/ui/progress"

export default function PurchaseOrderAllocateLocationPage() {
  const navigate = useNavigate()
  const { poId } = useParams()
  const { showToast } = useToast()

  const handleSuccess = useCallback(() => {
    showToast({
      variant: "success",
      title: "Success",
      message: "Inventory locations allocated successfully.",
    })
    navigate(`/purchase-orders/${poId}`)
  }, [navigate, poId, showToast])

  const handleError = useCallback(
    (message: string) => {
      showToast({
        variant: "error",
        title: "Error",
        message,
      })
    },
    [showToast],
  )

  const {
    order,
    locations,
    localAllocations,
    loading,
    submitting,
    error,
    actions,
  } = usePurchaseOrderStorageAllocation({ onSuccess: handleSuccess, onError: handleError })

  const handleSaveClick = useCallback(() => {
    void actions.submitAllocations()
  }, [actions])

  const handleCancelClick = useCallback(() => {
    navigate(`/purchase-orders/${poId}`)
  }, [navigate, poId])

  const handleLocationSelect = useCallback(
    (lineId: number) => (e: ChangeEvent<HTMLSelectElement>) => {
      actions.updateAllocation(lineId, Number(e.target.value))
    },
    [actions],
  )

  if (loading) return <main className="app-shell"><LoadingState message="Loading allocation details…" /></main>
  if (error || !order) return <main className="app-shell"><p className="hero-text error-text">{error || "Order not found"}</p></main>

  const isUnified = order.Category === "unified"
  const isBattery = order.Category === "battery"
  const lines = isUnified
    ? order.Items || []
    : (isBattery ? order.Batteries : order.Tyres) || order.Lines || []

  const getReservedByLocation = (itemId: number): Record<number, number> => {
    const reservedByLocation: Record<number, number> = {}

    lines.forEach((other: any) => {
      const otherId = Number(other.Id ?? other.ID)
      if (otherId === itemId) return
      const otherLocationId = localAllocations[otherId]
      if (!otherLocationId) return
      reservedByLocation[otherLocationId] =
        (reservedByLocation[otherLocationId] ?? 0) + other.Qty
    })

    return reservedByLocation
  }

  const categoryNoun = isUnified ? "products" : isBattery ? "batteries" : "tyres"
  const sectionTitle = isUnified ? "Product Line Items" : isBattery ? "Battery Line Items" : "Tyre Line Items"
  const columnHeader = isUnified ? "Product Details" : isBattery ? "Battery Details" : "Tyre Details"

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Inventory Management</p>
          <h1>Allocate Locations: PO #{poId}</h1>
          <p className="hero-text">
            Assign specific storage locations for incoming {categoryNoun} in this purchase order.
          </p>
        </div>
        <div className="header-actions">
          <button
            className="primary-action"
            onClick={handleSaveClick}
            disabled={submitting}
          >
            {saveButtonLabel("allocations", submitting)}
          </button>
          <button className="secondary-action" onClick={handleCancelClick}>
            Cancel
          </button>
        </div>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <h2>{sectionTitle}</h2>
        </div>
        <div className="tm-table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>{columnHeader}</th>
                <th className="text-right">Ordered Qty</th>
                <th>Storage Location</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((item: any) => {
                const lineId = Number(item.Id ?? item.ID)
                const reservedByLocation = getReservedByLocation(lineId)
                const label = isUnified
                  ? `${item.ProductCode || ""} — ${item.ProductName || ""}`
                  : formatOrderItemLabel(item, isBattery ? "battery" : "tyre")
                const validLocations = isUnified
                  ? locations.filter((loc) => {
                      const allowedTypeId = (loc as { AllowedProductTypeId?: number | null }).AllowedProductTypeId
                      return allowedTypeId == null || Number(allowedTypeId) === Number(item.ProductTypeId)
                    })
                  : locations

                return (
                  <tr key={lineId}>
                    <td>
                      <div className="font-medium">{label}</div>
                      {isUnified && item.ProductTypeName && (
                        <div className="secondary-text">{item.ProductTypeName}</div>
                      )}
                    </td>
                    <td className="text-right font-bold">{item.Qty}</td>
                    <td>
                      <select
                        className="text-input"
                        value={localAllocations[lineId] || ""}
                        onChange={handleLocationSelect(lineId)}
                      >
                        <LocationOptions
                          locations={validLocations}
                          tyreQty={item.Qty}
                          reservedByLocation={reservedByLocation}
                        />
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
