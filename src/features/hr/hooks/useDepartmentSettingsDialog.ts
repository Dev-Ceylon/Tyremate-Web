import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrDepartmentRecord } from "../models/hr"

type UseDepartmentSettingsDialogParams = {
  isOpen: boolean
  department: HrDepartmentRecord | null
  onClose: () => void
  onSaved: () => void
}

export function useDepartmentSettingsDialog({
  isOpen,
  department,
  onClose,
  onSaved,
}: UseDepartmentSettingsDialogParams) {
  const { showToast } = useToast()
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [isActive, setIsActive] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setCode(department?.Code || "")
    setName(department?.Name || "")
    setDescription(department?.Description || "")
    setIsActive(department ? Number(department.IsActive) === 1 : true)
  }, [isOpen, department])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSubmitting(true)
      try {
        await hrClient.saveDepartment({
          Id: department?.Id,
          Code: code.trim().toUpperCase(),
          Name: name.trim(),
          Description: description.trim() || null,
          IsActive: isActive ? 1 : 0,
        })
        showToast({ variant: "success", title: "Department saved", message: `${name.trim()} saved.` })
        onSaved()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Save failed",
          message: err instanceof Error ? err.message : "Could not save department",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [department, code, name, description, isActive, showToast, onSaved, onClose],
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
