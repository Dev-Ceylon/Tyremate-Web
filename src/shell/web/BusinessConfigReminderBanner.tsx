"use client"
import { useCallback, useEffect, useState } from "react"
import { Link } from "@/lib/router"
import { adminApi } from "../../features/admin/services/adminClient"
import { BUSINESS_CONFIG_UPDATED_EVENT } from "../../features/admin/hooks/useBusinessConfigCard"

const DISMISS_KEY = "tyremate.businessConfigBannerDismissed"

function wasDismissed() {
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) === "1"
  } catch {
    return false
  }
}

/**
 * Shown to Admin / Super Admin / settings-privileged users whenever the
 * company/business configuration has not been completed yet.
 */
export function BusinessConfigReminderBanner() {
  const [dismissed, setDismissed] = useState(wasDismissed)
  const [configured, setConfigured] = useState<boolean>(true)

  const checkStatus = useCallback(() => {
    adminApi
      .getBusinessConfig()
      .then((cfg) => {
        setConfigured(Boolean(cfg?.configured))
      })
      .catch(() => {
        // Ignore transient startup errors; banner stays hidden until confirmed unconfigured
      })
  }, [])

  useEffect(() => {
    checkStatus()
    const onUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ configured?: boolean }>).detail
      if (detail && typeof detail.configured === "boolean") {
        setConfigured(detail.configured)
      } else {
        checkStatus()
      }
    }
    window.addEventListener(BUSINESS_CONFIG_UPDATED_EVENT, onUpdated)
    return () => {
      window.removeEventListener(BUSINESS_CONFIG_UPDATED_EVENT, onUpdated)
    }
  }, [checkStatus])

  if (dismissed || configured) return null

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1")
    } catch {
      // ignore: banner will reappear on next session
    }
    setDismissed(true)
  }

  return (
    <div className="app-shell tm-banner-shell">
      <div className="tm-banner" role="alert">
        <span>
          Business configuration is incomplete. Please configure your company name, address, and phone number so
          invoices, receipts, and PDF prints display your business details.
        </span>
        <span className="tm-banner-actions">
          <Link to="/admin?tab=business">Configure now</Link>
          <button type="button" className="tm-banner-dismiss" onClick={dismiss}>
            Remind me later
          </button>
        </span>
      </div>
    </div>
  )
}
