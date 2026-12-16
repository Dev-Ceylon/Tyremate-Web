import { useCallback, useEffect, useState } from "react"
import { purchaseOrderService } from "../../purchase-order/services/purchaseOrderService"
import { useRealtimeRefresh } from "../../../shared/realtime/useRealtimeRefresh"

export function usePendingPurchaseOrders() {
  const [count, setCount] = useState(0)

  const loadPendingPurchaseOrders = useCallback(() => {
    purchaseOrderService
      .getPendingPOCount()
      .then(({ Count }) => setCount(Count))
      // Roles without po.view keep the default; the backend already logged it.
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadPendingPurchaseOrders()
  }, [loadPendingPurchaseOrders])

  useRealtimeRefresh(["po"], loadPendingPurchaseOrders)

  return { count }
}
