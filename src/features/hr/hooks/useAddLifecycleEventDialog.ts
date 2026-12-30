import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrEventType } from "../models/hr"

function localTodayIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

type UseAddLifecycleEventDialogParams = {
  isOpen: boolean
  employeeId: number
  onClose: () => void
  onAdded: () => void
}

export function useAddLifecycleEventDialog({
  isOpen,
  employeeId,
  onClose,
  onAdded,
}: UseAddLifecycleEventDialogParams) {
  const { showToast } = useToast()
  const [eventType, setEventType] = useState<HrEventType>("NOTE")
  const [eventDate, setEventDate] = useState(localTodayIso)
  const [title, setTitle] = useState("")
  const [details, setDetails] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setEventType("NOTE")
    setEventDate(localTodayIso())
    setTitle("")
    setDetails("")
  }, [isOpen])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSubmitting(true)
      try {
        await hrClient.addEmployeeEvent({
          EmployeeId: employeeId,
          EventType: eventType,
          EventDate: eventDate,
          Title: title.trim(),
          Details: details.trim() || undefined,
        })
        showToast({ variant: "success", title: "Event recorded", message: "Lifecycle timeline updated." })
        onAdded()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Save failed",
          message: err instanceof Error ? err.message : "Could not add event",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [employeeId, eventType, eventDate, title, details, showToast, onAdded, onClose],
  )

  return {
    eventType,
    setEventType,
    eventDate,
    setEventDate,
    title,
    setTitle,
    details,
    setDetails,
    submitting,
    handleSubmit,
  }
}
