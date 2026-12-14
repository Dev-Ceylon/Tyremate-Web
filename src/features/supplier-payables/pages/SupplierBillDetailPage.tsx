import { useState } from "react"
import { ArrowLeft, CheckCircle2, CreditCard, FileMinus2, XCircle } from "lucide-react"
import { useNavigate, useParams } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { LoadingState } from "../../../shared/ui/progress"
import { formatLKR } from "../../../shared/utils/formatters"
import { useSupplierBillDetail } from "../hooks/useSupplierBillDetail"
import {
  SUPPLIER_PAYMENT_METHOD_LABELS,
  type SupplierPaymentMethod,
} from "../models/supplierPayables"

function getLocalToday(): string {
  const now = new Date()
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-")
}

export default function SupplierBillDetailPage() {
  const navigate = useNavigate()
  const { billId: rawId } = useParams()
  const billId = rawId ? Number(rawId) : null
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("suppliers.manage")
  const canApprove = hasPermission("violations.approve")

  const {
    bill,
    bankDetails,
    loading,
    submitting,
    error,
    handleRecordPayment,
    handleCreateDebitNote,
    handleCancelBill,
    handleClearCheque,
  } = useSupplierBillDetail(billId)

  const [activePanel, setActivePanel] = useState<"none" | "pay" | "debit" | "cancel">("none")

  // Quick payment form state
  const [payDate, setPayDate] = useState<string>(getLocalToday)
  const [payMethod, setPayMethod] = useState<SupplierPaymentMethod>("BANK_TRANSFER")
  const [payAmount, setPayAmount] = useState<string>("")
  const [payBankId, setPayBankId] = useState<string>("")
  const [payRef, setPayRef] = useState<string>("")
  const [chequeNo, setChequeNo] = useState<string>("")
  const [chequeDate, setChequeDate] = useState<string>(getLocalToday)
  const [chequeBank, setChequeBank] = useState<string>("")
  const [payNotes, setPayNotes] = useState<string>("")

  // Debit note form state
  const [dnDate, setDnDate] = useState<string>(getLocalToday)
  const [dnAmount, setDnAmount] = useState<string>("")
  const [dnReason, setDnReason] = useState<string>("")

  // Cancel reason state
  const [cancelReason, setCancelReason] = useState<string>("")

  const openPayPanel = () => {
    if (!bill) return
    setPayAmount(String(bill.UnallocatedBalance))
    setPayRef("")
    setChequeNo("")
    setPayNotes("")
    setActivePanel((prev) => (prev === "pay" ? "none" : "pay"))
  }

  const submitQuickPay = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bill) return
    const amt = Number(payAmount)
    const ok = await handleRecordPayment({
      SupplierID: bill.SupplierID,
      PaymentDate: payDate,
      PaymentMethod: payMethod,
      Amount: amt,
      BankDetailsID: payBankId ? Number(payBankId) : null,
      ReferenceNo: payRef.trim() || null,
      ChequeNumber: payMethod === "CHEQUE" ? chequeNo.trim() : null,
      ChequeDate: payMethod === "CHEQUE" ? chequeDate : null,
      BankName: payMethod === "CHEQUE" ? chequeBank.trim() || null : null,
      Notes: payNotes.trim() || null,
      Allocations: [{ BillID: bill.ID, AllocatedAmount: amt }],
    })
    if (ok) setActivePanel("none")
  }

  const submitDebitNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bill) return
    const ok = await handleCreateDebitNote({
      SupplierID: bill.SupplierID,
      BillID: bill.ID,
      DebitNoteDate: dnDate,
      Amount: Number(dnAmount),
      Reason: dnReason.trim(),
    })
    if (ok) {
      setActivePanel("none")
      setDnAmount("")
      setDnReason("")
    }
  }

  const submitCancel = async () => {
    const ok = await handleCancelBill(cancelReason.trim())
    if (ok) {
      setActivePanel("none")
      setCancelReason("")
    }
  }

  const today = getLocalToday()
  const isOverdue = Boolean(
    bill &&
      (bill.Status === "UNPAID" || bill.Status === "PARTIALLY_PAID") &&
      bill.DueDate < today &&
      bill.BalanceDue > 0,
  )

  return (
    <main className="app-shell report-page-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Supplier Bill (Accounts Payable)</p>
            <h1>{bill ? bill.BillNo : "Supplier Bill Details"}</h1>
            {bill ? (
              <p className="hero-text">
                {bill.SupplierName} ({bill.SupplierCode})
                {bill.SupplierInvoiceNo ? ` · Inv ${bill.SupplierInvoiceNo}` : ""}
                {bill.GRNNumber ? ` · ${bill.GRNNumber}` : ""}
                {bill.POID ? ` · PO #${bill.POID}` : ""}
              </p>
            ) : null}
          </div>

          <div className="header-actions customer-stmt-actions">
            <button
              type="button"
              className="secondary-action"
              onClick={() => navigate("/supplier-payables/bills")}
            >
              <ArrowLeft size={15} />
              <span>All Bills</span>
            </button>

            {bill && (bill.Status === "UNPAID" || bill.Status === "PARTIALLY_PAID") && bill.UnallocatedBalance > 0.005 ? (
              <PermissionGate permission="suppliers.manage">
                <button
                  type="button"
                  className="primary-action"
                  onClick={openPayPanel}
                  disabled={submitting}
                >
                  <CreditCard size={15} />
                  <span>Record Payment</span>
                </button>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => {
                    setDnAmount("")
                    setDnReason("")
                    setActivePanel((prev) => (prev === "debit" ? "none" : "debit"))
                  }}
                  disabled={submitting}
                >
                  <FileMinus2 size={15} />
                  <span>Debit Note</span>
                </button>
              </PermissionGate>
            ) : null}

            {bill && bill.Status !== "CANCELLED" && canApprove ? (
              <button
                type="button"
                className="secondary-action"
                onClick={() => setActivePanel((prev) => (prev === "cancel" ? "none" : "cancel"))}
                disabled={submitting}
              >
                <XCircle size={15} />
                <span>Cancel Bill</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !bill ? <LoadingState message="Loading supplier bill…" /> : null}

      {bill ? (
        <>
          <section className="metrics-grid stock-ctrl-kpi-grid">
            <article className="metric-card panel panel-strong">
              <div className="report-card-top">
                <span className="metric-label">Status</span>
                <span
                  className={
                    bill.Status === "PAID"
                      ? "status-badge status-completed"
                      : bill.Status === "CANCELLED" || isOverdue
                        ? "status-badge status-cancelled"
                        : bill.Status === "PARTIALLY_PAID"
                          ? "status-badge status-pending"
                          : "status-badge"
                  }
                >
                  {isOverdue ? "OVERDUE" : bill.Status.replace("_", " ")}
                </span>
              </div>
              <strong>Due {bill.DueDate}</strong>
              <p>Bill Date: {bill.BillDate}</p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Total Bill Amount</span>
              </div>
              <strong>{formatLKR(bill.TotalAmount)}</strong>
              <p>
                Sub {formatLKR(bill.Subtotal)}
                {bill.TaxAmount > 0 ? ` · Tax ${formatLKR(bill.TaxAmount)}` : ""}
                {bill.OtherCharges > 0 ? ` · Charges ${formatLKR(bill.OtherCharges)}` : ""}
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Settled &amp; Pending PDC</span>
              </div>
              <strong className="text-success">
                {formatLKR(bill.ClearedPaidAmount + bill.DebitNoteAmount)}
              </strong>
              <p>
                {bill.PendingChequeAmount > 0
                  ? `Pending PDC: ${formatLKR(bill.PendingChequeAmount)}`
                  : "No pending post-dated cheques."}
              </p>
            </article>

            <article className="metric-card panel">
              <div className="report-card-top">
                <span className="metric-label">Balance Due</span>
              </div>
              <strong className={isOverdue ? "text-danger" : ""}>
                {formatLKR(bill.BalanceDue)}
              </strong>
              <p>Available to allocate: {formatLKR(bill.UnallocatedBalance)}</p>
            </article>
          </section>

          {activePanel === "pay" && canManage ? (
            <section className="panel stock-ctrl-action-panel stock-ctrl-action-panel-approve">
              <h3>Record Payment Against {bill.BillNo}</h3>
              <form className="login-form" onSubmit={(e) => void submitQuickPay(e)}>
                <label className="field-label">
                  Payment Date *
                  <input
                    type="date"
                    className="text-input"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>

                <label className="field-label">
                  Payment Method *
                  <select
                    className="text-input"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as SupplierPaymentMethod)}
                    disabled={submitting}
                    required
                  >
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque / Post-Dated Cheque (PDC)</option>
                  </select>
                </label>

                <label className="field-label">
                  Amount (LKR) * (Max {formatLKR(bill.UnallocatedBalance)})
                  <input
                    type="number"
                    className="text-input"
                    min={0.01}
                    max={bill.UnallocatedBalance}
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>

                {payMethod !== "CASH" ? (
                  <label className="field-label">
                    Company Bank Account (Optional)
                    <select
                      className="text-input"
                      value={payBankId}
                      onChange={(e) => setPayBankId(e.target.value)}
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

                {payMethod === "CHEQUE" ? (
                  <>
                    <label className="field-label">
                      Cheque Number *
                      <input
                        type="text"
                        className="text-input"
                        value={chequeNo}
                        onChange={(e) => setChequeNo(e.target.value)}
                        placeholder="e.g. CHQ-441022"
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
                        value={chequeBank}
                        onChange={(e) => setChequeBank(e.target.value)}
                        placeholder="e.g. Commercial Bank"
                        disabled={submitting}
                      />
                    </label>
                  </>
                ) : (
                  <label className="field-label">
                    Reference / Slip No (Optional)
                    <input
                      type="text"
                      className="text-input"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="e.g. TXN-99812"
                      disabled={submitting}
                    />
                  </label>
                )}

                <label className="field-label login-form-full-span">
                  Notes
                  <input
                    type="text"
                    className="text-input"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                    placeholder="Optional remittance note"
                    disabled={submitting}
                  />
                </label>

                <div className="header-actions login-form-full-span stock-ctrl-submit-row">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => setActivePanel("none")}
                    disabled={submitting}
                  >
                    Close
                  </button>
                  <button type="submit" className="primary-action" disabled={submitting}>
                    {submitting ? "Saving..." : "Post Payment"}
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {activePanel === "debit" && canManage ? (
            <section className="panel stock-ctrl-action-panel stock-ctrl-action-panel-approve">
              <h3>Apply Supplier Debit Note / Claim to {bill.BillNo}</h3>
              <form className="login-form" onSubmit={(e) => void submitDebitNote(e)}>
                <label className="field-label">
                  Debit Note Date *
                  <input
                    type="date"
                    className="text-input"
                    value={dnDate}
                    onChange={(e) => setDnDate(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>
                <label className="field-label">
                  Amount (LKR) * (Max {formatLKR(bill.UnallocatedBalance)})
                  <input
                    type="number"
                    className="text-input"
                    min={0.01}
                    max={bill.UnallocatedBalance}
                    step="0.01"
                    value={dnAmount}
                    onChange={(e) => setDnAmount(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>
                <label className="field-label login-form-full-span">
                  Reason *
                  <input
                    type="text"
                    className="text-input"
                    value={dnReason}
                    onChange={(e) => setDnReason(e.target.value)}
                    placeholder="e.g. Warranty rejection credit or price rebate"
                    disabled={submitting}
                    required
                  />
                </label>
                <div className="header-actions login-form-full-span stock-ctrl-submit-row">
                  <button
                    type="button"
                    className="secondary-action"
                    onClick={() => setActivePanel("none")}
                    disabled={submitting}
                  >
                    Close
                  </button>
                  <button type="submit" className="primary-action" disabled={submitting}>
                    {submitting ? "Applying..." : "Apply Debit Note"}
                  </button>
                </div>
              </form>
            </section>
          ) : null}

          {activePanel === "cancel" && canApprove ? (
            <section className="panel stock-ctrl-action-panel">
              <h3>Cancel Supplier Bill {bill.BillNo}</h3>
              <p className="secondary-text">
                Cancelling removes this bill from open payables. If linked to a GRN, the GRN will become available for re-billing.
              </p>
              <label className="field-label">
                Cancellation Reason *
                <input
                  type="text"
                  className="text-input"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Required (min 3 characters)"
                  disabled={submitting}
                />
              </label>
              <div className="header-actions">
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => setActivePanel("none")}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="danger-action"
                  onClick={() => void submitCancel()}
                  disabled={submitting || cancelReason.trim().length < 3}
                >
                  {submitting ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </section>
          ) : null}

          {bill.Status === "CANCELLED" ? (
            <section className="panel customer-stmt-pending-banner">
              <strong>
                Cancelled by {bill.CancelledBy || "System"}
                {bill.CancelledAt ? ` (${bill.CancelledAt})` : ""}
              </strong>
              <p className="credit-health-note">Reason: {bill.CancelReason || "—"}</p>
            </section>
          ) : null}

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Line Items</p>
                <h2>Billed Items ({bill.Lines?.length || 0})</h2>
              </div>
            </div>
            <div className="table-scroll table-scroll-wide">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Disc %</th>
                    <th className="text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(bill.Lines || []).map((line) => (
                    <tr key={line.ID}>
                      <td><strong>{line.Description}</strong></td>
                      <td className="text-right">{line.Qty}</td>
                      <td className="text-right customer-stmt-nowrap">{formatLKR(line.UnitPrice)}</td>
                      <td className="text-right">{line.DiscountPct}%</td>
                      <td className="text-right customer-stmt-nowrap">
                        <strong>{formatLKR(line.LineTotal)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {bill.Notes ? (
              <p className="secondary-text stock-ctrl-detail-notes">
                <strong>Notes:</strong> {bill.Notes}
              </p>
            ) : null}
          </section>

          <section className="table-panel panel panel-strong">
            <div className="table-panel-header">
              <div>
                <p className="section-label">Settlements</p>
                <h2>Payment Allocations ({bill.Allocations?.length || 0})</h2>
              </div>
            </div>
            <div className="table-scroll table-scroll-wide">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Payment #</th>
                    <th>Date</th>
                    <th>Method / Instrument</th>
                    <th>Status</th>
                    <th className="text-right">Allocated</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {!bill.Allocations || bill.Allocations.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="ar-aging-empty-cell">
                        No payments have been allocated to this bill yet.
                      </td>
                    </tr>
                  ) : (
                    bill.Allocations.map((alloc) => (
                      <tr key={alloc.ID}>
                        <td className="customer-stmt-nowrap"><strong>{alloc.PaymentNo}</strong></td>
                        <td className="customer-stmt-nowrap">{alloc.PaymentDate}</td>
                        <td>
                          {SUPPLIER_PAYMENT_METHOD_LABELS[alloc.PaymentMethod] || alloc.PaymentMethod}
                          {alloc.ChequeNumber ? ` · #${alloc.ChequeNumber} (${alloc.ChequeDate || ""})` : ""}
                          {alloc.ReferenceNo ? ` · Ref ${alloc.ReferenceNo}` : ""}
                        </td>
                        <td>
                          <span
                            className={
                              alloc.PaymentStatus === "CLEARED"
                                ? "status-badge status-completed"
                                : alloc.PaymentStatus === "PENDING"
                                  ? "status-badge status-pending"
                                  : "status-badge status-cancelled"
                            }
                          >
                            {alloc.PaymentStatus}
                          </span>
                        </td>
                        <td className="text-right customer-stmt-nowrap">
                          <strong>{formatLKR(alloc.AllocatedAmount)}</strong>
                        </td>
                        <td className="text-right">
                          {alloc.PaymentStatus === "PENDING" && canManage ? (
                            <button
                              type="button"
                              className="secondary-action table-action"
                              onClick={() => void handleClearCheque(alloc.PaymentID)}
                              disabled={submitting}
                            >
                              <CheckCircle2 size={14} />
                              <span>Mark Cleared</span>
                            </button>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {bill.DebitNotes && bill.DebitNotes.length > 0 ? (
            <section className="table-panel panel panel-strong">
              <div className="table-panel-header">
                <div>
                  <p className="section-label">Credits &amp; Rebates</p>
                  <h2>Applied Debit Notes ({bill.DebitNotes.length})</h2>
                </div>
              </div>
              <div className="table-scroll table-scroll-wide">
                <table className="product-table">
                  <thead>
                    <tr>
                      <th>Debit Note #</th>
                      <th>Date</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bill.DebitNotes.map((dn) => (
                      <tr key={dn.ID}>
                        <td className="customer-stmt-nowrap"><strong>{dn.DebitNoteNo}</strong></td>
                        <td className="customer-stmt-nowrap">{dn.DebitNoteDate}</td>
                        <td>{dn.Reason}</td>
                        <td>
                          <span className={dn.Status === "APPLIED" ? "status-badge status-completed" : "status-badge status-cancelled"}>
                            {dn.Status}
                          </span>
                        </td>
                        <td className="text-right customer-stmt-nowrap text-success">
                          <strong>-{formatLKR(dn.Amount)}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  )
}
