import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Plus, Trash2 } from "lucide-react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { TyreIcon, BatteryIcon } from "../../../shared/ui/icons"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { stockTransferService } from "../services/stockTransferService"
import type {
  StockTransferCategory,
  TransferableLotOption,
} from "../models/stockTransfer"

type LocationOption = {
  Id: number
  LocationCode: string
  LocationName: string
  BranchId: number
  Branch: string
}

type DraftLine = {
  rowId: number
  lotKey: string
  qty: number
}

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

function lotKeyOf(lot: TransferableLotOption): string {
  return lot.BatchID !== null ? `batch:${lot.BatchID}` : `sm:${lot.StorageManagerID}`
}

function lotOptionLabel(lot: TransferableLotOption): string {
  const batchPart =
    lot.Category === "battery"
      ? [lot.BatchCode ? `Batch ${lot.BatchCode}` : "Unbatched", lot.ExpiryDate ? `Exp ${lot.ExpiryDate}` : null]
          .filter(Boolean)
          .join(" · ")
      : lot.DOT
        ? `DOT ${lot.DOT}`
        : "No DOT"
  return `${lot.ItemLabel} — ${batchPart} (Avail: ${lot.AvailableQty})`
}

export default function StockTransferCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()

  const initialCat: StockTransferCategory =
    searchParams.get("category") === "battery" ? "battery" : "tyre"
  const initialFromLoc = searchParams.get("fromLocationId")
    ? Number(searchParams.get("fromLocationId"))
    : ""

  const [category, setCategory] = useState<StockTransferCategory>(initialCat)
  const [transferDate, setTransferDate] = useState<string>(getLocalToday)
  const [fromLocationId, setFromLocationId] = useState<number | "">(initialFromLoc)
  const [toLocationId, setToLocationId] = useState<number | "">("")
  const [vehicleNo, setVehicleNo] = useState("")
  const [driverName, setDriverName] = useState("")
  const [notes, setNotes] = useState("")

  const [tyreLocations, setTyreLocations] = useState<LocationOption[]>([])
  const [batteryLocations, setBatteryLocations] = useState<LocationOption[]>([])
  const [availableLots, setAvailableLots] = useState<TransferableLotOption[]>([])
  const [lines, setLines] = useState<DraftLine[]>([{ rowId: 1, lotKey: "", qty: 1 }])

  const [initializing, setInitializing] = useState(true)
  const [loadingLots, setLoadingLots] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    setInitializing(true)
    Promise.all([
      window.api.storageLocations.getStorageLocations(),
      window.api.batteryLocations.getBatteryLocations(),
    ])
      .then(([tLocs, bLocs]) => {
        if (!active) return
        setTyreLocations(
          tLocs.map((l: any) => ({
            Id: Number(l.Id),
            LocationCode: l.LocationCode || "",
            LocationName: l.LocationName || "",
            BranchId: Number(l.BranchId),
            Branch: l.Branch || "",
          })),
        )
        setBatteryLocations(
          bLocs.map((l: any) => ({
            Id: Number(l.Id),
            LocationCode: l.LocationCode || "",
            LocationName: l.LocationName || "",
            BranchId: Number(l.BranchId),
            Branch: l.Branch || "",
          })),
        )
      })
      .catch((err) => {
        if (!active) return
        showToast({
          variant: "error",
          title: "Failed to load locations",
          message: err instanceof Error ? err.message : "Could not load storage locations",
        })
      })
      .finally(() => {
        if (active) setInitializing(false)
      })

    return () => {
      active = false
    }
  }, [showToast])

  useEffect(() => {
    if (fromLocationId === "") {
      setAvailableLots([])
      return
    }
    let active = true
    setLoadingLots(true)
    stockTransferService
      .getAvailableLots({ category, locationId: Number(fromLocationId) })
      .then((rows) => {
        if (active) setAvailableLots(rows)
      })
      .catch((err) => {
        if (!active) return
        setAvailableLots([])
        showToast({
          variant: "error",
          title: "Failed to load source stock",
          message: err instanceof Error ? err.message : "Could not fetch available lots",
        })
      })
      .finally(() => {
        if (active) setLoadingLots(false)
      })
    return () => {
      active = false
    }
  }, [category, fromLocationId, showToast])

  const locations = category === "battery" ? batteryLocations : tyreLocations
  const destinationLocations = useMemo(
    () => locations.filter((l) => l.Id !== Number(fromLocationId)),
    [locations, fromLocationId],
  )
  const lotByKey = useMemo(
    () => new Map(availableLots.map((lot) => [lotKeyOf(lot), lot])),
    [availableLots],
  )

  const handleCategoryChange = (next: StockTransferCategory) => {
    if (next === category) return
    setCategory(next)
    setFromLocationId("")
    setToLocationId("")
    setAvailableLots([])
    setLines([{ rowId: Date.now(), lotKey: "", qty: 1 }])
  }

  const handleFromLocationChange = (val: string) => {
    const nextId = val ? Number(val) : ""
    setFromLocationId(nextId)
    if (nextId !== "" && nextId === toLocationId) {
      setToLocationId("")
    }
    setLines([{ rowId: Date.now(), lotKey: "", qty: 1 }])
  }

  const addLine = () => {
    setLines((prev) => [...prev, { rowId: Date.now() + Math.floor(Math.random() * 1000), lotKey: "", qty: 1 }])
  }

  const removeLine = (rowId: number) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.rowId !== rowId)))
  }

  const updateLine = (rowId: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)))
  }

  const totalUnits = useMemo(
    () => lines.reduce((sum, l) => sum + (l.lotKey ? Math.max(0, Number(l.qty) || 0) : 0), 0),
    [lines],
  )

  const totalValue = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const lot = lotByKey.get(l.lotKey)
        if (!lot) return sum
        return sum + (Math.max(0, Number(l.qty) || 0) * lot.UnitCost)
      }, 0),
    [lines, lotByKey],
  )

  const submitTransfer = async (dispatchImmediately: boolean) => {
    if (fromLocationId === "" || toLocationId === "") {
      showToast({
        variant: "error",
        title: "Locations required",
        message: "Select both a source location and a destination location.",
      })
      return
    }

    const payloadLines = []
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      const lot = lotByKey.get(line.lotKey)
      if (!lot) {
        showToast({
          variant: "error",
          title: `Line ${i + 1} incomplete`,
          message: "Select a valid stock lot/batch on every line.",
        })
        return
      }
      const qty = Math.floor(Number(line.qty) || 0)
      if (qty <= 0 || qty > lot.AvailableQty) {
        showToast({
          variant: "error",
          title: `Line ${i + 1} invalid quantity`,
          message: `Quantity must be between 1 and ${lot.AvailableQty}.`,
        })
        return
      }
      payloadLines.push({
        SourceStorageManagerID: lot.StorageManagerID,
        SourceBatchID: lot.BatchID,
        RequestedQty: qty,
      })
    }

    setSubmitting(true)
    try {
      const created = await stockTransferService.create({
        Category: category,
        FromLocationID: Number(fromLocationId),
        ToLocationID: Number(toLocationId),
        TransferDate: transferDate,
        VehicleNo: vehicleNo.trim() || null,
        DriverName: driverName.trim() || null,
        Notes: notes.trim() || null,
        dispatchImmediately,
        Lines: payloadLines,
      })

      showToast({
        variant: "success",
        title: dispatchImmediately ? "Stock Transfer Dispatched" : "Stock Transfer Draft Saved",
        message: dispatchImmediately
          ? `${created.TransferNo} is now In Transit.`
          : `${created.TransferNo} saved as Draft.`,
      })
      navigate(`/stock-transfers/${created.ID}`)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Transfer Failed",
        message: err instanceof Error ? err.message : "Failed to create stock transfer",
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="app-shell">
      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Inventory Control</p>
            <h2>Create Stock Transfer Note (STN)</h2>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-transfers")}
              disabled={submitting}
            >
              <ArrowLeft size={15} />
              <span>Back to Transfers</span>
            </button>
          </div>
        </div>

        {initializing ? <LoadingState message="Loading branch locations…" /> : null}

        <form
          className="login-form"
          onSubmit={(e) => {
            e.preventDefault()
            void submitTransfer(false)
          }}
        >
          <div className="login-form-full-span po-top-bar">
            <label className="field-label inq-date-label">
              <span className="po-date-label">Transfer Date</span>
              <input
                type="date"
                className="text-input inq-date-input"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                disabled={submitting}
                required
              />
            </label>

            <div className="po-category-group">
              <span className="po-category-label">Category:</span>
              <div className="po-category-segment" role="radiogroup" aria-label="Transfer Category">
                <button
                  type="button"
                  role="radio"
                  aria-checked={category === "tyre"}
                  className={`po-category-pill ${category === "tyre" ? "po-category-pill-active" : ""}`}
                  onClick={() => handleCategoryChange("tyre")}
                  disabled={submitting}
                >
                  <TyreIcon />
                  <span>Tyres</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={category === "battery"}
                  className={`po-category-pill ${category === "battery" ? "po-category-pill-active" : ""}`}
                  onClick={() => handleCategoryChange("battery")}
                  disabled={submitting}
                >
                  <BatteryIcon />
                  <span>Batteries</span>
                </button>
              </div>
            </div>
          </div>

          <label className="field-label">
            From Location (Source) *
            <select
              className="text-input"
              value={fromLocationId}
              onChange={(e) => handleFromLocationChange(e.target.value)}
              disabled={submitting || initializing}
              required
            >
              <option value="">Select source location</option>
              {locations.map((loc) => (
                <option key={loc.Id} value={loc.Id}>
                  {loc.Branch} — {loc.LocationCode ? `${loc.LocationCode} ` : ""}
                  {loc.LocationName}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            To Location (Destination) *
            <select
              className="text-input"
              value={toLocationId}
              onChange={(e) => setToLocationId(e.target.value ? Number(e.target.value) : "")}
              disabled={submitting || initializing}
              required
            >
              <option value="">Select destination location</option>
              {destinationLocations.map((loc) => (
                <option key={loc.Id} value={loc.Id}>
                  {loc.Branch} — {loc.LocationCode ? `${loc.LocationCode} ` : ""}
                  {loc.LocationName}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Vehicle Number (Optional)
            <input
              type="text"
              className="text-input"
              value={vehicleNo}
              onChange={(e) => setVehicleNo(e.target.value)}
              placeholder="e.g. WP-LL-4421"
              disabled={submitting}
            />
          </label>

          <label className="field-label">
            Driver Name (Optional)
            <input
              type="text"
              className="text-input"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              placeholder="e.g. Kamal Perera"
              disabled={submitting}
            />
          </label>

          <div className="table-scroll table-scroll-wide login-form-full-span">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Source {category === "battery" ? "Battery Batch" : "Tyre DOT Lot"} *</th>
                  <th className="text-right">Available</th>
                  <th className="text-right">Transfer Qty *</th>
                  <th className="text-right">Unit Cost</th>
                  <th className="text-right">Line Value</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const selectedLot = lotByKey.get(line.lotKey)
                  const usedKeys = new Set(
                    lines.filter((other) => other.rowId !== line.rowId && other.lotKey).map((other) => other.lotKey),
                  )
                  const qtyNum = Math.max(0, Number(line.qty) || 0)

                  return (
                    <tr key={line.rowId}>
                      <td>
                        <select
                          className="text-input"
                          value={line.lotKey}
                          onChange={(e) => {
                            const nextKey = e.target.value
                            const nextLot = lotByKey.get(nextKey)
                            updateLine(line.rowId, {
                              lotKey: nextKey,
                              qty: nextLot ? Math.min(Math.max(1, line.qty), nextLot.AvailableQty) : 1,
                            })
                          }}
                          disabled={submitting || fromLocationId === "" || loadingLots}
                          required
                        >
                          <option value="">
                            {fromLocationId === ""
                              ? "Select source location first"
                              : loadingLots
                                ? "Loading stock lots…"
                                : availableLots.length === 0
                                  ? "No stock available at source location"
                                  : "Select stock lot / batch"}
                          </option>
                          {availableLots
                            .filter((lot) => !usedKeys.has(lotKeyOf(lot)))
                            .map((lot) => (
                              <option key={lotKeyOf(lot)} value={lotKeyOf(lot)}>
                                {lotOptionLabel(lot)}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {selectedLot ? selectedLot.AvailableQty : "—"}
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          className="text-input stock-ctrl-qty-input"
                          min={1}
                          max={selectedLot?.AvailableQty ?? 99999}
                          value={line.qty}
                          onChange={(e) => updateLine(line.rowId, { qty: Number(e.target.value) })}
                          disabled={submitting || !selectedLot}
                          required
                        />
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {selectedLot ? formatLKR(selectedLot.UnitCost) : "—"}
                      </td>
                      <td className="text-right customer-stmt-nowrap">
                        {selectedLot ? formatLKR(qtyNum * selectedLot.UnitCost) : "—"}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={() => removeLine(line.rowId)}
                          disabled={submitting || lines.length <= 1}
                          aria-label="Remove transfer line"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="ar-aging-totals-row">
                  <th colSpan={2}>Transfer Summary ({lines.length} line{lines.length === 1 ? "" : "s"})</th>
                  <th className="text-right">{totalUnits} units</th>
                  <th />
                  <th className="text-right">{formatLKR(totalValue)}</th>
                  <th />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="header-actions login-form-full-span">
            <button
              type="button"
              className="secondary-action"
              onClick={addLine}
              disabled={submitting || fromLocationId === "" || availableLots.length === 0}
            >
              <Plus size={15} />
              <span>Add Stock Line</span>
            </button>
          </div>

          <label className="field-label login-form-full-span">
            Notes / Instructions
            <textarea
              className="text-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional dispatch instructions or branch request reference"
              disabled={submitting}
            />
          </label>

          <div className="header-actions login-form-full-span stock-ctrl-submit-row">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-transfers")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="secondary-action" disabled={submitting}>
              {submitting ? "Saving..." : "Save as Draft"}
            </button>
            <button
              type="button"
              className="primary-action"
              onClick={() => void submitTransfer(true)}
              disabled={submitting}
            >
              {submitting ? "Dispatching..." : "Create & Dispatch Now"}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
