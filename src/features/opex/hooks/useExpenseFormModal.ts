import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import type {
  CapexAssetStatus,
  CapexDepreciationMethod,
  ExpenseCategoryRecord,
  ExpensePaymentMethod,
  ExpenseRecord,
  ExpenseRecurrenceInterval,
  ExpenseType,
} from "../models/expense"
import { expenseClient } from "../services/expenseClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

type UseExpenseFormModalArgs = {
  isOpen: boolean
  editingEntry: ExpenseRecord | null
  defaultType: "ALL" | ExpenseType
  categories: ExpenseCategoryRecord[]
  canApprove: boolean
  onSaved: () => void
}

export function useExpenseFormModal({
  isOpen,
  editingEntry,
  defaultType,
  categories,
  canApprove,
  onSaved,
}: UseExpenseFormModalArgs) {
  const { showToast } = useToast()

  const [expenseType, setExpenseType] = useState<ExpenseType>("OPEX")
  const [categoryId, setCategoryId] = useState<string>("")
  const [branchId, setBranchId] = useState<string>("")
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [title, setTitle] = useState<string>("")
  const [vendorName, setVendorName] = useState<string>("")
  const [invoiceNo, setInvoiceNo] = useState<string>("")
  const [amount, setAmount] = useState<string>("")
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>("CASH")
  const [bankDetailId, setBankDetailId] = useState<string>("")
  const [paymentRef, setPaymentRef] = useState<string>("")
  const [notes, setNotes] = useState<string>("")
  const [initialStatus, setInitialStatus] = useState<"PENDING" | "APPROVED" | "PAID">("PENDING")

  // OPEX recurrence
  const [isRecurring, setIsRecurring] = useState<boolean>(false)
  const [recurrenceInterval, setRecurrenceInterval] = useState<ExpenseRecurrenceInterval>("MONTHLY")
  const [nextDueDate, setNextDueDate] = useState<string>("")

  // CAPEX asset & depreciation
  const [assetName, setAssetName] = useState<string>("")
  const [assetTag, setAssetTag] = useState<string>("")
  const [depreciationMethod, setDepreciationMethod] = useState<CapexDepreciationMethod>("STRAIGHT_LINE")
  const [usefulLifeMonths, setUsefulLifeMonths] = useState<string>("60")
  const [salvageValue, setSalvageValue] = useState<string>("0")
  const [assetStatus, setAssetStatus] = useState<CapexAssetStatus>("ACTIVE")

  const [submitting, setSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.ExpenseType === expenseType && c.IsActive === 1),
    [categories, expenseType],
  )

  useEffect(() => {
    if (!isOpen) return
    setError(null)
    if (editingEntry) {
      setExpenseType(editingEntry.ExpenseType)
      setCategoryId(String(editingEntry.CategoryId))
      setBranchId(editingEntry.BranchId ? String(editingEntry.BranchId) : "")
      setExpenseDate(editingEntry.ExpenseDate)
      setTitle(editingEntry.Title)
      setVendorName(editingEntry.VendorName || "")
      setInvoiceNo(editingEntry.InvoiceNo || "")
      setAmount(String(editingEntry.Amount))
      setPaymentMethod(editingEntry.PaymentMethod)
      setBankDetailId(editingEntry.BankDetailId ? String(editingEntry.BankDetailId) : "")
      setPaymentRef(editingEntry.PaymentRef || "")
      setNotes(editingEntry.Notes || "")
      setIsRecurring(Boolean(editingEntry.IsRecurring))
      setRecurrenceInterval(editingEntry.RecurrenceInterval || "MONTHLY")
      setNextDueDate(editingEntry.NextDueDate || "")
      setAssetName(editingEntry.AssetName || "")
      setAssetTag(editingEntry.AssetTag || "")
      setDepreciationMethod(editingEntry.DepreciationMethod || "STRAIGHT_LINE")
      setUsefulLifeMonths(editingEntry.UsefulLifeMonths ? String(editingEntry.UsefulLifeMonths) : "60")
      setSalvageValue(String(editingEntry.SalvageValue ?? 0))
      setAssetStatus(editingEntry.AssetStatus || "ACTIVE")
    } else {
      const nextType: ExpenseType = defaultType === "CAPEX" ? "CAPEX" : "OPEX"
      const firstCat = categories.find((c) => c.ExpenseType === nextType && c.IsActive === 1)
      setExpenseType(nextType)
      setCategoryId(firstCat ? String(firstCat.Id) : "")
      setBranchId("")
      setExpenseDate(new Date().toISOString().slice(0, 10))
      setTitle("")
      setVendorName("")
      setInvoiceNo("")
      setAmount("")
      setPaymentMethod("CASH")
      setBankDetailId("")
      setPaymentRef("")
      setNotes("")
      setInitialStatus(canApprove ? "APPROVED" : "PENDING")
      setIsRecurring(false)
      setRecurrenceInterval("MONTHLY")
      setNextDueDate("")
      setAssetName("")
      setAssetTag("")
      setDepreciationMethod("STRAIGHT_LINE")
      setUsefulLifeMonths("60")
      setSalvageValue("0")
      setAssetStatus("ACTIVE")
    }
  }, [isOpen, editingEntry, defaultType, categories, canApprove])

  const handleTypeChange = useCallback(
    (nextType: ExpenseType) => {
      setExpenseType(nextType)
      const firstCat = categories.find((c) => c.ExpenseType === nextType && c.IsActive === 1)
      setCategoryId(firstCat ? String(firstCat.Id) : "")
    },
    [categories],
  )

  const monthlyDepreciationPreview = useMemo(() => {
    if (expenseType !== "CAPEX" || depreciationMethod !== "STRAIGHT_LINE") return 0
    const amt = Number(amount || 0)
    const salv = Number(salvageValue || 0)
    const life = Number(usefulLifeMonths || 0)
    if (!Number.isFinite(amt) || amt <= 0 || life <= 0 || salv >= amt) return 0
    return Math.round(((amt - salv) / life) * 100) / 100
  }, [expenseType, depreciationMethod, amount, salvageValue, usefulLifeMonths])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)
      const parsedAmount = Number(amount)
      if (!title.trim()) {
        setError("Expense title is required")
        return
      }
      if (!categoryId) {
        setError("Please select a category")
        return
      }
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        setError("Amount must be greater than 0")
        return
      }

      setSubmitting(true)
      try {
        const payload = {
          expenseType,
          categoryId: Number(categoryId),
          branchId: branchId ? Number(branchId) : null,
          expenseDate,
          title: title.trim(),
          vendorName: vendorName.trim() || null,
          invoiceNo: invoiceNo.trim() || null,
          amount: parsedAmount,
          paymentMethod,
          bankDetailId: bankDetailId ? Number(bankDetailId) : null,
          paymentRef: paymentRef.trim() || null,
          notes: notes.trim() || null,
          isRecurring: expenseType === "OPEX" ? isRecurring : false,
          recurrenceInterval: expenseType === "OPEX" && isRecurring ? recurrenceInterval : null,
          nextDueDate: expenseType === "OPEX" && isRecurring && nextDueDate ? nextDueDate : null,
          assetName: expenseType === "CAPEX" ? (assetName.trim() || title.trim()) : null,
          assetTag: expenseType === "CAPEX" ? assetTag.trim() || null : null,
          depreciationMethod: expenseType === "CAPEX" ? depreciationMethod : "NONE",
          usefulLifeMonths:
            expenseType === "CAPEX" && depreciationMethod === "STRAIGHT_LINE" ? Number(usefulLifeMonths || 0) : null,
          salvageValue: expenseType === "CAPEX" ? Number(salvageValue || 0) : 0,
          assetStatus: expenseType === "CAPEX" ? assetStatus : null,
          initialStatus: editingEntry ? undefined : initialStatus,
        }

        if (editingEntry) {
          await expenseClient.update(editingEntry.Id, payload)
          showToast({ title: `${editingEntry.ExpenseNo} updated`, variant: "success" })
        } else {
          const created = await expenseClient.create(payload)
          showToast({ title: `${created.ExpenseNo} recorded`, variant: "success" })
        }
        onSaved()
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save expense")
      } finally {
        setSubmitting(false)
      }
    },
    [
      amount,
      title,
      categoryId,
      expenseType,
      branchId,
      expenseDate,
      vendorName,
      invoiceNo,
      paymentMethod,
      bankDetailId,
      paymentRef,
      notes,
      isRecurring,
      recurrenceInterval,
      nextDueDate,
      assetName,
      assetTag,
      depreciationMethod,
      usefulLifeMonths,
      salvageValue,
      assetStatus,
      editingEntry,
      initialStatus,
      showToast,
      onSaved,
    ],
  )

  return {
    expenseType,
    handleTypeChange,
    categoryId,
    setCategoryId,
    branchId,
    setBranchId,
    expenseDate,
    setExpenseDate,
    title,
    setTitle,
    vendorName,
    setVendorName,
    invoiceNo,
    setInvoiceNo,
    amount,
    setAmount,
    paymentMethod,
    setPaymentMethod,
    bankDetailId,
    setBankDetailId,
    paymentRef,
    setPaymentRef,
    notes,
    setNotes,
    initialStatus,
    setInitialStatus,
    isRecurring,
    setIsRecurring,
    recurrenceInterval,
    setRecurrenceInterval,
    nextDueDate,
    setNextDueDate,
    assetName,
    setAssetName,
    assetTag,
    setAssetTag,
    depreciationMethod,
    setDepreciationMethod,
    usefulLifeMonths,
    setUsefulLifeMonths,
    salvageValue,
    setSalvageValue,
    assetStatus,
    setAssetStatus,
    filteredCategories,
    monthlyDepreciationPreview,
    submitting,
    error,
    handleSubmit,
  }
}
