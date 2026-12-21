"use client"
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react"
import { useNavigate } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"

export interface UnifiedInquiryDraftLine {
  id: string
  product: ProductRecord | null
  productTypeFilterId: number | null
  quantity: number
  unitPrice: number
  discountPercent: number
  notes: string
}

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
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | "">("")
  const [reminderDate, setReminderDate] = useState("")
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<UnifiedInquiryDraftLine[]>([createEmptyLine()])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [isCreateProductOpen, setIsCreateProductOpen] = useState(false)
  const [createProductTargetLineId, setCreateProductTargetLineId] = useState<string | null>(null)

  useEffect(() => {
    if (!canCreate) return
    let cancelled = false
    Promise.all([
      window.api.productTypes.list({ activeOnly: true, page: 1, limit: 100 }).catch(() => ({ items: [] })),
      window.api.customers.searchCustomers({ searchTerm: "", limit: 50, offset: 0 }).catch(() => ({ items: [] })),
    ]).then(([typesRes, custRes]) => {
      if (cancelled) return
      setProductTypes(typesRes.items || [])
      setCustomers(custRes.items || [])
    })
    return () => {
      cancelled = true
    }
  }, [canCreate])

  const totalAmount = useMemo(() => {
    return lines.reduce((sum, line) => {
      const gross = Number(line.unitPrice || 0) * Number(line.quantity || 0)
      const net = gross * (1 - Number(line.discountPercent || 0) / 100)
      return sum + (Number.isFinite(net) ? net : 0)
    }, 0)
  }, [lines])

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

      const validLines = lines.filter((l) => l.product !== null)
      if (validLines.length === 0) {
        setError("Please select at least one product line.")
        return
      }

      setSubmitting(true)
      try {
        const res = await window.api.inquiries.createInquiry({
          Category: "unified",
          CustomerID: selectedCustomerId === "" ? null : Number(selectedCustomerId),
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

        showToast({
          variant: "success",
          title: "Unified Inquiry Created",
          message: `Inquiry #${res.InquiryID} saved with ${validLines.length} product line(s).`,
        })
        navigate(`/inquiries/${res.InquiryID}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create inquiry")
      } finally {
        setSubmitting(false)
      }
    },
    [lines, navigate, notes, reminderDate, selectedCustomerId, showToast],
  )

  return {
    canCreate,
    canManageProducts,
    productTypes,
    customers,
    selectedCustomerId,
    setSelectedCustomerId,
    reminderDate,
    setReminderDate,
    notes,
    setNotes,
    lines,
    totalAmount,
    submitting,
    error,
    isCreateProductOpen,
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
