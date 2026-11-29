import { useCallback, useState } from "react"
import { useNavigate } from "@/lib/router"
import { reminderService } from "../services/reminderService"

export function useChequeReminderSalesOrder() {
  const navigate = useNavigate()
  const [salesOrderId, setSalesOrderId] = useState<number | null>(null)
  const [viewingReminderId, setViewingReminderId] = useState<number | null>(null)

  const fetchSalesOrderIdByChequeReminderId = useCallback(async (chequeReminderId: number) => {
    try {
      const soId = await reminderService.getSoIdByChequeReminderId(chequeReminderId)
      setSalesOrderId(soId)
      return soId
    } catch {
      setSalesOrderId(null)
      return null
    }
  }, [])

  const openSalesOrderByChequeReminderId = useCallback(async (chequeReminderId: number) => {
    setViewingReminderId(chequeReminderId)
    try {
      const entity = await reminderService.getEntityByChequeReminderId(chequeReminderId)
      if (entity?.entityType === "dag" && entity.dagId) {
        navigate(`/dag/${entity.dagId}`)
        return entity.dagId
      }
      if (entity?.entityType === "other_service" && entity.osId) {
        navigate(`/other-service/${entity.osId}`)
        return entity.osId
      }
      if (entity?.entityType === "so" && entity.soId) {
        setSalesOrderId(entity.soId)
        navigate(`/sales-orders/${entity.soId}`)
        return entity.soId
      }

      const soId = await fetchSalesOrderIdByChequeReminderId(chequeReminderId)
      if (!soId) {
        throw new Error("Linked order not found for the given cheque reminder")
      }

      navigate(`/sales-orders/${soId}`)
      return soId
    } finally {
      setViewingReminderId(null)
    }
  }, [fetchSalesOrderIdByChequeReminderId, navigate])

  return {
    salesOrderId,
    viewingReminderId,
    fetchSalesOrderIdByChequeReminderId,
    openSalesOrderByChequeReminderId,
  }
}
