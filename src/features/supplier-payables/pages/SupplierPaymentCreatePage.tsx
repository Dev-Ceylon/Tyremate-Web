import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, Wand2 } from "lucide-react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import type { SupplierRecord } from "../../master-data/suppliers/models/supplier"
import type { BankDetailRecord } from "../../master-data/bank-details/models/bankDetail"
import { supplierPayablesService } from "../services/supplierPayablesService"
import type {
  SupplierBillRecord,
  SupplierPaymentMethod,
} from "../models/supplierPayables"

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

function round2(v: number): number {
  return Math.round((Number(v) || 0) * 100) / 100
}

export default function SupplierPaymentCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { showToast } = useToast()

  const initialSupplierId = searchParams.get("supplierId")
    ? Number(searchParams.get("supplierId"))
    : ""
  const initialBillId = searchParams.get("billId") ? Number(searchParams.get("billId")) : null

  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([])
  const [bankDetails, setBankDetails] = useState<BankDetailRecord[]>([])
  const [openBills, setOpenBills] = useState<SupplierBillRecord[]>([])

  const [supplierId, setSupplierId] = useState<number | "">(initialSupplierId)
  const [paymentDate, setPaymentDate] = useState<string>(getLocalToday)
  const [paymentMethod, setPaymentMethod] = useState<SupplierPaymentMethod>("BANK_TRANSFER")
  const [amount, setAmount] = useState<string>("")
  const [bankDetailsId, setBankDetailsId] = useState<string>("")
  const [referenceNo, setReferenceNo] = useState<string>("")
  const [chequeNumber, setChequeNumber] = useState<string>("")
  const [chequeDate, setChequeDate] = useState<string>(getLocalToday)
  const [bankName, setBankName] = useState<string>("")
  const [notes, setNotes] = useState<string>("")

  // Per-bill allocation amounts keyed by BillID
  const [allocMap, setAllocMap] = useState<Record<number, string>>({})

  const [initializing, setInitializing] = useState(true)
  const [loadingBills, setLoadingBills] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    setInitializing(true)
    Promise.all([
      window.api.suppliers.getSuppliers(),
      window.api.bankDetails.getBankDetails(),
    ])
      .then(([supRows, bankRows]) => {
        if (!active) return
        setSuppliers(supRows)
        setBankDetails(bankRows)
      })
      .catch((err) => {
        if (!active) return
        showToast({
          variant: "error",
          title: "Failed to load master data",
          message: err instanceof Error ? err.message : "Could not load suppliers or banks",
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
    if (supplierId === "") {
      setOpenBills([])
      setAllocMap({})
      return
    }
    let active = true
    setLoadingBills(true)
    supplierPayablesService
      .getBills({ supplierId: Number(supplierId), status: "OPEN" })
      .then((rows) => {
        if (!active) return
        // Sort oldest DueDate first for clear FIFO ordering
        const sorted = [...rows]
          .filter((b) => b.UnallocatedBalance > 0.005)
          .sort((a, b) => a.DueDate.localeCompare(b.DueDate) || a.ID - b.ID)
        setOpenBills(sorted)

        const initialMap: Record<number, string> = {}
        if (initialBillId) {
          const match = sorted.find((b) => b.ID === initialBillId)
          if (match) {
            initialMap[match.ID] = String(match.UnallocatedBalance)
            setAmount((prev) => (prev ? prev : String(match.UnallocatedBalance)))
          }
        }
        setAllocMap(initialMap)
      })
      .catch((err) => {
        if (!active) return
        setOpenBills([])
        showToast({
          variant: "error",
          title: "Failed to load open bills",
          message: err instanceof Error ? err.message : "Could not load supplier open bills",
        })
      })
      .finally(() => {
        if (active) setLoadingBills(false)
      })
    return () => {
      active = false
    }
  }, [supplierId, initialBillId, showToast])

  const paymentAmountNum = round2(Number(amount) || 0)

  const totalAllocated = useMemo(() => {
    let sum = 0
    for (const bill of openBills) {
      const val = Number(allocMap[bill.ID] || 0)
      if (Number.isFinite(val) && val > 0) {
        sum += val
      }
    }
    return round2(sum)
  }, [openBills, allocMap])

  const unallocatedRemainder = round2(paymentAmountNum - totalAllocated)

  const handleFifoAutoAllocate = () => {
    if (paymentAmountNum <= 0) {
      showToast({
        variant: "error",
        title: "Enter payment amount first",
        message: "Type the payment amount before running FIFO auto-allocation.",
      })
      return
    }
    let remaining = paymentAmountNum
    const next: Record<number, string> = {}
    for (const bill of openBills) {
      if (remaining <= 0.005) break
      const alloc = round2(Math.min(remaining, bill.UnallocatedBalance))
      if (alloc > 0) {
        next[bill.ID] = String(alloc)
        remaining = round2(remaining - alloc)
      }
    }
    setAllocMap(next)
  }

  const handleSetExactFromAllocations = () => {
    if (totalAllocated > 0) {
      setAmount(String(totalAllocated))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (supplierId === "") {
      showToast({
        variant: "error",
        title: "Supplier required",
        message: "Select the supplier being paid.",
      })
      return
    }
    if (paymentAmountNum <= 0) {
      showToast({
        variant: "error",
        title: "Invalid amount",
        message: "Payment amount must be greater than zero.",
      })
      return
    }
    if (totalAllocated > paymentAmountNum + 0.005) {
      showToast({
        variant: "error",
        title: "Over-allocated payment",
        message: `Total allocated (${formatLKR(totalAllocated)}) exceeds payment amount (${formatLKR(paymentAmountNum)}).`,
      })
      return
    }

    const allocations = openBills
      .map((b) => ({
        BillID: b.ID,
        AllocatedAmount: round2(Number(allocMap[b.ID] || 0)),
      }))
      .filter((a) => a.AllocatedAmount > 0.005)

    setSubmitting(true)
    try {
      const created = await supplierPayablesService.recordPayment({
        SupplierID: Number(supplierId),
        PaymentDate: paymentDate,
        PaymentMethod: paymentMethod,
        Amount: paymentAmountNum,
        BankDetailsID: bankDetailsId ? Number(bankDetailsId) : null,
        ReferenceNo: referenceNo.trim() || null,
        ChequeNumber: paymentMethod === "CHEQUE" ? chequeNumber.trim() : null,
        ChequeDate: paymentMethod === "CHEQUE" ? chequeDate : null,
        BankName: paymentMethod === "CHEQUE" ? bankName.trim() || null : null,
        Notes: notes.trim() || null,
        Allocations: allocations,
      })

      showToast({
        variant: "success",
        title:
          created.Status === "PENDING"
            ? "Supplier PDC Recorded"
            : "Supplier Payment Posted",
        message: `${created.PaymentNo} (${formatLKR(created.Amount)}) saved across ${created.AllocationCount} bill(s).`,
      })
      navigate("/supplier-payables/payments")
    } catch (err) {
      showToast({
        variant: "error",
        title: "Payment Failed",
        message: err instanceof Error ? err.message : "Could not record supplier payment",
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
            <h2>Record Supplier Payment</h2>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/payments")}
              disabled={submitting}
            >
              <ArrowLeft size={15} />
              <span>Back to Payments</span>
            </button>
          </div>
        </div>

        {initializing ? <LoadingState message="Loading suppliers and bank accounts…" /> : null}

        <form className="login-form" onSubmit={(e) => void handleSubmit(e)}>
          <label className="field-label">
            Supplier *
            <select
              className="text-input"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : "")}
              disabled={submitting || initializing}
              required
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.SupplierID} value={s.SupplierID}>
                  {s.SupplierCode} — {s.Name}
                  {Number(s.OutstandingPayable || 0) > 0
                    ? ` (Owed: ${formatLKR(Number(s.OutstandingPayable))})`
                    : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            Payment Date *
            <input
              type="date"
              className="text-input"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              disabled={submitting}
              required
            />
          </label>

          <label className="field-label">
            Payment Method *
            <select
              className="text-input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as SupplierPaymentMethod)}
              disabled={submitting}
              required
            >
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
              <option value="CHEQUE">Cheque / Post-Dated Cheque (PDC)</option>
            </select>
          </label>

          <label className="field-label">
            Payment Amount (LKR) *
            <input
              type="number"
              className="text-input"
              min={0.01}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              disabled={submitting}
              required
            />
          </label>

          {paymentMethod !== "CASH" ? (
            <label className="field-label">
              Company Bank Account (Optional)
              <select
                className="text-input"
                value={bankDetailsId}
                onChange={(e) => setBankDetailsId(e.target.value)}
                disabled={submitting}
              >
                <option value="">Select bank account</option>
                {bankDetails.map((b) => (
                  <option key={String(b.ID)} value={String(b.ID)}>
                    {b.BankName} — {b.AccountNumber}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {paymentMethod === "CHEQUE" ? (
            <>
              <label className="field-label">
                Cheque Number *
                <input
                  type="text"
                  className="text-input"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  placeholder="e.g. CHQ-882011"
                  disabled={submitting}
                  required
                />
              </label>
              <label className="field-label">
                Cheque Maturity Date *
                <input
                  type="date"
                  className="text-input"
                  value={chequeDate}
                  onChange={(e) => setChequeDate(e.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
              <label className="field-label">
                Bank Name (Optional)
                <input
                  type="text"
                  className="text-input"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Commercial Bank"
                  disabled={submitting}
                />
              </label>
            </>
          ) : (
            <label className="field-label">
              Transfer Reference / Slip No (Optional)
              <input
                type="text"
                className="text-input"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="e.g. HNB-TXN-2026-109"
                disabled={submitting}
              />
            </label>
          )}

          <div className="login-form-full-span ap-alloc-header">
            <div>
              <p className="section-label">Bill Allocation (Oldest Due First)</p>
              <h3>Allocate Payment Across Open Supplier Bills</h3>
            </div>
            <div className="header-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={handleFifoAutoAllocate}
                disabled={submitting || openBills.length === 0 || paymentAmountNum <= 0}
              >
                <Wand2 size={14} />
                <span>Auto-Allocate (FIFO)</span>
              </button>
              {totalAllocated > 0 && Math.abs(totalAllocated - paymentAmountNum) > 0.005 ? (
                <button
                  type="button"
                  className="secondary-action"
                  onClick={handleSetExactFromAllocations}
                  disabled={submitting}
                >
                  Match Amount ({formatLKR(totalAllocated)})
                </button>
              ) : null}
            </div>
          </div>

          <div className="table-scroll table-scroll-wide login-form-full-span">
            {loadingBills ? <LoadingState message="Loading open bills…" /> : null}
            <table className="product-table">
              <thead>
                <tr>
                  <th>Bill #</th>
                  <th>Inv / GRN</th>
                  <th>Bill Date</th>
                  <th>Due Date</th>
                  <th className="text-right">Bill Total</th>
                  <th className="text-right">Available to Allocate</th>
                  <th className="text-right">Allocate (LKR)</th>
                </tr>
              </thead>
              <tbody>
                {openBills.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="ar-aging-empty-cell">
                      {supplierId === ""
                        ? "Select a supplier to load their open bills."
                        : "No open bills with unallocated balances — payment will post on-account."}
                    </td>
                  </tr>
                ) : (
                  openBills.map((bill) => (
                    <tr key={bill.ID}>
                      <td className="customer-stmt-nowrap"><strong>{bill.BillNo}</strong></td>
                      <td>
                        {bill.SupplierInvoiceNo || "—"}
                        {bill.GRNNumber ? ` · ${bill.GRNNumber}` : ""}
                      </td>
                      <td className="customer-stmt-nowrap">{bill.BillDate}</td>
                      <td className="customer-stmt-nowrap">{bill.DueDate}</td>
                      <td className="text-right customer-stmt-nowrap">{formatLKR(bill.TotalAmount)}</td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong>{formatLKR(bill.UnallocatedBalance)}</strong>
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          className="text-input ap-amount-input"
                          min={0}
                          max={bill.UnallocatedBalance}
                          step="0.01"
                          value={allocMap[bill.ID] ?? ""}
                          onChange={(e) =>
                            setAllocMap((prev) => ({
                              ...prev,
                              [bill.ID]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          disabled={submitting}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="ar-aging-totals-row">
                  <th colSpan={5}>Allocation Summary</th>
                  <th className="text-right">
                    {unallocatedRemainder < -0.005 ? (
                      <span className="text-danger">
                        Over by {formatLKR(Math.abs(unallocatedRemainder))}
                      </span>
                    ) : (
                      <span>On-Account: {formatLKR(Math.max(0, unallocatedRemainder))}</span>
                    )}
                  </th>
                  <th className="text-right">
                    Allocated: {formatLKR(totalAllocated)}
                  </th>
                </tr>
              </tfoot>
            </table>
          </div>

          <label className="field-label login-form-full-span">
            Notes
            <textarea
              className="text-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional remittance notes"
              disabled={submitting}
            />
          </label>

          <div className="header-actions login-form-full-span stock-ctrl-submit-row">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/payments")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="primary-action" disabled={submitting}>
              {submitting ? "Posting..." : "Record Supplier Payment"}
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}
