import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams } from "@/lib/router"
import type { InquiryRecord } from "../models/inquiry"
import { inquiryService } from "../services/inquiryService"
import { getInquiryDeliveryReadiness } from "../utils/inquiryDeliveryStatus"
import { violationService } from "../../violations/services/violationService"
import type { ViolationGroup } from "../../violations/models/violation"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"

export function useInquiryDetails() {
  const { inquiryId } = useParams<{ inquiryId: string }>()
  const { hasPermission } = useAuthorization()
  const canViewViolations = hasPermission("violations.view")
  const [inquiry, setInquiry] = useState<InquiryRecord | null>(null)
  const [violations, setViolations] = useState<ViolationGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchInquiryDetails = useCallback(async (fetchOptions?: { silent?: boolean }) => {
    if (!inquiryId) return

    const silent = Boolean(fetchOptions?.silent)
    if (!silent) {
      setLoading(true)
    }
    try {
      const idNum = Number(inquiryId)
      const [data, inquiryViolations] = await Promise.all([
        inquiryService.getInquiryById(idNum),
        canViewViolations
          ? violationService.getByInquiryId(idNum).catch(() => [])
          : Promise.resolve([]),
      ])
      setInquiry(data)
      setViolations(Array.isArray(inquiryViolations) ? inquiryViolations : [])
      setError(null)
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Failed to load inquiry details")
      }
    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }, [inquiryId, canViewViolations])

  useEffect(() => {
    void fetchInquiryDetails()
  }, [fetchInquiryDetails])

  useRealtimeRefresh(
    ["inquiry", "so", "po"],
    useCallback(() => fetchInquiryDetails({ silent: true }), [fetchInquiryDetails]),
    { enabled: Boolean(inquiryId) },
  )

  const summary = useMemo(() => {
    if (!inquiry) return null
    const isBattery = (inquiry.Category || "tyre").toLowerCase() === "battery"
    const rawItems = isBattery ? (inquiry.batteries ?? []) : (inquiry.tyres ?? [])
    const totalQty = rawItems.reduce((sum, item) => sum + (item.Qty || 0), 0)
    const totalValue = rawItems.reduce(
      (sum, item) => sum + item.Price * item.Qty * (1 - item.Discount / 100),
      0,
    )
    const deliveryReadiness = getInquiryDeliveryReadiness(inquiry)
    const walkinCustomer = inquiry.Customer?.IsWalkinCustomer ? inquiry.Customer : null
    const registeredCustomer =
      inquiry.Customer && !inquiry.Customer.IsWalkinCustomer ? inquiry.Customer : null

    return {
      isBattery,
      rawItems,
      totalQty,
      totalValue,
      deliveryReadiness,
      walkinCustomer,
      registeredCustomer,
    }
  }, [inquiry])

  return {
    inquiry,
    violations,
    summary,
    loading,
    error,
    refresh: fetchInquiryDetails,
  }
}
