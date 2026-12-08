import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Plus, Trash2 } from "lucide-react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import { supplierPayablesService } from "../services/supplierPayablesService"
import type {
  GoodsReceiptForBilling,
  SupplierBillCategory,
  UnbilledGoodsReceiptSummary,
} from "../models/supplierPayables"

type BillMode = "grn" | "direct"

type DirectLine = {
  rowId: number
  description: string
  qty: number
  unitPrice: number
  discountPct: number
}

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

function addDaysIso(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate
  const [y, m, d] = isoDate.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  dt.setUTCDate(dt.getUTCDate() + (Number(days) || 0))
  return [
    dt.getUTCFullYear(),
    String(dt.getUTCMonth() + 1).padStart(2, "0"),
    String(dt.getUTCDate()).padStart(2, "0"),
  ].join("-")
}

function round2(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100
}

export default function SupplierBillCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()

  const initialGrnId = searchParams.get("grnId") ? Number(searchParams.get("grnId")) : ""
  const initialSupplierId = searchParams.get("supplierId")
    ? Number(searchParams.get("supplierId"))
    : ""
  const initialMode: BillMode =
    searchParams.get("mode") === "direct" || (!initialGrnId && Boolean(initialSupplierId))
      ? "direct"
      : "grn"

  const [mode, setMode] = useState<BillMode>(initialMode)
  const [unbilledGrns, setUnbilledGrns] = useState<UnbilledGoodsReceiptSummary[]>([])
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])

  // Shared header fields
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("")
  const [billDate, setBillDate] = useState<string>(getLocalToday)
  const [dueDate, setDueDate] = useState<string>(() => addDaysIso(getLocalToday(), 30))
  const [taxAmount, setTaxAmount] = useState<number>(0)
  const [otherCharges, setOtherCharges] = useState<number>(0)
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [notes, setNotes] = useState("")

  // GRN mode state
  const [selectedGrnId, setSelectedGrnId] = useState<number | "">(initialGrnId)
  const [grnDetail, setGrnDetail] = useState<GoodsReceiptForBilling | null>(null)
  const [grnLinePrices, setGrnLinePrices] = useState<
    Record<number, { unitPrice: number; discountPct: number }>
  >({})
  const [loadingGrn, setLoadingGrn] = useState(false)

  // Direct mode state
  const [supplierId, setSupplierId] = useState<number | "">(initialSupplierId)
  const [category, setCategory] = useState<SupplierBillCategory>("general")
  const [directLines, setDirectLines] = useState<DirectLine[]>([
    { rowId: 1, description: "", qty: 1, unitPrice: 0, discountPct: 0 },
  ])

  const [initializing, setInitializing] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    setInitializing(true)
    Promise.all([
      supplierPayablesService.getUnbilledGrns(),
      window.api.suppliers.getSuppliers(),
    ])
      .then(([grns, supRows]) => {
        if (!active) return
        setUnbilledGrns(grns)
        setSuppliers(supRows)
        if (grns.length === 0 && !initialGrnId && searchParams.get("mode") !== "grn") {
          setMode("direct")
        }
      })
      .catch((err) => {
        if (!active) return
        showToast({
          variant: "error",
          title: "Failed to load data",
          message: err instanceof Error ? err.message : "Could not load unbilled GRNs or suppliers",
        })
      })
      .finally(() => {
        if (active) setInitializing(false)
      })
    return () => {
      active = false
    }
  }, [initialGrnId, searchParams, showToast])

  useEffect(() => {
    if (mode !== "grn" || selectedGrnId === "") {
      setGrnDetail(null)
      return
    }
    let active = true
    setLoadingGrn(true)
    supplierPayablesService
      .getGrnForBilling(Number(selectedGrnId))
      .then((detail) => {
        if (!active) return
        setGrnDetail(detail)
        const nextDate = detail.ReceiptDate || getLocalToday()
        setBillDate(nextDate)
        setDueDate(addDaysIso(nextDate, detail.CreditTermDays ?? 30))
        const nextPrices: Record<number, { unitPrice: number; discountPct: number }> = {}
        for (const l of detail.Lines) {
          nextPrices[l.GoodsReceiptLineID] = {
            unitPrice: Number(l.UnitPrice) || 0,
            discountPct: Number(l.DiscountPct) || 0,
          }
        }
        setGrnLinePrices(nextPrices)
      })
      .catch((err) => {
        if (!active) return
        setGrnDetail(null)
        showToast({
          variant: "error",
          title: "Failed to load GRN",
          message: err instanceof Error ? err.message : "Could not load goods receipt lines",
        })
      })
      .finally(() => {
        if (active) setLoadingGrn(false)
      })
    return () => {
      active = false
    }
  }, [mode, selectedGrnId, showToast])

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.SupplierID === Number(supplierId)) || null,
    [suppliers, supplierId],
  )

  const handleDirectSupplierChange = (val: string) => {
    const nextId = val ? Number(val) : ""
    setSupplierId(nextId)
    const found = suppliers.find((s) => s.SupplierID === Number(nextId))
    if (found) {
      setDueDate(addDaysIso(billDate, Number(found.CreditTermDays ?? 30)))
    }
  }

  const handleBillDateChange = (nextDate: string) => {
    setBillDate(nextDate)
    const termDays =
      mode === "grn"
        ? Number(grnDetail?.CreditTermDays ?? 30)
        : Number(selectedSupplier?.CreditTermDays ?? 30)
    setDueDate(addDaysIso(nextDate, termDays))
  }

  const acceptedGrnLines = useMemo(
    () => (grnDetail?.Lines || []).filter((l) => l.AcceptedQty > 0),
    [grnDetail],
  )

  const subtotal = useMemo(() => {
    if (mode === "grn") {
      return round2(
        acceptedGrnLines.reduce((sum, l) => {
          const entry = grnLinePrices[l.GoodsReceiptLineID] ?? {
            unitPrice: l.UnitPrice,
            discountPct: l.DiscountPct,
          }
          return sum + l.AcceptedQty * entry.unitPrice * (1 - entry.discountPct / 100)
        }, 0),
      )
    }
    return round2(
      directLines.reduce(
        (sum, l) =>
          sum + Math.max(0, l.qty) * Math.max(0, l.unitPrice) * (1 - Math.min(100, Math.max(0, l.discountPct)) / 100),
        0,
      ),
    )
  }, [mode, acceptedGrnLines, grnLinePrices, directLines])

  const grandTotal = useMemo(
    () => round2(subtotal + (Number(taxAmount) || 0) + (Number(otherCharges) || 0) - (Number(discountAmount) || 0)),
    [subtotal, taxAmount, otherCharges, discountAmount],
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (grandTotal <= 0) {
      showToast({
        variant: "error",
        title: "Invalid Total",
        message: "Total bill amount must be greater than zero.",
      })
      return
    }

    setSubmitting(true)
    try {
      if (mode === "grn") {
        if (selectedGrnId === "") {
          showToast({
            variant: "error",
            title: "GRN required",
            message: "Select an unbilled posted Goods Receipt.",
          })
          return
        }
        const created = await supplierPayablesService.createBillFromGrn({
          GoodsReceiptID: Number(selectedGrnId),
          SupplierInvoiceNo: supplierInvoiceNo.trim() || null,
          BillDate: billDate,
          DueDate: dueDate,
          TaxAmount: Number(taxAmount) || 0,
          OtherCharges: Number(otherCharges) || 0,
          DiscountAmount: Number(discountAmount) || 0,
          Notes: notes.trim() || null,
          LineOverrides: acceptedGrnLines.map((l) => {
            const entry = grnLinePrices[l.GoodsReceiptLineID] ?? {
              unitPrice: l.UnitPrice,
              discountPct: l.DiscountPct,
            }
            return {
              GoodsReceiptLineID: l.GoodsReceiptLineID,
              UnitPrice: entry.unitPrice,
              DiscountPct: entry.discountPct,
            }
          }),
        })
        showToast({
          variant: "success",
          title: "Supplier Bill Created",
          message: `${created.BillNo} created from ${created.GRNNumber}.`,
        })
        navigate(`/supplier-payables/bills/${created.ID}`)
      } else {
        if (supplierId === "") {
          showToast({
            variant: "error",
            title: "Supplier required",
            message: "Select a supplier for this bill.",
          })
          return
        }
        const cleanedLines = directLines.map((l) => ({
          Description: l.description.trim(),
          Qty: Math.floor(Number(l.qty) || 0),
          UnitPrice: Number(l.unitPrice) || 0,
          DiscountPct: Number(l.discountPct) || 0,
        }))
        if (cleanedLines.some((l) => !l.Description || l.Qty <= 0)) {
          showToast({
            variant: "error",
            title: "Incomplete line item",
            message: "Every line needs a description and a positive quantity.",
          })
          return
        }

        const created = await supplierPayablesService.createDirectBill({
          SupplierID: Number(supplierId),
          Category: category,
          SupplierInvoiceNo: supplierInvoiceNo.trim() || null,
          BillDate: billDate,
          DueDate: dueDate,
          TaxAmount: Number(taxAmount) || 0,
          OtherCharges: Number(otherCharges) || 0,
          DiscountAmount: Number(discountAmount) || 0,
          Notes: notes.trim() || null,
          Lines: cleanedLines,
        })
        showToast({
          variant: "success",
          title: "Direct Supplier Bill Created",
          message: `${created.BillNo} posted to accounts payable.`,
        })
        navigate(`/supplier-payables/bills/${created.ID}`)
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Failed to Create Bill",
        message: err instanceof Error ? err.message : "Could not create supplier bill",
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
            <p className="section-label">Accounts Payable</p>
            <h2>Create Supplier Bill</h2>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/bills")}
              disabled={submitting}
            >
              <ArrowLeft size={15} />
              <span>Back to Supplier Bills</span>
            </button>
          </div>
        </div>

        {initializing ? <LoadingState message="Loading unbilled GRNs and suppliers…" /> : null}

        <form className="login-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="login-form-full-span po-top-bar">
            <div className="po-category-group">
              <span className="po-category-label">Bill Source:</span>
              <div className="po-category-segment" role="radiogroup" aria-label="Bill Source Mode">
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "grn"}
                  className={`po-category-pill ${mode === "grn" ? "po-category-pill-active" : ""}`}
                  onClick={() => setMode("grn")}
                  disabled={submitting}
                >
                  <span>From Posted GRN ({unbilledGrns.length})</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={mode === "direct"}
                  className={`po-category-pill ${mode === "direct" ? "po-category-pill-active" : ""}`}
                  onClick={() => setMode("direct")}
                  disabled={submitting}
                >
                  <span>Direct Supplier Bill</span>
                </button>
              </div>
            </div>
          </div>

          {mode === "grn" ? (
            <label className="field-label login-form-full-span">
              Posted Goods Receipt (GRN) *
              <select
                className="text-input"
                value={selectedGrnId}
                onChange={(e) => setSelectedGrnId(e.target.value ? Number(e.target.value) : "")}
                disabled={submitting || initializing}
                required
              >
                <option value="">
                  {unbilledGrns.length === 0
                    ? "No unbilled posted GRNs available (switch to Direct Supplier Bill)"
                    : "Select an unbilled posted GRN"}
                </option>
                {unbilledGrns.map((g) => (
                  <option key={g.GoodsReceiptID} value={g.GoodsReceiptID}>
                    {g.GRNNumber} — {g.SupplierName} (PO #{g.POID} · {g.TotalAcceptedQty} accepted · Est.{" "}
                    {formatLKR(g.EstimatedAmount)})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label className="field-label">
                Supplier *
                <select
                  className="text-input"
                  value={supplierId}
                  onChange={(e) => handleDirectSupplierChange(e.target.value)}
                  disabled={submitting || initializing}
                  required
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.SupplierID} value={s.SupplierID}>
                      {s.SupplierCode} — {s.Name} (Net {s.CreditTermDays ?? 30}d)
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                Category *
                <select
                  className="text-input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupplierBillCategory)}
                  disabled={submitting}
                  required
                >
                  <option value="tyre">Tyres</option>
                  <option value="battery">Batteries</option>
                  <option value="general">General / Freight / Charges</option>
                </select>
              </label>
            </>
          )}

          <label className="field-label">
            Supplier Invoice No (Optional)
            <input
              type="text"
              className="text-input"
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              placeholder="e.g. IMP-INV-2026-4410"
              disabled={submitting}
            />
          </label>

          <label className="field-label">
            Bill Date *
            <input
              type="date"
              className="text-input"
              value={billDate}
              onChange={(e) => handleBillDateChange(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label className="field-label">
            Due Date *
            <input
              type="date"
              className="text-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          {mode === "grn" ? (
            <div className="table-scroll table-scroll-wide login-form-full-span">
              {loadingGrn ? <LoadingState message="Loading GRN lines…" /> : null}
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Item Description</th>
                    <th className="text-right">Accepted Qty</th>
                    <th className="text-right">Unit Price (LKR)</th>
                    <th className="text-right">Disc %</th>
                    <th className="text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {acceptedGrnLines.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="ar-aging-empty-cell">
                        {selectedGrnId === ""
                          ? "Select a posted GRN above to populate accepted lines."
                          : "No accepted units on this GRN."}
                      </td>
                    </tr>
                  ) : (
                    acceptedGrnLines.map((line) => {
                      const entry = grnLinePrices[line.GoodsReceiptLineID] ?? {
                        unitPrice: line.UnitPrice,
                        discountPct: line.DiscountPct,
                      }
                      const label = line.PoBatteriesID
                        ? `${line.BatteryBrand || "Battery"} ${line.BatteryModel || ""}`.trim()
                        : `${line.TyreBrand || "Tyre"} ${line.TyreSize || ""} ${line.TyrePattern ? `(${line.TyrePattern})` : ""}`.trim()
                      const lineTotal = round2(
                        line.AcceptedQty * entry.unitPrice * (1 - entry.discountPct / 100),
                      )
                      return (
                        <tr key={line.GoodsReceiptLineID}>
                          <td>
                            <strong>{label}</strong>
                            {line.DamagedQty > 0 ? (
                              <div className="ar-customer-meta">
                                {line.DamagedQty} damaged unit(s) excluded from payable
                              </div>
                            ) : null}
                          </td>
                          <td className="text-right customer-stmt-nowrap">{line.AcceptedQty}</td>
                          <td className="text-right">
                            <input
                              type="number"
                              className="text-input ap-amount-input"
                              min={0}
                              step="0.01"
                              value={entry.unitPrice}
                              onChange={(e) =>
                                setGrnLinePrices((prev) => ({
                                  ...prev,
                                  [line.GoodsReceiptLineID]: {
                                    ...entry,
                                    unitPrice: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              disabled={submitting}
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              className="text-input stock-ctrl-qty-input"
                              min={0}
                              max={100}
                              step="0.01"
                              value={entry.discountPct}
                              onChange={(e) =>
                                setGrnLinePrices((prev) => ({
                                  ...prev,
                                  [line.GoodsReceiptLineID]: {
                                    ...entry,
                                    discountPct: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              disabled={submitting}
                            />
                          </td>
                          <td className="text-right customer-stmt-nowrap">
                            <strong>{formatLKR(lineTotal)}</strong>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="table-scroll table-scroll-wide login-form-full-span">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>Description *</th>
                      <th className="text-right">Qty *</th>
                      <th className="text-right">Unit Price (LKR) *</th>
                      <th className="text-right">Disc %</th>
                      <th className="text-right">Line Total</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {directLines.map((line) => {
                      const lineTotal = round2(
                        Math.max(0, line.qty) *
                          Math.max(0, line.unitPrice) *
                          (1 - Math.min(100, Math.max(0, line.discountPct)) / 100),
                      )
                      return (
                        <tr key={line.rowId}>
                          <td>
                            <input
                              type="text"
                              className="text-input"
                              value={line.description}
                              onChange={(e) =>
                                setDirectLines((prev) =>
                                  prev.map((r) =>
                                    r.rowId === line.rowId
                                      ? { ...r, description: e.target.value }
                                      : r,
                                  ),
                                )
                              }
                              placeholder="e.g. Container clearing & port handling"
                              disabled={submitting}
                              required
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              className="text-input stock-ctrl-qty-input"
                              min={1}
                              value={line.qty}
                              onChange={(e) =>
                                setDirectLines((prev) =>
                                  prev.map((r) =>
                                    r.rowId === line.rowId
                                      ? { ...r, qty: Number(e.target.value) || 0 }
                                      : r,
                                  ),
                                )
                              }
                              disabled={submitting}
                              required
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              className="text-input ap-amount-input"
                              min={0}
                              step="0.01"
                              value={line.unitPrice}
                              onChange={(e) =>
                                setDirectLines((prev) =>
                                  prev.map((r) =>
                                    r.rowId === line.rowId
                                      ? { ...r, unitPrice: Number(e.target.value) || 0 }
                                      : r,
                                  ),
                                )
                              }
                              disabled={submitting}
                              required
                            />
                          </td>
                          <td className="text-right">
                            <input
                              type="number"
                              className="text-input stock-ctrl-qty-input"
                              min={0}
                              max={100}
                              step="0.01"
                              value={line.discountPct}
                              onChange={(e) =>
                                setDirectLines((prev) =>
                                  prev.map((r) =>
                                    r.rowId === line.rowId
                                      ? { ...r, discountPct: Number(e.target.value) || 0 }
                                      : r,
                                  ),
                                )
                              }
                              disabled={submitting}
                            />
                          </td>
                          <td className="text-right customer-stmt-nowrap">
                            <strong>{formatLKR(lineTotal)}</strong>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              className="secondary-action table-action"
                              onClick={() =>
                                setDirectLines((prev) =>
                                  prev.length <= 1 ? prev : prev.filter((r) => r.rowId !== line.rowId),
                                )
                              }
                              disabled={submitting || directLines.length <= 1}
                              aria-label="Remove line"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="header-actions login-form-full-span">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() =>
                    setDirectLines((prev) => [
                      ...prev,
                      {
                        rowId: Date.now() + Math.floor(Math.random() * 1000),
                        description: "",
                        qty: 1,
                        unitPrice: 0,
                        discountPct: 0,
                      },
                    ])
                  }
                  disabled={submitting}
                >
                  <Plus size={15} />
                  <span>Add Line Item</span>
                </button>
              </div>
            </>
          )}

          <label className="field-label">
            Tax / VAT (LKR)
            <input
              type="number"
              className="text-input"
              min={0}
              step="0.01"
              value={taxAmount}
              onChange={(e) => setTaxAmount(Number(e.target.value) || 0)}
              disabled={submitting}
            />
          </label>

          <label className="field-label">
            Other Charges / Freight (LKR)
            <input
              type="number"
              className="text-input"
              min={0}
              step="0.01"
              value={otherCharges}
              onChange={(e) => setOtherCharges(Number(e.target.value) || 0)}
              disabled={submitting}
            />
          </label>

          <label className="field-label">
            Additional Discount (LKR)
            <input
              type="number"
              className="text-input"
              min={0}
              step="0.01"
              value={discountAmount}
              onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
              disabled={submitting}
            />
          </label>

          <div className="ap-bill-total-box">
            <span className="metric-label">Total Payable Amount</span>
            <strong>{formatLKR(grandTotal)}</strong>
            <span className="ar-customer-meta">Subtotal: {formatLKR(subtotal)}</span>
          </div>

          <label className="field-label login-form-full-span">
            Notes
            <textarea
              className="text-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional billing remarks or payment instructions"
              disabled={submitting}
            />
          </label>

          <div className="header-actions login-form-full-span stock-ctrl-submit-row">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/bills")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={submitting}>
              {submitting ? "Saving..." : "Create Supplier Bill"}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
