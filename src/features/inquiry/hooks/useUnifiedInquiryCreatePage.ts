"use client"
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useNavigate } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import { useCustomerCreditEvaluation } from "../../master-data/customers/hooks/useCustomerCreditEvaluation"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import {
  createEmptyWalkinCustomer,
  sanitizeWalkinCustomerValue,
  validateWalkinCustomer,
  type WalkinCustomerFieldErrors,
  type WalkinCustomerFieldKey,
  type WalkinCustomerForm,
} from "../../../shared/walkinCustomer/models/walkinCustomer"

export interface UnifiedInquiryDraftLine {
  id: string
  product: ProductRecord | null
  productTypeFilterId: number | null
  quantity: number
  unitPrice: number
  discountPercent: number
  notes: string
}

export interface UnifiedInquiryDiscountViolationPreview {
  lineId: string
  rowIndex: number
  itemLabel: string
  appliedDiscount: number
  maxDiscount: number
  discountExcess: number
}

const getTodayIsoDate = () => new Date().toISOString().slice(0, 10)

const createEmptyLine = (): UnifiedInquiryDraftLine => ({
  id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  product: null,
  productTypeFilterId: null,
  quantity: 1,
  unitPrice: 0,
  discountPercent: 0,
  notes: "",
})

export function useUnifiedInquiryCreatePage() {
  const navigate = useNavigate()
  const { hasPermission } = useAuthorization()
  const { showToast } = useToast()
  const canCreate = hasPermission("inquiry.create")
  const canManageProducts = hasPermission("products.manage")

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [customers, setCustomers] = useState<CustomerRecord[]>([])
  const [customerTotalCount, setCustomerTotalCount] = useState(0)
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [customerMode, setCustomerMode] = useState<"registered" | "walkin">("registered")
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | "">("")
  const [walkinCustomer, setWalkinCustomer] = useState<WalkinCustomerForm>(createEmptyWalkinCustomer)
  const [walkinCustomerErrors, setWalkinCustomerErrors] = useState<WalkinCustomerFieldErrors>({})

  const [reminderDate, setReminderDate] = useState(getTodayIsoDate)
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<UnifiedInquiryDraftLine[]>([createEmptyLine()])
  const [stockByProductId, setStockByProductId] = useState<Record<number, number>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)
  const [isCreateProductOpen, setIsCreateProductOpen] = useState(false)
  const [createProductTargetLineId, setCreateProductTargetLineId] = useState<string | null>(null)

  const customerSearchSeqRef = useRef(0)
  const selectedCustomerCacheRef = useRef<CustomerRecord | null>(null)

  useEffect(() => {
    if (selectedCustomerId === "") {
      selectedCustomerCacheRef.current = null
      return
    }
    const found = customers.find((c) => c.CustomerID === selectedCustomerId)
    if (found) {
      selectedCustomerCacheRef.current = found
    }
  }, [customers, selectedCustomerId])

  useEffect(() => {
    if (!canCreate) return
    let cancelled = false
    setLoadingCustomers(true)
    Promise.all([
      window.api.productTypes.list({ activeOnly: true, page: 1, limit: 100 }).catch(() => ({ items: [] })),
      window.api.customers.searchCustomers({ searchTerm: "", limit: 30, offset: 0 }).catch(() => ({ items: [], totalCount: 0 })),
    ])
      .then(([typesRes, custRes]) => {
        if (cancelled) return
        setProductTypes(typesRes.items || [])
        setCustomers(custRes.items || [])
        setCustomerTotalCount(Number(custRes.totalCount ?? custRes.items?.length ?? 0))
      })
      .finally(() => {
        if (!cancelled) setLoadingCustomers(false)
      })
    return () => {
      cancelled = true
    }
  }, [canCreate])

  // Batched live stock lookup whenever selected products change (zero N+1)
  const selectedProductIdsKey = useMemo(() => {
    const ids = Array.from(
      new Set(lines.map((l) => l.product?.Id).filter((id): id is number => Boolean(id))),
    ).sort((a, b) => a - b)
    return ids.join(",")
  }, [lines])

  useEffect(() => {
    if (!selectedProductIdsKey) return
    const ids = selectedProductIdsKey.split(",").map(Number).filter((n) => n > 0)
    if (ids.length === 0) return

    let cancelled = false
    window.api.productStorage
      .getByProductIds(ids)
      .then((summaries) => {
        if (cancelled) return
        const nextMap: Record<number, number> = {}
        for (const s of summaries || []) {
          nextMap[Number(s.ProductId)] = Math.max(0, Number(s.AvailableQuantity || 0))
        }
        setStockByProductId((prev) => ({ ...prev, ...nextMap }))
      })
      .catch(() => {
        // Ignore transient stock lookup errors
      })
    return () => {
      cancelled = true
    }
  }, [selectedProductIdsKey])

  const totalAmount = useMemo(() => {
    return lines.reduce((sum, line) => {
      const gross = Number(line.unitPrice || 0) * Number(line.quantity || 0)
      const net = gross * (1 - Number(line.discountPercent || 0) / 100)
      return sum + (Number.isFinite(net) ? Math.max(0, net) : 0)
    }, 0)
  }, [lines])

  const {
    evaluation: creditEvaluation,
    loading: creditEvaluationLoading,
    error: creditEvaluationError,
  } = useCustomerCreditEvaluation({
    customerId: customerMode === "registered" && selectedCustomerId !== "" ? Number(selectedCustomerId) : null,
    orderTotal: totalAmount,
    enabled: customerMode === "registered" && selectedCustomerId !== "",
  })

  const discountViolations = useMemo<UnifiedInquiryDiscountViolationPreview[]>(() => {
    const previews: UnifiedInquiryDiscountViolationPreview[] = []
    lines.forEach((line, index) => {
      if (!line.product) return
      const maxAllowed = line.product.MaxDiscountPercent
      if (maxAllowed === null || maxAllowed === undefined || Number.isNaN(Number(maxAllowed))) return
      const maxNum = Number(maxAllowed)
      const applied = Number(line.discountPercent || 0)
      if (applied > maxNum) {
        previews.push({
          lineId: line.id,
          rowIndex: index + 1,
          itemLabel: `${line.product.Code} — ${line.product.Name}`,
          appliedDiscount: applied,
          maxDiscount: maxNum,
          discountExcess: Math.round((applied - maxNum) * 100) / 100,
        })
      }
    })
    return previews
  }, [lines])

  const handleChangeCustomerMode = useCallback((mode: "registered" | "walkin") => {
    setCustomerMode(mode)
    setError(null)
    if (mode === "registered") {
      setWalkinCustomerErrors({})
    } else {
      setSelectedCustomerId("")
    }
  }, [])

  const handleSelectCustomer = useCallback((customerId: number | "") => {
    setSelectedCustomerId(customerId)
    setError(null)
  }, [])

  const handleSearchCustomers = useCallback(async (searchTerm: string) => {
    const seq = ++customerSearchSeqRef.current
    setLoadingCustomers(true)
    try {
      const res = await window.api.customers.searchCustomers({
        searchTerm: searchTerm.trim(),
        limit: 30,
        offset: 0,
      })
      if (seq !== customerSearchSeqRef.current) return
      const nextList = res.items || []
      const cached = selectedCustomerCacheRef.current
      if (cached && !nextList.some((c) => c.CustomerID === cached.CustomerID)) {
        setCustomers([cached, ...nextList])
      } else {
        setCustomers(nextList)
      }
      setCustomerTotalCount(Number(res.totalCount ?? nextList.length))
    } catch {
      // Ignore transient search errors
    } finally {
      if (seq === customerSearchSeqRef.current) {
        setLoadingCustomers(false)
      }
    }
  }, [])

  const handleChangeWalkinCustomer = useCallback((patch: Partial<WalkinCustomerForm>) => {
    setWalkinCustomer((prev) => {
      const next = { ...prev }
      for (const [k, v] of Object.entries(patch)) {
        const key = k as WalkinCustomerFieldKey
        next[key] = sanitizeWalkinCustomerValue(key, String(v ?? ""))
      }
      return next
    })
    setWalkinCustomerErrors((prev) => {
      const next = { ...prev }
      for (const k of Object.keys(patch)) {
        delete next[k as WalkinCustomerFieldKey]
      }
      return next
    })
  }, [])

  const handleOpenCreateCustomer = useCallback(() => {
    setIsCreateCustomerOpen(true)
  }, [])

  const handleCloseCreateCustomer = useCallback(() => {
    setIsCreateCustomerOpen(false)
  }, [])

  const handleCustomerCreated = useCallback((created: CustomerRecord) => {
    setCustomers((prev) => (prev.some((c) => c.CustomerID === created.CustomerID) ? prev : [created, ...prev]))
    setSelectedCustomerId(created.CustomerID)
    selectedCustomerCacheRef.current = created
    setIsCreateCustomerOpen(false)
  }, [])

  const handleAddLine = useCallback(() => {
    setLines((prev) => [...prev, createEmptyLine()])
  }, [])

  const handleRemoveLine = useCallback((lineId: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== lineId) : prev))
  }, [])

  const handleSelectLineProduct = useCallback((lineId: string, product: ProductRecord | null) => {
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              product,
              unitPrice: product ? Number(product.UnitPrice || 0) : 0,
            }
          : l,
      ),
    )
  }, [])

  const handleUpdateLine = useCallback(
    (lineId: string, patch: Partial<UnifiedInquiryDraftLine>) => {
      setLines((prev) => prev.map((l) => (l.id === lineId ? { ...l, ...patch } : l)))
    },
    [],
  )

  const handleOpenCreateProduct = useCallback((lineId: string) => {
    setCreateProductTargetLineId(lineId)
    setIsCreateProductOpen(true)
  }, [])

  const handleCloseCreateProduct = useCallback(() => {
    setIsCreateProductOpen(false)
    setCreateProductTargetLineId(null)
  }, [])

  const handleProductCreated = useCallback(
    (saved: ProductRecord) => {
      if (createProductTargetLineId) {
        handleSelectLineProduct(createProductTargetLineId, saved)
      }
      setIsCreateProductOpen(false)
      setCreateProductTargetLineId(null)
    },
    [createProductTargetLineId, handleSelectLineProduct],
  )

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)

      if (customerMode === "registered" && selectedCustomerId === "") {
        setError("Please select a registered customer or switch to Walk-in Customer.")
        return
      }

      if (customerMode === "walkin") {
        const errors = validateWalkinCustomer(walkinCustomer)
        if (Object.keys(errors).length > 0) {
          setWalkinCustomerErrors(errors)
          setError("Please complete the required walk-in customer fields.")
          return
        }
      }

      const validLines = lines.filter((l) => l.product !== null)
      if (validLines.length === 0) {
        setError("Please select at least one product line.")
        return
      }

      setSubmitting(true)
      try {
        const res = await window.api.inquiries.createInquiry({
          Category: "unified",
          CustomerID: customerMode === "registered" ? Number(selectedCustomerId) : null,
          WalkinCustomer: customerMode === "walkin" ? walkinCustomer : undefined,
          ReminderDate: reminderDate || undefined,
          Notes: notes.trim(),
          lightweightReturn: true,
          items: validLines.map((l) => ({
            ProductId: l.product!.Id,
            Quantity: Math.max(1, Math.floor(Number(l.quantity) || 1)),
            UnitPrice: Number(l.unitPrice || 0),
            DiscountPercent: Number(l.discountPercent || 0),
            Notes: l.notes.trim() || null,
          })),
        })

        const deviationCount = discountViolations.length
        if (deviationCount > 0) {
          showToast({
            variant: "info",
            title: "Inquiry Created with Discount Deviation",
            message: `Inquiry #${res.InquiryID} saved. ${deviationCount} over-max-discount ${
              deviationCount === 1 ? "violation was" : "violations were"
            } logged for Admin / Manager review.`,
          })
        } else {
          showToast({
            variant: "success",
            title: "Inquiry Created",
            message: `Inquiry #${res.InquiryID} saved with ${validLines.length} product line(s).`,
          })
        }
        navigate(`/inquiries/${res.InquiryID}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create inquiry")
      } finally {
        setSubmitting(false)
      }
    },
    [
      customerMode,
      discountViolations.length,
      lines,
      navigate,
      notes,
      reminderDate,
      selectedCustomerId,
      showToast,
      walkinCustomer,
    ],
  )

  return {
    canCreate,
    canManageProducts,
    productTypes,
    customers,
    customerTotalCount,
    loadingCustomers,
    customerMode,
    selectedCustomerId,
    walkinCustomer,
    walkinCustomerErrors,
    creditEvaluation,
    creditEvaluationLoading,
    creditEvaluationError,
    reminderDate,
    setReminderDate,
    notes,
    setNotes,
    lines,
    stockByProductId,
    discountViolations,
    totalAmount,
    submitting,
    error,
    isCreateCustomerOpen,
    isCreateProductOpen,
    handleChangeCustomerMode,
    handleSelectCustomer,
    handleSearchCustomers,
    handleChangeWalkinCustomer,
    handleOpenCreateCustomer,
    handleCloseCreateCustomer,
    handleCustomerCreated,
    handleAddLine,
    handleRemoveLine,
    handleSelectLineProduct,
    handleUpdateLine,
    handleOpenCreateProduct,
    handleCloseCreateProduct,
    handleProductCreated,
    handleSubmit,
  }
}
