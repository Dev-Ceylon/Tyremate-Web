import { useEffect } from "react"
import { redactDatabaseSecrets } from "../../../web/shared/redact"
import { usePrinterStore } from "./printerStore"
import { useAuthContext } from "../../features/auth/hooks/AuthProvider"

export function useAppInitializer() {
  const initPrinter = usePrinterStore((s) => s.init)
  const { user } = useAuthContext()

  useEffect(() => {
    if (!user) return
    initPrinter().catch((error) => {
      console.error("Failed to initialize printer:", redactDatabaseSecrets(error, undefined, { stripAllUrls: true }))
    })
  }, [user, initPrinter])
}
