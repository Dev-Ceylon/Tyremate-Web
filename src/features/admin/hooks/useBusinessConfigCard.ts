"use client"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { adminApi, type BusinessConfig, type BusinessConfigPayload } from "../services/adminClient"

export const BUSINESS_CONFIG_UPDATED_EVENT = "tyremate:business-config-updated"

const EMPTY_FORM: BusinessConfigPayload = {
  businessName: "",
  tagline: "",
  address: "",
  phone: "",
  secondaryPhone: "",
  email: "",
  website: "",
  registrationNo: "",
  vatNo: "",
  tinNo: "",
  footerNote: "",
}

function toPayload(config: BusinessConfig): BusinessConfigPayload {
  return {
    businessName: config.businessName || "",
    tagline: config.tagline || "",
    address: config.address || "",
    phone: config.phone || "",
    secondaryPhone: config.secondaryPhone || "",
    email: config.email || "",
    website: config.website || "",
    registrationNo: config.registrationNo || "",
    vatNo: config.vatNo || "",
    tinNo: config.tinNo || "",
    footerNote: config.footerNote || "",
  }
}

export function useBusinessConfigCard() {
  const { showToast } = useToast()
  const [form, setForm] = useState<BusinessConfigPayload>(EMPTY_FORM)
  const [configured, setConfigured] = useState<boolean>(false)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    adminApi
      .getBusinessConfig()
      .then((cfg) => {
        if (cancelled) return
        setForm(toPayload(cfg))
        setConfigured(cfg.configured)
        setUpdatedAt(cfg.updatedAt)
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Could not load business configuration")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const updateField = useCallback((field: keyof BusinessConfigPayload, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setError(null)
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)

      if (!form.businessName.trim()) {
        setError("Business name is required.")
        return
      }
      if (!form.address.trim()) {
        setError("Business address is required.")
        return
      }
      if (!form.phone.trim()) {
        setError("Primary phone number is required.")
        return
      }

      setSaving(true)
      try {
        const saved = await adminApi.setBusinessConfig(form)
        setForm(toPayload(saved))
        setConfigured(saved.configured)
        setUpdatedAt(saved.updatedAt)
        window.dispatchEvent(new CustomEvent(BUSINESS_CONFIG_UPDATED_EVENT, { detail: saved }))
        showToast({
          variant: "success",
          title: "Business configuration saved",
          message: "All invoices, receipts, statements, and print templates will now use these details.",
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to save business configuration"
        setError(message)
        showToast({ variant: "error", title: "Save failed", message })
      } finally {
        setSaving(false)
      }
    },
    [form, showToast],
  )

  return {
    form,
    configured,
    updatedAt,
    loading,
    saving,
    error,
    updateField,
    handleSubmit,
  }
}
