"use client"
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import {
  createEmptyWalkinCustomer,
  sanitizeWalkinCustomerValue,
  validateWalkinCustomer,
  type WalkinCustomerFieldErrors,
  type WalkinCustomerFieldKey,
  type WalkinCustomerForm,
} from "../../../shared/walkinCustomer/models/walkinCustomer"

export interface UnifiedSoDraftLine {
  id: string
  product: ProductRecord | null
  productTypeFilterId: number | null
  quantity: number
  unitPrice: number
  discountPercent: number
  notes: string
}

const createEmptyLine = (): UnifiedSoDraftLine => ({
  id: `so-line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  product: null,
  productTypeFilterId: null,
  quantity: 1,
  unitPrice: 0,
  discountPercent: 0,
  notes: "",
})

export function useUnifiedSalesOrderCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inquiryIdParam = searchParams.get("inquiryId")
  const linkedInquiryId = inquiryIdParam ? Number(inquiryIdParam) : null

  const { hasPermission } = useAuthorization()
  const { showToast } = useToast()
  const canCreate = hasPermission("so.create")
  const canManageProducts = hasPermission("products.manage")

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [customers, setCustomers] = useState<CustomerRecord[]>([])
  const [customerTotalCount, setCustomerTotalCount] = useState(0)
  const [loadingCustomers, setLoadingCustomers] = useState(false)
  const [customerMode, setCustomerMode] = useState<"registered" | "walkin">("registered")
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | "">("")
  const [walkinCustomer, setWalkinCustomer] = useState<WalkinCustomerForm>(createEmptyWalkinCustomer)
  const [walkinCustomerErrors, setWalkinCustomerErrors] = useState<WalkinCustomerFieldErrors>({})
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)

  const orderDate = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, "0")
    const day = String(now.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [])
  const [lines, setLines] = useState<UnifiedSoDraftLine[]>([createEmptyLine()])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  useEffect(() => {
    if (!canCreate || !linkedInquiryId || !Number.isInteger(linkedInquiryId)) return
    let cancelled = false
    window.api.inquirySo
      .getConversionLines(linkedInquiryId)
      .then(async (convLines) => {
        if (cancelled || !Array.isArray(convLines) || convLines.length === 0) return
        const products = await window.api.products.getByIds(convLines.map((l: any) => l.ProductId))
        if (cancelled) return
        const prodMap = new Map(products.map((p) => [p.Id, p]))
        setLines(
          convLines.map((l: any) => ({
            id: `so-line-inq-${l.InquiryItemId || l.ProductId}`,
            product: prodMap.get(l.ProductId) ?? null,
            productTypeFilterId: null,
            quantity: Number(l.Quantity || 1),
            unitPrice: Number(l.UnitPrice || 0),
            discountPercent: Number(l.DiscountPercent || 0),
            notes: l.Notes || "",
          })),
        )
      })
      .catch(() => {
        // Ignore if inquiry has no unified lines
      })
    return () => {
      cancelled = true
    }
  }, [canCreate, linkedInquiryId])

  const netTotal = useMemo(() => {
    return lines.reduce((sum, line) => {
      const gross = Number(line.unitPrice || 0) * Number(line.quantity || 0)
      const net = gross * (1 - Number(line.discountPercent || 0) / 100)
      return sum + (Number.isFinite(net) ? net : 0)
    }, 0)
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

  const handleCustomerCreated = useCallback((createdCustomer: CustomerRecord) => {
    selectedCustomerCacheRef.current = createdCustomer
    setCustomers((prev) => [
      createdCustomer,
      ...prev.filter((c) => c.CustomerID !== createdCustomer.CustomerID),
    ])
    setCustomerTotalCount((prev) => prev + 1)
    setCustomerMode("registered")
    setSelectedCustomerId(createdCustomer.CustomerID)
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
    (lineId: string, patch: Partial<UnifiedSoDraftLine>) => {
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
        const validationErrors = validateWalkinCustomer(walkinCustomer)
        if (Object.keys(validationErrors).length > 0) {
          setWalkinCustomerErrors(validationErrors)
          setError("Please complete the required walk-in customer details.")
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
        const payload: any = {
          Date: orderDate,
          Category: "unified",
          CustomerID: customerMode === "registered" ? Number(selectedCustomerId) : null,
          WalkinCustomer:
            customerMode === "walkin"
              ? {
                  CustomerName: walkinCustomer.CustomerName.trim(),
                  CustomerPhone: walkinCustomer.CustomerPhone.trim() || null,
                  CustomerAddress: walkinCustomer.CustomerAddress.trim(),
                  CustomerEmail: walkinCustomer.CustomerEmail.trim() || null,
                  VehicleNumber: walkinCustomer.VehicleNumber.trim() || null,
                  TinNo: walkinCustomer.TinNo.trim() || null,
                  VatNo: walkinCustomer.VatNo.trim() || null,
                }
              : undefined,
          InquiryID: linkedInquiryId || undefined,
          items: validLines.map((l) => ({
            ProductId: l.product!.Id,
            Quantity: Math.max(1, Math.floor(Number(l.quantity) || 1)),
            UnitPrice: Number(l.unitPrice || 0),
            DiscountPercent: Number(l.discountPercent || 0),
            Notes: l.notes.trim() || null,
          })),
        }

        const created = await window.api.so.createSO(payload)
        showToast({
          variant: "success",
          title: "Sales Order Created",
          message: `Order #${created.SoID} saved with ${validLines.length} product line(s).`,
        })
        navigate(`/sales-orders/${created.SoID}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create sales order")
      } finally {
        setSubmitting(false)
      }
    },
    [
      customerMode,
      lines,
      linkedInquiryId,
      navigate,
      orderDate,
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
    isCreateCustomerOpen,
    orderDate,
    lines,
    netTotal,
    submitting,
    error,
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
