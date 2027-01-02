import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue"
import type { ProductTypeRecord } from "../../products/models/productTypes"
import type {
  PosCartItem,
  PosCatalogProduct,
  PosCheckoutResult,
  PosHeldCartRecord,
  PosReceiptTemplate,
  PosTenderInput,
} from "../models/pos"
import { posClient } from "../services/posClient"
import { computeCartTotals } from "../utils/posCalculations"
import { useBarcodeWedge } from "./useBarcodeWedge"

export interface PosLocationOption {
  Id: number
  LocationName: string
  BranchId?: number | null
}

export interface PosCustomerOption {
  CustomerID: number
  CustomerCode: string
  Name: string
}

export function usePosRegister() {
  const { showToast } = useToast()
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const [products, setProducts] = useState<PosCatalogProduct[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(24)
  const [loading, setLoading] = useState(true)

  const [productTypes, setProductTypes] = useState<ProductTypeRecord[]>([])
  const [locations, setLocations] = useState<PosLocationOption[]>([])
  const [customers, setCustomers] = useState<PosCustomerOption[]>([])
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null)
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null)

  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 250)
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null)
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  const [cart, setCart] = useState<PosCartItem[]>([])
  const [orderDiscountPercent, setOrderDiscountPercent] = useState(0)
  const [activeHeldCartId, setActiveHeldCartId] = useState<number | null>(null)
  const [heldCarts, setHeldCarts] = useState<PosHeldCartRecord[]>([])

  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [heldModalOpen, setHeldModalOpen] = useState(false)
  const [scannerModalOpen, setScannerModalOpen] = useState(false)
  const [receiptModalOpen, setReceiptModalOpen] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [lastCheckout, setLastCheckout] = useState<PosCheckoutResult | null>(null)
  const [receiptTemplate, setReceiptTemplate] = useState<PosReceiptTemplate | null>(null)

  const refreshHeldCarts = useCallback(async () => {
    try {
      const list = await posClient.listHeldCarts()
      setHeldCarts(list)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      window.api.productTypes.list({ activeOnly: true, limit: 100 }),
      window.api.storageLocations.getStorageLocations(),
      window.api.customers.searchCustomers({ searchTerm: "", limit: 50, offset: 0 }),
      posClient.getReceiptTemplate(),
      posClient.listHeldCarts(),
    ])
      .then(([ptRes, locs, custs, tpl, holds]) => {
        if (!active) return
        setProductTypes(ptRes.items || [])
        setLocations((locs || []) as PosLocationOption[])
        setCustomers((custs?.items || []) as PosCustomerOption[])
        setReceiptTemplate(tpl)
        setHeldCarts(holds || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const loadCatalog = useCallback(async () => {
    setLoading(true)
    try {
      const res = await posClient.getCatalog({
        page,
        limit,
        productTypeId: selectedTypeId,
        search: debouncedSearch,
        favoritesOnly,
        locationId: selectedLocationId,
      })
      setProducts(res.items || [])
      setTotal(res.total || 0)
      setTotalPages(res.totalPages || 1)
    } catch (err) {
      showToast({
        variant: "error",
        title: "Catalog load failed",
        message: err instanceof Error ? err.message : "Could not load POS products",
      })
    } finally {
      setLoading(false)
    }
  }, [page, limit, selectedTypeId, debouncedSearch, favoritesOnly, selectedLocationId, showToast])

  useEffect(() => {
    void loadCatalog()
  }, [loadCatalog])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, selectedTypeId, favoritesOnly, selectedLocationId])

  const addProductToCart = useCallback((product: PosCatalogProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((item) => item.productId === product.Id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 }
        return next
      }
      return [
        ...prev,
        {
          productId: product.Id,
          code: product.Code,
          barcode: product.Barcode,
          name: product.Name,
          unit: product.Unit,
          unitPrice: Number(product.UnitPrice || 0),
          maxDiscountPercent: Number(product.MaxDiscountPercent || 0),
          quantity: 1,
          discountPercent: 0,
          availableQuantity: Number(product.AvailableQuantity || 0),
        },
      ]
    })
  }, [])

  const handleBarcodeScan = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim()
      if (!code) return
      try {
        const product = await posClient.lookupBarcode(code, selectedLocationId)
        addProductToCart(product)
        showToast({
          variant: "success",
          title: "Added to cart",
          message: `${product.Name} (${product.Code})`,
        })
      } catch (err) {
        showToast({
          variant: "error",
          title: "Barcode not found",
          message: err instanceof Error ? err.message : `No product matches "${code}"`,
        })
      }
    },
    [selectedLocationId, addProductToCart, showToast],
  )

  useBarcodeWedge(handleBarcodeScan, !paymentModalOpen && !receiptModalOpen)

  const updateCartQuantity = useCallback((productId: number, quantity: number) => {
    const safeQty = Math.floor(Number(quantity || 0))
    if (safeQty <= 0) {
      setCart((prev) => prev.filter((item) => item.productId !== productId))
      return
    }
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, quantity: safeQty } : item)),
    )
  }, [])

  const updateCartDiscount = useCallback((productId: number, discountPercent: number) => {
    const safe = Math.max(0, Math.min(100, Number(discountPercent || 0)))
    setCart((prev) =>
      prev.map((item) => (item.productId === productId ? { ...item, discountPercent: safe } : item)),
    )
  }, [])

  const removeFromCart = useCallback((productId: number) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId))
  }, [])

  const clearCart = useCallback(() => {
    setCart([])
    setOrderDiscountPercent(0)
    setActiveHeldCartId(null)
  }, [])

  const toggleFavorite = useCallback(
    async (product: PosCatalogProduct) => {
      try {
        await posClient.setFavorite(product.Id, !product.IsFavorite)
        setProducts((prev) =>
          prev.map((p) => (p.Id === product.Id ? { ...p, IsFavorite: !product.IsFavorite } : p)),
        )
      } catch (err) {
        showToast({
          variant: "error",
          title: "Favorite update failed",
          message: err instanceof Error ? err.message : "Could not update favorite",
        })
      }
    },
    [showToast],
  )

  const holdCurrentCart = useCallback(async () => {
    if (cart.length === 0) return
    try {
      const selectedLoc = locations.find((l) => Number(l.Id) === Number(selectedLocationId))
      await posClient.saveHeldCart({
        id: activeHeldCartId,
        branchId: selectedLoc?.BranchId ?? null,
        locationId: selectedLocationId,
        customerId: selectedCustomerId,
        label: `Hold (${cart.length} items)`,
        items: cart,
        orderDiscountPercent,
      })
      clearCart()
      await refreshHeldCarts()
      showToast({
        variant: "success",
        title: "Cart held",
        message: "Cart saved and cleared for the next customer.",
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Could not hold cart",
        message: err instanceof Error ? err.message : "Failed to hold cart",
      })
    }
  }, [
    cart,
    locations,
    selectedLocationId,
    activeHeldCartId,
    selectedCustomerId,
    orderDiscountPercent,
    clearCart,
    refreshHeldCarts,
    showToast,
  ])

  const resumeHeldCart = useCallback(
    (held: PosHeldCartRecord) => {
      setCart(held.Cart?.items || [])
      setOrderDiscountPercent(Number(held.Cart?.orderDiscountPercent || 0))
      setSelectedCustomerId(held.CustomerId ?? null)
      if (held.LocationId) setSelectedLocationId(held.LocationId)
      setActiveHeldCartId(held.Id)
      setHeldModalOpen(false)
    },
    [],
  )

  const deleteHeldCart = useCallback(
    async (id: number) => {
      try {
        await posClient.deleteHeldCart(id)
        if (activeHeldCartId === id) setActiveHeldCartId(null)
        await refreshHeldCarts()
      } catch {
        // ignore
      }
    },
    [activeHeldCartId, refreshHeldCarts],
  )

  const completeCheckout = useCallback(
    async (tenders: PosTenderInput[]) => {
      if (cart.length === 0) return null
      setSubmitting(true)
      try {
        const selectedLoc = locations.find((l) => Number(l.Id) === Number(selectedLocationId))
        const result = await posClient.checkout({
          items: cart.map((c) => ({
            productId: c.productId,
            quantity: c.quantity,
            unitPrice: c.unitPrice,
            discountPercent: c.discountPercent,
          })),
          tenders,
          customerId: selectedCustomerId,
          branchId: selectedLoc?.BranchId ?? null,
          locationId: selectedLocationId,
          orderDiscountPercent,
          heldCartId: activeHeldCartId,
        })
        setLastCheckout(result)
        setPaymentModalOpen(false)
        clearCart()
        await Promise.all([loadCatalog(), refreshHeldCarts()])
        showToast({
          variant: "success",
          title: `Sale ${result.so.SoNumber} completed`,
          message:
            result.changeDue > 0
              ? `Change due: LKR ${result.changeDue.toFixed(2)}`
              : "Payment recorded successfully.",
        })
        return result
      } catch (err) {
        showToast({
          variant: "error",
          title: "Checkout failed",
          message: err instanceof Error ? err.message : "Could not complete checkout",
        })
        return null
      } finally {
        setSubmitting(false)
      }
    },
    [
      cart,
      locations,
      selectedLocationId,
      selectedCustomerId,
      orderDiscountPercent,
      activeHeldCartId,
      clearCart,
      loadCatalog,
      refreshHeldCarts,
      showToast,
    ],
  )

  const saveReceiptTemplate = useCallback(
    async (payload: Partial<PosReceiptTemplate>) => {
      try {
        const saved = await posClient.saveReceiptTemplate(payload)
        setReceiptTemplate(saved)
        setReceiptModalOpen(false)
        showToast({
          variant: "success",
          title: "Receipt template saved",
          message: `${saved.PaperWidthMm}mm thermal template updated.`,
        })
      } catch (err) {
        showToast({
          variant: "error",
          title: "Save failed",
          message: err instanceof Error ? err.message : "Could not save receipt template",
        })
      }
    },
    [showToast],
  )

  const totals = useMemo(
    () => computeCartTotals(cart, orderDiscountPercent),
    [cart, orderDiscountPercent],
  )

  const cartQtyByProductId = useMemo(() => {
    const map: Record<number, number> = {}
    for (const item of cart) {
      map[item.productId] = (map[item.productId] || 0) + Number(item.quantity || 0)
    }
    return map
  }, [cart])

  // Keyboard shortcuts: F2 focus search, F4 open pay, F8 hold, F9 held carts, Esc close modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault()
        searchInputRef.current?.focus()
      } else if (e.key === "F4" && cart.length > 0 && !paymentModalOpen) {
        e.preventDefault()
        setPaymentModalOpen(true)
      } else if (e.key === "F8" && cart.length > 0) {
        e.preventDefault()
        void holdCurrentCart()
      } else if (e.key === "F9") {
        e.preventDefault()
        setHeldModalOpen(true)
      } else if (e.key === "Escape") {
        setPaymentModalOpen(false)
        setHeldModalOpen(false)
        setScannerModalOpen(false)
        setReceiptModalOpen(false)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [cart.length, paymentModalOpen, holdCurrentCart])

  return {
    searchInputRef,
    products,
    total,
    totalPages,
    page,
    setPage,
    limit,
    setLimit,
    loading,
    productTypes,
    locations,
    customers,
    selectedLocationId,
    setSelectedLocationId,
    selectedCustomerId,
    setSelectedCustomerId,
    searchInput,
    setSearchInput,
    selectedTypeId,
    setSelectedTypeId,
    favoritesOnly,
    setFavoritesOnly,
    cart,
    cartQtyByProductId,
    orderDiscountPercent,
    setOrderDiscountPercent,
    totals,
    heldCarts,
    paymentModalOpen,
    setPaymentModalOpen,
    heldModalOpen,
    setHeldModalOpen,
    scannerModalOpen,
    setScannerModalOpen,
    receiptModalOpen,
    setReceiptModalOpen,
    submitting,
    lastCheckout,
    setLastCheckout,
    receiptTemplate,
    addProductToCart,
    handleBarcodeScan,
    updateCartQuantity,
    updateCartDiscount,
    removeFromCart,
    clearCart,
    toggleFavorite,
    holdCurrentCart,
    resumeHeldCart,
    deleteHeldCart,
    completeCheckout,
    saveReceiptTemplate,
  }
}
