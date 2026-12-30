import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrDesignationRecord } from "../models/hr"

type UseDesignationSettingsDialogParams = {
  isOpen: boolean
  designation: HrDesignationRecord | null
  onClose: () => void
  onSaved: () => void
}

export function useDesignationSettingsDialog({
  isOpen,
  designation,
  onClose,
  onSaved,
}: UseDesignationSettingsDialogParams) {
  const { showToast } = useToast()
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setCode(designation?.Code || "")
    setName(designation?.Name || "")
    setDescription(designation?.Description || "")
    setIsActive(designation ? Number(designation.IsActive) === 1 : true)
  }, [isOpen, designation])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSubmitting(true)
      try {
        await hrClient.saveDesignation({
          Id: designation?.Id,
          Code: code.trim().toUpperCase(),
          Name: name.trim(),
          Description: description.trim() || null,
          IsActive: isActive ? 1 : 0,
        })
        showToast({ variant: "success", title: "Designation saved", message: `${name.trim()} saved.` })
        onSaved()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Save failed",
          message: err instanceof Error ? err.message : "Could not save designation",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [designation, code, name, description, isActive, showToast, onSaved, onClose],
  )

  return {
    code,
    setCode,
    name,
    setName,
    description,
    setDescription,
    isActive,
    setIsActive,
    submitting,
    handleSubmit,
  }
}
