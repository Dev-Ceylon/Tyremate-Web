import { useEffect, useState } from "react"
import { consumableService } from "../../master-data/consumables/services/consumableService"

export function useLowStock() {
  const [count, setCount] = useState(0)

  const loadLowStock = () => {
    Promise.all([
      window.api.productStorage.getPaged({ lowStockOnly: true, page: 1, limit: 1 }),
      consumableService.getLowStockCount(),
    ])
      .then(([storageRes, consumables]) =>
        setCount((storageRes?.total ?? 0) + (consumables?.Count ?? 0)),
      )
      .catch(() => {})
  }

  useEffect(() => {
    loadLowStock()
  }, [])

  return { count }
}
