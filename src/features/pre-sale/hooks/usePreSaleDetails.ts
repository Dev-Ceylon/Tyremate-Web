import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams } from "@/lib/router"
import type { PreSaleRecord } from "../models/preSale"
import { preSaleService } from "../services/preSaleService"
import { getPreSaleDeliveryReadiness } from "../utils/preSaleDeliveryStatus"
import { violationService } from "../../violations/services/violationService"
import type { ViolationGroup } from "../../violations/models/violation"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"

export function usePreSaleDetails() {
  const { preSaleId } = useParams<{ preSaleId: string }>()
  const { hasPermission } = useAuthorization()
  const canViewViolations = hasPermission("violations.view")
  const [preSale, setPreSale] = useState<PreSaleRecord | null>(null)
  const [violations, setViolations] = useState<ViolationGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPreSaleDetails = useCallback(async (fetchOptions?: { silent?: boolean }) => {
    if (!preSaleId) return

    const silent = Boolean(fetchOptions?.silent)
    if (!silent) {
      setLoading(true)
    }
    try {
      const idNum = Number(preSaleId)
      const [data, preSaleViolations] = await Promise.all([
        preSaleService.getPreSaleById(idNum),
        canViewViolations
          ? violationService.getByPreSaleId(idNum).catch(() => [])
          : Promise.resolve([]),
      ])
      setPreSale(data)
      setViolations(Array.isArray(preSaleViolations) ? preSaleViolations : [])
      setError(null)
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Failed to load pre sale details")
      }
    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }, [preSaleId, canViewViolations])

  useEffect(() => {
    void fetchPreSaleDetails()
  }, [fetchPreSaleDetails])

  useRealtimeRefresh(
    ["inquiry", "so", "po"],
    useCallback(() => fetchPreSaleDetails({ silent: true }), [fetchPreSaleDetails]),
    { enabled: Boolean(preSaleId) },
  )

  const summary = useMemo(() => {
    if (!preSale) return null
    const items = preSale.items ?? []
    const totalQty = items.reduce((sum, item) => sum + (item.Quantity || 0), 0)
    const totalValue = items.reduce((sum, item) => sum + (item.LineTotal || 0), 0)
    const deliveryReadiness = getPreSaleDeliveryReadiness(preSale)
    const walkinCustomer = preSale.Customer?.IsWalkinCustomer ? preSale.Customer : null
    const registeredCustomer =
      preSale.Customer && !preSale.Customer.IsWalkinCustomer ? preSale.Customer : null

    return {
      items,
      totalQty,
      totalValue,
      deliveryReadiness,
      walkinCustomer,
      registeredCustomer,
    }
  }, [preSale])

  return {
    preSale,
    violations,
    summary,
    loading,
    error,
    refresh: fetchPreSaleDetails,
  }
}
