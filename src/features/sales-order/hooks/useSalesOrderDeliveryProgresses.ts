import { useEffect, useState } from "react"
import type { SoDeliveryProgress } from "../models/delivery"
import { salesOrderService } from "../services/salesOrderService"

export type SalesOrderListItem = { SoID: number }

export function useSalesOrderDeliveryProgresses(orders: SalesOrderListItem[]) {
  const [deliveryMap, setDeliveryMap] = useState<Record<number, SoDeliveryProgress | null>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let isActive = true

    if (orders.length === 0) {
      if (isActive) setDeliveryMap({})
      return
    }

    const fetchAll = async () => {
      setLoading(true)
      try {
        const soIds = orders.map((order) => order.SoID)
        const map = await salesOrderService.getDeliveryProgressBatch(soIds)
        if (!isActive) return
        setDeliveryMap(map || {})
      } catch {
        if (isActive) setDeliveryMap({})
      } finally {
        if (isActive) setLoading(false)
      }
    }

    void fetchAll()
    return () => {
      isActive = false
    }
  }, [orders])

  return { deliveryMap, loading }
}
