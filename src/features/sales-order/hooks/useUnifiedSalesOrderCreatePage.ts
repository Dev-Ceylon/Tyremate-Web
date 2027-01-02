"use client"
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useNavigate, useSearchParams } from "@/lib/router"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { CustomerRecord } from "../../master-data/customers/models/customer"
import type { CreditOverridePayload } from "../../master-data/customers/models/customerCredit"
import { useCustomerCreditEvaluation } from "../../master-data/customers/hooks/useCustomerCreditEvaluation"
import type { ProductRecord, ProductTypeRecord } from "../../products/models/productTypes"
import type { SalesOrderPaymentInput } from "../models/salesOrder"
import type { SoGatePassEligibility } from "../models/delivery"
import { salesOrderService } from "../services/salesOrderService"
import { invoiceService } from "../../invoice/services/invoiceService"
import { useSalesOrderPaymentForm } from "./useSalesOrderPaymentForm"
import type { UnifiedSoLineAllocation } from "./useUnifiedQuantitySelectModal"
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
  allocations: UnifiedSoLineAllocation[] | null
  takeNowQty: number
}

const createEmptyLine = (): UnifiedSoDraftLine => ({
  id: `so-line-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  product: null,
  productTypeFilterId: null,
  quantity: 1,
  unitPrice: 0,
  discountPercent: 0,
  notes: "",
  allocations: null,
  takeNowQty: 0,
})

export function useUnifiedSalesOrderCreatePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inquiryIdParam = searchParams.get("inquiryId")
  const preSaleIdParam = searchParams.get("preSaleId")
  const isFromPreSale = Boolean(preSaleIdParam)
  const linkedInquiryId = preSaleIdParam
    ? Number(preSaleIdParam)
    : inquiryIdParam
      ? Number(inquiryIdParam)
      : null
  const isFromInquiry = Boolean(linkedInquiryId)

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
  const [creditOverride, setCreditOverride] = useState<CreditOverridePayload>({
    approved: false,
    reason: "",
  })
  const [isCreateCustomerOpen, setIsCreateCustomerOpen] = useState(false)

  const orderDate = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, "0")
    const day = String(now.getDate()).padStart(2, "0")
    return `${year}-${month}-${day}`
  }, [])

  const [lines, setLines] = useState<UnifiedSoDraftLine[]>([createEmptyLine()])
  const [stockByProductId, setStockByProductId] = useState<Record<number, number>>({})
  const [submitting, setSubmitting] = useState(false)
  const [workflowStatusText, setWorkflowStatusText] = useState<string | null>(null)
  const [createdSoId, setCreatedSoId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [isCreateProductOpen, setIsCreateProductOpen] = useState(false)
  const [createProductTargetLineId, setCreateProductTargetLineId] = useState<string | null>(null)
  const [manageStockLineId, setManageStockLineId] = useState<string | null>(null)

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [pendingGatePass, setPendingGatePass] = useState<{
    soId: number
    deliveryId: number
    eligibility: SoGatePassEligibility
  } | null>(null)
  const [isIssuingOverride, setIsIssuingOverride] = useState(false)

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

  useEffect(() => {
    if (!canCreate || !linkedInquiryId || !Number.isInteger(linkedInquiryId)) return
    let cancelled = false
    Promise.all([
      (isFromPreSale
        ? window.api.preSaleSo.getConversionLines(linkedInquiryId)
        : window.api.inquirySo.getConversionLines(linkedInquiryId)
      ).catch(() => []),
      (isFromPreSale
        ? window.api.preSales.getPreSaleById(linkedInquiryId)
        : window.api.inquiries.getInquiryById(linkedInquiryId)
      ).catch(() => null),
    ])
      .then(async ([convLines, inquiry]) => {
        if (cancelled) return

        if (inquiry) {
          if (inquiry.Customer?.IsWalkinCustomer) {
            setCustomerMode("walkin")
            setSelectedCustomerId("")
            setWalkinCustomerErrors({})
            setWalkinCustomer({
              CustomerName: inquiry.Customer.CustomerName || "",
              CustomerPhone: inquiry.Customer.CustomerPhone || "",
              CustomerAddress: inquiry.Customer.CustomerAddress || "",
              CustomerEmail: inquiry.Customer.CustomerEmail || "",
              VehicleNumber: inquiry.Customer.VehicleNumber || "",
              TinNo: inquiry.Customer.TinNo || "",
              VatNo: inquiry.Customer.VatNo || "",
            })
          } else if (inquiry.CustomerID) {
            const custId = Number(inquiry.CustomerID)
            setCustomerMode("registered")
            setWalkinCustomerErrors({})
            setSelectedCustomerId(custId)
            const customerRecord = await window.api.customers.getCustomerById(custId).catch(() => null)
            if (!cancelled && customerRecord) {
              selectedCustomerCacheRef.current = customerRecord
              setCustomers((prev) =>
                prev.some((c) => c.CustomerID === customerRecord.CustomerID)
                  ? prev
                  : [customerRecord, ...prev],
              )
            }
          }
        }

        if (!Array.isArray(convLines) || convLines.length === 0) return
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
            allocations: null,
            takeNowQty: 0,
          })),
        )
      })
      .catch(() => {
        // Ignore if inquiry details or unified lines cannot be loaded
      })
    return () => {
      cancelled = true
    }
  }, [canCreate, isFromPreSale, linkedInquiryId])

  const netTotal = useMemo(() => {
    return lines.reduce((sum, line) => {
      const gross = Number(line.unitPrice || 0) * Number(line.quantity || 0)
      const net = gross * (1 - Number(line.discountPercent || 0) / 100)
      return sum + (Number.isFinite(net) ? net : 0)
    }, 0)
  }, [lines])

  const takingAmount = useMemo(() => {
    if (isFromInquiry) return 0
    return lines.reduce((sum, line) => {
      if (!line.product || line.takeNowQty <= 0) return sum
      const unitNet = Number(line.unitPrice || 0) * (1 - Number(line.discountPercent || 0) / 100)
      const amt = unitNet * line.takeNowQty
      return sum + (Number.isFinite(amt) ? amt : 0)
    }, 0)
  }, [isFromInquiry, lines])

  const hasTakingNow = takingAmount > 0

  const {
    evaluation: creditEvaluation,
    loading: creditEvaluationLoading,
    error: creditEvaluationError,
  } = useCustomerCreditEvaluation({
    customerId: customerMode === "registered" && selectedCustomerId !== "" ? Number(selectedCustomerId) : null,
    orderTotal: netTotal,
    enabled: customerMode === "registered" && selectedCustomerId !== "",
  })

  const paymentTargetAmount = hasTakingNow ? takingAmount : netTotal
  const paymentForm = useSalesOrderPaymentForm({
    totalAmount: paymentTargetAmount,
  })

  const managedStockLine = useMemo(
    () => (manageStockLineId ? lines.find((l) => l.id === manageStockLineId) ?? null : null),
    [lines, manageStockLineId],
  )

  const handleChangeCustomerMode = useCallback((mode: "registered" | "walkin") => {
    setCustomerMode(mode)
    setError(null)
    setCreditOverride({ approved: false, reason: "" })
    if (mode === "registered") {
      setWalkinCustomerErrors({})
    } else {
      setSelectedCustomerId("")
    }
  }, [])

  const handleSelectCustomer = useCallback((customerId: number | "") => {
    setSelectedCustomerId(customerId)
    setCreditOverride({ approved: false, reason: "" })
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

  const handleSelectLineProduct = useCallback(
    (lineId: string, product: ProductRecord | null) => {
      setLines((prev) =>
        prev.map((l) => {
          if (l.id !== lineId) return l
          if (!product) {
            return { ...l, product: null, unitPrice: 0, allocations: null, takeNowQty: 0 }
          }
          const avail = stockByProductId[product.Id] ?? 0
          return {
            ...l,
            product,
            unitPrice: Number(product.UnitPrice || 0),
            allocations: null,
            takeNowQty: isFromInquiry ? 0 : Math.min(avail, l.quantity),
          }
        }),
      )

      if (product) {
        window.api.productStorage
          .getByProductIds([product.Id])
          .then((summaries) => {
            const avail = Math.max(0, Number(summaries?.[0]?.AvailableQuantity || 0))
            setStockByProductId((prev) => ({ ...prev, [product.Id]: avail }))
            if (!isFromInquiry) {
              setLines((prev) =>
                prev.map((l) =>
                  l.id === lineId && l.product?.Id === product.Id && l.allocations === null
                    ? { ...l, takeNowQty: Math.min(avail, l.quantity) }
                    : l,
                ),
              )
            }
          })
          .catch(() => {})
      }
    },
    [isFromInquiry, stockByProductId],
  )

  const handleUpdateLine = useCallback(
    (lineId: string, patch: Partial<UnifiedSoDraftLine>) => {
      setLines((prev) => prev.map((l) => (l.id === lineId ? { ...l, ...patch } : l)))
    },
    [],
  )

  const handleChangeLineQty = useCallback(
    (lineId: string, nextQty: number) => {
      setLines((prev) =>
        prev.map((l) => {
          if (l.id !== lineId) return l
          const avail = l.product ? (stockByProductId[l.product.Id] ?? 0) : 0
          const allocated = l.allocations
            ? l.allocations.reduce((s, a) => s + a.AllocatedQty, 0)
            : Math.min(avail, nextQty)
          const clampedTakeNow = isFromInquiry ? 0 : Math.min(l.takeNowQty, allocated, nextQty)
          return {
            ...l,
            quantity: nextQty,
            allocations: nextQty < allocated ? null : l.allocations,
            takeNowQty: clampedTakeNow,
          }
        }),
      )
    },
    [isFromInquiry, stockByProductId],
  )

  const handleChangeLineTakeNow = useCallback(
    (lineId: string, nextTakeNow: number) => {
      if (isFromInquiry) return
      setLines((prev) =>
        prev.map((l) => {
          if (l.id !== lineId) return l
          const avail = l.product ? (stockByProductId[l.product.Id] ?? 0) : 0
          const allocated = l.allocations
            ? l.allocations.reduce((s, a) => s + a.AllocatedQty, 0)
            : Math.min(avail, l.quantity)
          const clamped = Math.max(0, Math.min(nextTakeNow, allocated, l.quantity))
          return { ...l, takeNowQty: clamped }
        }),
      )
    },
    [isFromInquiry, stockByProductId],
  )

  const handleOpenManageStock = useCallback((lineId: string) => {
    setManageStockLineId(lineId)
  }, [])

  const handleCloseManageStock = useCallback(() => {
    setManageStockLineId(null)
  }, [])

  const handleConfirmManageStock = useCallback(
    (nextQty: number, allocations: UnifiedSoLineAllocation[]) => {
      if (!manageStockLineId) return
      const allocatedTotal = allocations.reduce((s, a) => s + a.AllocatedQty, 0)
      setLines((prev) =>
        prev.map((l) =>
          l.id === manageStockLineId
            ? {
                ...l,
                quantity: nextQty,
                allocations,
                takeNowQty: isFromInquiry ? 0 : Math.min(l.takeNowQty || allocatedTotal, allocatedTotal, nextQty),
              }
            : l,
        ),
      )
      setManageStockLineId(null)
    },
    [isFromInquiry, manageStockLineId],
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

  const validateBeforeSubmit = useCallback((): boolean => {
    setError(null)
    if (customerMode === "registered" && selectedCustomerId === "") {
      setError("Please select a registered customer or switch to Walk-in Customer.")
      return false
    }
    if (customerMode === "walkin") {
      const validationErrors = validateWalkinCustomer(walkinCustomer)
      if (Object.keys(validationErrors).length > 0) {
        setWalkinCustomerErrors(validationErrors)
        setError("Please complete the required walk-in customer details.")
        return false
      }
    }
    const validLines = lines.filter((l) => l.product !== null)
    if (validLines.length === 0) {
      setError("Please select at least one product line.")
      return false
    }
    if (validLines.some((l) => l.quantity <= 0)) {
      setError("All product lines must have a quantity of at least 1.")
      return false
    }
    return true
  }, [customerMode, lines, selectedCustomerId, walkinCustomer])

  const executeOrderCreation = useCallback(
    async (payment?: SalesOrderPaymentInput) => {
      if (!validateBeforeSubmit()) return
      const validLines = lines.filter((l) => l.product !== null)

      setSubmitting(true)
      setWorkflowStatusText(payment ? "Saving payment and creating sales order..." : "Creating sales order...")
      try {
        const takeNowLinesCount = !isFromInquiry
          ? validLines.filter((l) => Math.floor(Number(l.takeNowQty || 0)) > 0).length
          : 0
        const hasTakeNowDelivery = takeNowLinesCount > 0

        const settledTakeNowUpfront = payment
          ? Number(payment.CashPayment?.AmountReceived ?? 0) -
              Number(payment.CashPayment?.BalanceToReturn ?? 0) +
              Number(payment.BankTransferPayment?.Amount ?? 0)
          : 0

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
          CreditOverride: creditOverride.approved ? creditOverride : undefined,
          InquiryID: !isFromPreSale ? (linkedInquiryId || undefined) : undefined,
          PreSaleID: isFromPreSale ? (linkedInquiryId || undefined) : undefined,
          // When Take Now items are delivered immediately, payment is recorded against
          // Delivery #1's invoice (not left as an unallocated SO advance).
          Payment: hasTakeNowDelivery ? undefined : payment,
          UpfrontPaymentAmount:
            hasTakeNowDelivery && settledTakeNowUpfront > 0 ? settledTakeNowUpfront : undefined,
          items: validLines.map((l) => ({
            ProductId: l.product!.Id,
            Quantity: Math.max(1, Math.floor(Number(l.quantity) || 1)),
            UnitPrice: Number(l.unitPrice || 0),
            DiscountPercent: Number(l.discountPercent || 0),
            Notes: l.notes.trim() || null,
            Allocations: l.allocations
              ? l.allocations.map((a) => ({
                  ProductStorageId: a.ProductStorageId,
                  BatchId: a.BatchId,
                  AllocatedQty: a.AllocatedQty,
                }))
              : undefined,
          })),
        }

        const created: any = await window.api.so.createSO(payload)
        setCreatedSoId(created.SoID)
        setIsPaymentModalOpen(false)

        // Immediate delivery for Take Now lines -> generate invoice -> apply payment
        if (hasTakeNowDelivery) {
          const createdItems: any[] = created.items || created.Items || []
          const deliveryLines: Array<{ SOItemId: number; Qty: number }> = []
          validLines.forEach((line, idx) => {
            const takeQty = Math.floor(Number(line.takeNowQty || 0))
            const matchedItem = createdItems[idx]
            if (takeQty > 0 && matchedItem?.Id) {
              deliveryLines.push({ SOItemId: matchedItem.Id, Qty: takeQty })
            }
          })

          if (deliveryLines.length > 0) {
            setWorkflowStatusText("Recording immediate delivery...")
            const delivery: any = await window.api.so.recordDelivery(created.SoID, {
              DeliveryDate: orderDate,
              Lines: deliveryLines,
            })

            setWorkflowStatusText("Generating invoice for delivery...")
            const deliveryInvoice = await invoiceService.generateFromDelivery(delivery.ID)

            if (payment) {
              setWorkflowStatusText("Recording payment against delivery invoice...")
              await invoiceService.recordPayment(deliveryInvoice.InvoiceID, { Payment: payment })
            }

            setWorkflowStatusText("Checking gate-pass status...")
            const updatedDeliveries = await salesOrderService.getDeliveries(created.SoID)
            const refreshedDelivery =
              updatedDeliveries.find((d) => d.ID === delivery.ID) ?? delivery

            const gp = refreshedDelivery?.GatePass
            if (gp && gp.Issued === false && Number(gp.Shortfall || 0) > 0) {
              setPendingGatePass({
                soId: created.SoID,
                deliveryId: delivery.ID,
                eligibility: gp,
              })
              setSubmitting(false)
              setWorkflowStatusText(null)
              return
            }
          }
        }

        const autoPoId = created?.AutoPO?.ID ?? created?.AutoPO?.Id
        showToast({
          variant: "success",
          title: "Sales Order Created",
          message: autoPoId
            ? `Order #${created.SoID} saved with ${validLines.length} product line(s). Auto PO #${autoPoId} created for out-of-stock items.`
            : `Order #${created.SoID} saved with ${validLines.length} product line(s).`,
        })
        navigate(`/sales-orders/${created.SoID}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to create sales order")
        setIsPaymentModalOpen(false)
      } finally {
        setSubmitting(false)
        setWorkflowStatusText(null)
      }
    },
    [
      creditOverride,
      customerMode,
      isFromInquiry,
      isFromPreSale,
      lines,
      linkedInquiryId,
      navigate,
      orderDate,
      selectedCustomerId,
      showToast,
      validateBeforeSubmit,
      walkinCustomer,
    ],
  )

  const handleFormSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault()
      if (!validateBeforeSubmit()) return
      if (hasTakingNow) {
        setIsPaymentModalOpen(true)
      } else {
        void executeOrderCreation(undefined)
      }
    },
    [executeOrderCreation, hasTakingNow, validateBeforeSubmit],
  )

  const handleOpenAdvancePayment = useCallback(() => {
    if (!validateBeforeSubmit()) return
    setIsPaymentModalOpen(true)
  }, [validateBeforeSubmit])

  const handleClosePaymentModal = useCallback(() => {
    if (submitting) return
    setIsPaymentModalOpen(false)
  }, [submitting])

  const handlePaymentModalConfirm = useCallback(
    async (payload: any) => {
      if (!payload) return
      await executeOrderCreation(payload as SalesOrderPaymentInput)
    },
    [executeOrderCreation],
  )

  const handleSkipPayment = useCallback(async () => {
    await executeOrderCreation(undefined)
  }, [executeOrderCreation])

  const finishWithGatePassWithheld = useCallback(() => {
    const targetId = pendingGatePass?.soId ?? createdSoId
    setPendingGatePass(null)
    if (targetId) {
      navigate(`/sales-orders/${targetId}`)
    }
  }, [createdSoId, navigate, pendingGatePass])

  const handleIssueGatePassOverride = useCallback(async () => {
    if (!pendingGatePass) return
    setIsIssuingOverride(true)
    try {
      await salesOrderService.issueDeliveryGatePass(
        pendingGatePass.soId,
        pendingGatePass.deliveryId,
        true,
      )
      showToast({
        variant: "success",
        title: "Gate Pass Issued",
        message: `Gate pass issued with admin override for SO #${pendingGatePass.soId}.`,
      })
      const targetId = pendingGatePass.soId
      setPendingGatePass(null)
      navigate(`/sales-orders/${targetId}`)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Gate Pass Override Failed",
        message: err instanceof Error ? err.message : "Unable to issue gate pass override.",
      })
    } finally {
      setIsIssuingOverride(false)
    }
  }, [navigate, pendingGatePass, showToast])

  return {
    canCreate,
    canManageProducts,
    isFromInquiry,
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
    creditOverride,
    setCreditOverride,
    isCreateCustomerOpen,
    orderDate,
    lines,
    stockByProductId,
    netTotal,
    takingAmount,
    hasTakingNow,
    shortfallSummary: lines.reduce(
      (acc, l) => {
        if (!l.product) return acc
        const qty = Math.max(0, Math.floor(Number(l.quantity) || 0))
        const avail = Number(stockByProductId[l.product.Id] ?? 0)
        const short = Math.max(0, qty - avail)
        if (short > 0) {
          acc.lineCount += 1
          acc.totalQty += short
        }
        return acc
      },
      { lineCount: 0, totalQty: 0 },
    ),
    submitting,
    workflowStatusText,
    createdSoId,
    error,
    isCreateProductOpen,
    managedStockLine,
    isPaymentModalOpen,
    paymentForm,
    pendingGatePass,
    isIssuingOverride,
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
    handleChangeLineQty,
    handleChangeLineTakeNow,
    handleOpenManageStock,
    handleCloseManageStock,
    handleConfirmManageStock,
    handleOpenCreateProduct,
    handleCloseCreateProduct,
    handleProductCreated,
    handleFormSubmit,
    handleOpenAdvancePayment,
    handleClosePaymentModal,
    handlePaymentModalConfirm,
    handleSkipPayment,
    finishWithGatePassWithheld,
    handleIssueGatePassOverride,
  }
}
