import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Plus, Trash2 } from "lucide-react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { TyreIcon, BatteryIcon } from "../../../shared/ui/icons"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { stockTransferService } from "../../stock-transfer/services/stockTransferService"
import type { TransferableLotOption } from "../../stock-transfer/models/stockTransfer"
import type { TyreRecord } from "../../master-data/tyres/models/tyre"
import type { BatteryRecord } from "../../master-data/batteries/models/battery"
import { stockAdjustmentService } from "../services/stockAdjustmentService"
import {
  STOCK_ADJUSTMENT_REASON_LABELS,
  type CreateStockAdjustmentLinePayload,
  type StockAdjustmentCategory,
  type StockAdjustmentReasonCode,
} from "../models/stockAdjustment"

type LocationOption = {
  Id: number
  LocationCode: string
  LocationName: string
  BranchId: number
  Branch: string
}

type LineMode = "existing-count" | "existing-delta" | "new-lot"

type DraftLine = {
  rowId: number
  mode: LineMode
  lotKey: string
  countedQty: string
  deltaQty: string
  itemId: string
  dot: string
  batchCode: string
  mfgDate: string
  expiryDate: string
  newQty: string
  lineNote: string
}

const REASON_OPTIONS = Object.entries(STOCK_ADJUSTMENT_REASON_LABELS) as Array<
  [StockAdjustmentReasonCode, string]
>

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
      ? [
          lot.BatchCode ? `Batch ${lot.BatchCode}` : "Unbatched",
          lot.ExpiryDate ? `Exp ${lot.ExpiryDate}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : lot.DOT
        ? `DOT ${lot.DOT}`
        : "No DOT"
  return `${lot.ItemLabel} — ${batchPart} (System Qty: ${lot.AvailableQty})`
}

function makeEmptyLine(mode: LineMode = "existing-count"): DraftLine {
  return {
    rowId: Date.now() + Math.floor(Math.random() * 10000),
    mode,
    lotKey: "",
    countedQty: "",
    deltaQty: "-1",
    itemId: "",
    dot: "",
    batchCode: "",
    mfgDate: "",
    expiryDate: "",
    newQty: "1",
    lineNote: "",
  }
}

function formatSignedQty(delta: number): string {
  if (delta > 0) return `+${delta}`
  return String(delta)
}

function formatSignedLKR(value: number): string {
  if (value > 0) return `+${formatLKR(value)}`
  if (value < 0) return `-${formatLKR(Math.abs(value))}`
  return formatLKR(0)
}

export default function StockAdjustmentCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()
  const { hasPermission } = useAuthorization()
  const canAutoApprove = hasPermission("violations.approve")

  const initialCat: StockAdjustmentCategory =
    searchParams.get("category") === "battery" ? "battery" : "tyre"
  const initialLocation = searchParams.get("locationId")
    ? Number(searchParams.get("locationId"))
    : ""

  const [category, setCategory] = useState<StockAdjustmentCategory>(initialCat)
  const [adjustmentDate, setAdjustmentDate] = useState<string>(getLocalToday)
  const [locationId, setLocationId] = useState<number | "">(initialLocation)
  const [reasonCode, setReasonCode] = useState<StockAdjustmentReasonCode>("STOCK_TAKE")
  const [referenceNo, setReferenceNo] = useState("")
  const [notes, setNotes] = useState("")

  const [tyreLocations, setTyreLocations] = useState<LocationOption[]>([])
  const [batteryLocations, setBatteryLocations] = useState<LocationOption[]>([])
  const [tyres, setTyres] = useState<TyreRecord[]>([])
  const [batteries, setBatteries] = useState<BatteryRecord[]>([])
  const [availableLots, setAvailableLots] = useState<TransferableLotOption[]>([])
  const [lines, setLines] = useState<DraftLine[]>(() => [makeEmptyLine("existing-count")])

  const [initializing, setInitializing] = useState(true)
  const [loadingLots, setLoadingLots] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    setInitializing(true)
    Promise.all([
      window.api.storageLocations.getStorageLocations(),
      window.api.batteryLocations.getBatteryLocations(),
      window.api.tyres.getTyres(),
      window.api.batteries.getBatteries(),
    ])
      .then(([tLocs, bLocs, tyreRows, batteryRows]) => {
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
        setTyres(tyreRows)
        setBatteries(batteryRows)
      })
      .catch((err) => {
        if (!active) return
        showToast({
          variant: "error",
          title: "Failed to load master data",
          message: err instanceof Error ? err.message : "Could not load locations or catalog",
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
    if (locationId === "") {
      setAvailableLots([])
      return
    }
    let active = true
    setLoadingLots(true)
    stockTransferService
      .getAvailableLots({ category, locationId: Number(locationId) })
      .then((rows) => {
        if (active) setAvailableLots(rows)
      })
      .catch((err) => {
        if (!active) return
        setAvailableLots([])
        showToast({
          variant: "error",
          title: "Failed to load location stock",
          message: err instanceof Error ? err.message : "Could not fetch stock lots",
        })
      })
      .finally(() => {
        if (active) setLoadingLots(false)
      })
    return () => {
      active = false
    }
  }, [category, locationId, showToast])

  const locations = category === "battery" ? batteryLocations : tyreLocations
  const lotByKey = useMemo(
    () => new Map(availableLots.map((lot) => [lotKeyOf(lot), lot])),
    [availableLots],
  )
  const tyreById = useMemo(
    () => new Map(tyres.map((t) => [String(t.Id), t])),
    [tyres],
  )
  const batteryById = useMemo(
    () => new Map(batteries.map((b) => [String(b.Id), b])),
    [batteries],
  )

  const handleCategoryChange = (next: StockAdjustmentCategory) => {
    if (next === category) return
    setCategory(next)
    setLocationId("")
    setAvailableLots([])
    setLines([makeEmptyLine(reasonCode === "FOUND" ? "new-lot" : "existing-count")])
  }

  const handleLocationChange = (val: string) => {
    const nextId = val ? Number(val) : ""
    setLocationId(nextId)
    setLines([makeEmptyLine(reasonCode === "FOUND" ? "new-lot" : "existing-count")])
  }

  const addLine = (mode: LineMode) => {
    setLines((prev) => [...prev, makeEmptyLine(mode)])
  }

  const removeLine = (rowId: number) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.rowId !== rowId)))
  }

  const updateLine = (rowId: number, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.rowId === rowId ? { ...l, ...patch } : l)))
  }

  const lineComputations = useMemo(() => {
    return lines.map((line) => {
      if (line.mode === "new-lot") {
        const qty = Math.floor(Number(line.newQty) || 0)
        const unitCost =
          category === "battery"
            ? Number(batteryById.get(line.itemId)?.PurchasedPrice ?? 0)
            : Number(tyreById.get(line.itemId)?.PurchasedPrice ?? 0)
        const hasItem = Boolean(line.itemId)
        const delta = hasItem && qty > 0 ? qty : 0
        return {
          systemBefore: 0,
          delta,
          systemAfter: delta,
          unitCost,
          valueImpact: Math.round(delta * unitCost * 100) / 100,
        }
      }

      const lot = lotByKey.get(line.lotKey)
      if (!lot) {
        return { systemBefore: 0, delta: 0, systemAfter: 0, unitCost: 0, valueImpact: 0 }
      }

      const systemBefore = lot.AvailableQty
      let delta = 0
      if (line.mode === "existing-count") {
        if (line.countedQty.trim() !== "") {
          const counted = Math.floor(Number(line.countedQty))
          if (Number.isFinite(counted) && counted >= 0) {
            delta = counted - systemBefore
          }
        }
      } else {
        const rawDelta = Math.trunc(Number(line.deltaQty))
        if (Number.isFinite(rawDelta)) {
          delta = rawDelta
        }
      }

      const systemAfter = systemBefore + delta
      const unitCost = lot.UnitCost
      return {
        systemBefore,
        delta,
        systemAfter,
        unitCost,
        valueImpact: Math.round(delta * unitCost * 100) / 100,
      }
    })
  }, [lines, category, lotByKey, tyreById, batteryById])

  const totals = useMemo(() => {
    let netQty = 0
    let shrinkage = 0
    let gain = 0
    let netValue = 0
    for (const c of lineComputations) {
      netQty += c.delta
      netValue += c.valueImpact
      if (c.valueImpact < 0) shrinkage += Math.abs(c.valueImpact)
      if (c.valueImpact > 0) gain += c.valueImpact
    }
    return {
      netQty,
      shrinkage: Math.round(shrinkage * 100) / 100,
      gain: Math.round(gain * 100) / 100,
      netValue: Math.round(netValue * 100) / 100,
    }
  }, [lineComputations])

  const submitAdjustment = async (autoApprove: boolean) => {
    if (locationId === "") {
      showToast({
        variant: "error",
        title: "Storage location required",
        message: "Select the branch storage location being adjusted.",
      })
      return
    }

    const trimmedNotes = notes.trim()
    if (trimmedNotes.length < 3) {
      showToast({
        variant: "error",
        title: "Explanation required",
        message: "Provide audit notes (at least 3 characters) explaining the adjustment.",
      })
      return
    }

    const payloadLines: CreateStockAdjustmentLinePayload[] = []
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i]
      const rowNo = i + 1

      if (line.mode === "new-lot") {
        const itemId = Number(line.itemId)
        if (!itemId) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} incomplete`,
            message: `Select a ${category === "battery" ? "battery" : "tyre"} model for the new lot.`,
          })
          return
        }
        const qty = Math.floor(Number(line.newQty) || 0)
        if (qty <= 0) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} invalid quantity`,
            message: "New stock lot quantity must be a positive whole number.",
          })
          return
        }

        payloadLines.push(
          category === "battery"
            ? {
                BatteryID: itemId,
                BatchCode: line.batchCode.trim() || null,
                MfgDate: line.mfgDate || null,
                ExpiryDate: line.expiryDate || null,
                AdjustmentQty: qty,
                LineNote: line.lineNote.trim() || null,
              }
            : {
                TyreID: itemId,
                DOT: line.dot.trim() || null,
                AdjustmentQty: qty,
                LineNote: line.lineNote.trim() || null,
              },
        )
        continue
      }

      const lot = lotByKey.get(line.lotKey)
      if (!lot) {
        showToast({
          variant: "error",
          title: `Line ${rowNo} incomplete`,
          message: "Select an existing stock lot/batch or switch this line to Add New Lot.",
        })
        return
      }

      if (line.mode === "existing-count") {
        if (line.countedQty.trim() === "") {
          showToast({
            variant: "error",
            title: `Line ${rowNo} missing count`,
            message: "Enter the physical counted quantity.",
          })
          return
        }
        const counted = Math.floor(Number(line.countedQty))
        if (!Number.isInteger(counted) || counted < 0) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} invalid count`,
            message: "Counted quantity must be 0 or greater.",
          })
          return
        }
        if (counted === lot.AvailableQty) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} has no variance`,
            message: `Counted qty (${counted}) matches system qty (${lot.AvailableQty}).`,
          })
          return
        }
        payloadLines.push({
          StorageManagerID: lot.StorageManagerID,
          BatchID: lot.BatchID,
          CountedQty: counted,
          LineNote: line.lineNote.trim() || null,
        })
      } else {
        const delta = Math.trunc(Number(line.deltaQty))
        if (!Number.isInteger(delta) || delta === 0) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} invalid delta`,
            message: "Adjustment delta must be a non-zero whole number (e.g. -2 or +3).",
          })
          return
        }
        if (lot.AvailableQty + delta < 0) {
          showToast({
            variant: "error",
            title: `Line ${rowNo} exceeds stock`,
            message: `Delta (${delta}) would reduce stock below 0 (available: ${lot.AvailableQty}).`,
          })
          return
        }
        payloadLines.push({
          StorageManagerID: lot.StorageManagerID,
          BatchID: lot.BatchID,
          AdjustmentQty: delta,
          LineNote: line.lineNote.trim() || null,
        })
      }
    }

    setSubmitting(true)
    try {
      const created = await stockAdjustmentService.create({
        Category: category,
        LocationID: Number(locationId),
        ReasonCode: reasonCode,
        AdjustmentDate: adjustmentDate,
        ReferenceNo: referenceNo.trim() || null,
        Notes: trimmedNotes,
        autoApprove,
        Lines: payloadLines,
      })

      showToast({
        variant: "success",
        title: autoApprove ? "Adjustment Approved & Applied" : "Adjustment Submitted for Approval",
        message: autoApprove
          ? `${created.AdjustmentNo} posted immediately to live inventory.`
          : `${created.AdjustmentNo} created in Pending status awaiting Manager/Admin approval.`,
      })
      navigate(`/stock-adjustments/${created.ID}`)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Adjustment Failed",
        message: err instanceof Error ? err.message : "Failed to create stock adjustment",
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
            <h2>Create Stock Adjustment Voucher</h2>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-adjustments")}
              disabled={submitting}
            >
              <ArrowLeft size={15} />
              <span>Back to Adjustments</span>
            </button>
          </div>
        </div>

        {initializing ? <LoadingState message="Loading storage locations and catalog…" /> : null}

        <form
          className="login-form"
          onSubmit={(e) => {
            e.preventDefault()
            void submitAdjustment(false)
          }}
        >
          <div className="login-form-full-span po-top-bar">
            <label className="field-label inq-date-label">
              <span className="po-date-label">Adjustment Date</span>
              <input
                type="date"
                className="text-input inq-date-input"
                value={adjustmentDate}
                onChange={(e) => setAdjustmentDate(e.target.value)}
                disabled={submitting}
                required
              />
            </label>

            <div className="po-category-group">
              <span className="po-category-label">Category:</span>
              <div className="po-category-segment" role="radiogroup" aria-label="Adjustment Category">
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
            Storage Location *
            <select
              className="text-input"
              value={locationId}
              onChange={(e) => handleLocationChange(e.target.value)}
              disabled={submitting || initializing}
              required
            >
              <option value="">Select branch storage location</option>
              {locations.map((loc) => (
                <option key={loc.Id} value={loc.Id}>
                  {loc.Branch} — {loc.LocationCode ? `${loc.LocationCode} ` : ""}
                  {loc.LocationName}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Reason Code *
            <select
              className="text-input"
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value as StockAdjustmentReasonCode)}
              disabled={submitting}
              required
            >
              {REASON_OPTIONS.map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label login-form-full-span">
            Reference Number (Optional)
            <input
              type="text"
              className="text-input"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. Q4-AUDIT-SHEET-02 or INC-2026-11"
              disabled={submitting}
            />
          </label>

          <div className="table-scroll table-scroll-wide login-form-full-span">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Entry Mode</th>
                  <th>{category === "battery" ? "Battery Lot / Model" : "Tyre DOT Lot / Model"} *</th>
                  <th className="text-right">System</th>
                  <th className="text-right">Count / Delta *</th>
                  <th className="text-right">After</th>
                  <th className="text-right">Value Impact</th>
                  <th>Line Note</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, idx) => {
                  const computed = lineComputations[idx]
                  const selectedLot = lotByKey.get(line.lotKey)
                  const usedKeys = new Set(
                    lines
                      .filter(
                        (other) =>
                          other.rowId !== line.rowId && other.mode !== "new-lot" && other.lotKey,
                      )
                      .map((other) => other.lotKey),
                  )
                  const isNegativeAfter = computed.systemAfter < 0

                  return (
                    <tr key={line.rowId}>
                      <td>
                        <select
                          className="text-input stock-ctrl-mode-select"
                          value={line.mode}
                          onChange={(e) => {
                            const nextMode = e.target.value as LineMode
                            updateLine(line.rowId, {
                              mode: nextMode,
                              lotKey: nextMode === "new-lot" ? "" : line.lotKey,
                              countedQty:
                                nextMode === "existing-count" && selectedLot
                                  ? String(selectedLot.AvailableQty)
                                  : "",
                            })
                          }}
                          disabled={submitting}
                          aria-label="Line entry mode"
                        >
                          <option value="existing-count">Physical Count</option>
                          <option value="existing-delta">Direct +/- Delta</option>
                          <option value="new-lot">Add New Lot (+)</option>
                        </select>
                      </td>

                      <td>
                        {line.mode === "new-lot" ? (
                          <div className="stock-ctrl-new-lot-fields">
                            <select
                              className="text-input"
                              value={line.itemId}
                              onChange={(e) => updateLine(line.rowId, { itemId: e.target.value })}
                              disabled={submitting || locationId === ""}
                              required
                            >
                              <option value="">
                                {category === "battery" ? "Select battery model" : "Select tyre model"}
                              </option>
                              {category === "battery"
                                ? batteries.map((b) => (
                                    <option key={b.Id} value={b.Id}>
                                      {b.Brand || "NA"} {b.Model || "NA"}{" "}
                                      {b.Capacity ? `(${b.Capacity})` : ""}
                                    </option>
                                  ))
                                : tyres.map((t) => (
                                    <option key={t.Id} value={t.Id}>
                                      {t.Brand || "NA"} / {t.Size || "NA"}{" "}
                                      {t.Pattern ? `(${t.Pattern})` : ""}
                                    </option>
                                  ))}
                            </select>

                            {category === "battery" ? (
                              <div className="stock-ctrl-batch-inline">
                                <input
                                  type="text"
                                  className="text-input"
                                  value={line.batchCode}
                                  onChange={(e) =>
                                    updateLine(line.rowId, { batchCode: e.target.value })
                                  }
                                  placeholder="Batch code"
                                  disabled={submitting}
                                />
                                <input
                                  type="date"
                                  className="text-input"
                                  value={line.mfgDate}
                                  onChange={(e) =>
                                    updateLine(line.rowId, { mfgDate: e.target.value })
                                  }
                                  title="Manufacturing Date"
                                  aria-label="Manufacturing Date"
                                  disabled={submitting}
                                />
                                <input
                                  type="date"
                                  className="text-input"
                                  value={line.expiryDate}
                                  onChange={(e) =>
                                    updateLine(line.rowId, { expiryDate: e.target.value })
                                  }
                                  title="Expiry Date"
                                  aria-label="Expiry Date"
                                  disabled={submitting}
                                />
                              </div>
                            ) : (
                              <input
                                type="text"
                                className="text-input"
                                value={line.dot}
                                onChange={(e) => updateLine(line.rowId, { dot: e.target.value })}
                                placeholder="DOT code (optional, e.g. 2425)"
                                disabled={submitting}
                              />
                            )}
                          </div>
                        ) : (
                          <select
                            className="text-input"
                            value={line.lotKey}
                            onChange={(e) => {
                              const nextKey = e.target.value
                              const nextLot = lotByKey.get(nextKey)
                              updateLine(line.rowId, {
                                lotKey: nextKey,
                                countedQty: nextLot ? String(nextLot.AvailableQty) : "",
                              })
                            }}
                            disabled={submitting || locationId === "" || loadingLots}
                            required
                          >
                            <option value="">
                              {locationId === ""
                                ? "Select storage location first"
                                : loadingLots
                                  ? "Loading stock lots…"
                                  : availableLots.length === 0
                                    ? "No lots at location (switch to Add New Lot)"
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
                        )}
                      </td>

                      <td className="text-right customer-stmt-nowrap">
                        {line.mode === "new-lot"
                          ? "0"
                          : selectedLot
                            ? selectedLot.AvailableQty
                            : "—"}
                      </td>

                      <td className="text-right">
                        {line.mode === "new-lot" ? (
                          <input
                            type="number"
                            className="text-input stock-ctrl-qty-input"
                            min={1}
                            value={line.newQty}
                            onChange={(e) => updateLine(line.rowId, { newQty: e.target.value })}
                            disabled={submitting || !line.itemId}
                            aria-label="Found quantity"
                            required
                          />
                        ) : line.mode === "existing-count" ? (
                          <input
                            type="number"
                            className="text-input stock-ctrl-qty-input"
                            min={0}
                            value={line.countedQty}
                            onChange={(e) =>
                              updateLine(line.rowId, { countedQty: e.target.value })
                            }
                            disabled={submitting || !selectedLot}
                            placeholder="Count"
                            aria-label="Physical counted quantity"
                            required
                          />
                        ) : (
                          <input
                            type="number"
                            className="text-input stock-ctrl-qty-input"
                            value={line.deltaQty}
                            onChange={(e) => updateLine(line.rowId, { deltaQty: e.target.value })}
                            disabled={submitting || !selectedLot}
                            placeholder="-1 / +2"
                            aria-label="Signed quantity delta"
                            required
                          />
                        )}
                      </td>

                      <td className="text-right customer-stmt-nowrap">
                        {line.mode === "new-lot" || selectedLot ? (
                          <span className={isNegativeAfter ? "text-danger" : ""}>
                            <strong>{computed.systemAfter}</strong>
                            {computed.delta !== 0 ? (
                              <span
                                className={
                                  computed.delta < 0 ? "text-danger" : "text-success"
                                }
                              >
                                {" "}
                                ({formatSignedQty(computed.delta)})
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td className="text-right customer-stmt-nowrap">
                        {computed.valueImpact !== 0 ? (
                          <strong
                            className={
                              computed.valueImpact < 0 ? "text-danger" : "text-success"
                            }
                          >
                            {formatSignedLKR(computed.valueImpact)}
                          </strong>
                        ) : (
                          "—"
                        )}
                      </td>

                      <td>
                        <input
                          type="text"
                          className="text-input"
                          value={line.lineNote}
                          onChange={(e) => updateLine(line.rowId, { lineNote: e.target.value })}
                          placeholder="Optional line note"
                          disabled={submitting}
                        />
                      </td>

                      <td className="text-right">
                        <button
                          type="button"
                          className="secondary-action table-action"
                          onClick={() => removeLine(line.rowId)}
                          disabled={submitting || lines.length <= 1}
                          aria-label="Remove adjustment line"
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
                  <th colSpan={3}>
                    Adjustment Preview ({lines.length} line{lines.length === 1 ? "" : "s"})
                  </th>
                  <th className="text-right">
                    Net{" "}
                    <span
                      className={
                        totals.netQty < 0
                          ? "text-danger"
                          : totals.netQty > 0
                            ? "text-success"
                            : ""
                      }
                    >
                      {formatSignedQty(totals.netQty)}
                    </span>
                  </th>
                  <th />
                  <th className="text-right">
                    <span
                      className={
                        totals.netValue < 0
                          ? "text-danger"
                          : totals.netValue > 0
                            ? "text-success"
                            : ""
                      }
                    >
                      {formatSignedLKR(totals.netValue)}
                    </span>
                  </th>
                  <th colSpan={2} className="ar-customer-meta">
                    Shrinkage: {formatLKR(totals.shrinkage)} &middot; Gain: {formatLKR(totals.gain)}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="header-actions login-form-full-span">
            <button
              type="button"
              className="secondary-action"
              onClick={() => addLine("existing-count")}
              disabled={submitting || locationId === ""}
            >
              <Plus size={15} />
              <span>Add Lot Line</span>
            </button>
            <button
              type="button"
              className="secondary-action"
              onClick={() => addLine("new-lot")}
              disabled={submitting || locationId === ""}
            >
              <Plus size={15} />
              <span>Add Found / New Lot</span>
            </button>
          </div>

          <label className="field-label login-form-full-span">
            Audit Notes / Explanation *
            <textarea
              className="text-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Required: explain cause of stock variance, physical count team, or damage findings"
              disabled={submitting}
              required
            />
          </label>

          <div className="header-actions login-form-full-span stock-ctrl-submit-row">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/stock-adjustments")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="secondary-action" disabled={submitting}>
              {submitting ? "Submitting..." : "Submit for Approval"}
            </button>
            {canAutoApprove ? (
              <button
                type="button"
                className="primary-action"
                onClick={() => void submitAdjustment(true)}
                disabled={submitting}
              >
                {submitting ? "Applying..." : "Approve & Apply Immediately"}
              </button>
            ) : null}
          </div>
        </form>
      </section>
    </main>
  )
}
