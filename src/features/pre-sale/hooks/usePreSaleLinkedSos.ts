import { useCallback, useEffect, useState } from "react"
import type { LinkedSoRecord } from "../models/preSale"
import { preSaleSoService } from "../services/preSaleSoService"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"

export function usePreSaleLinkedSos(preSaleId: number | null) {
  const [linkedSos, setLinkedSos] = useState<LinkedSoRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async (fetchOptions?: { silent?: boolean }) => {
    if (!preSaleId) return

    const silent = Boolean(fetchOptions?.silent)
    if (!silent) {
      setLoading(true)
    }
    try {
      const links = await preSaleSoService.getLinkedSosByPreSaleId(preSaleId)
      setLinkedSos(links)
      setError(null)
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : "Failed to load linked sales orders")
      }
    } finally {
      if (!silent) {
        setLoading(false)
      }
    }
  }, [preSaleId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useRealtimeRefresh(
    ["inquiry", "so"],
    useCallback(() => refresh({ silent: true }), [refresh]),
    { enabled: Boolean(preSaleId) },
  )

  return {
    linkedSos,
    loading,
    error,
    refresh,
  }
}
