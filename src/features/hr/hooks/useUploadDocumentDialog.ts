import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrDocumentType } from "../models/hr"

type UseUploadDocumentDialogParams = {
  isOpen: boolean
  employeeId: number
  onClose: () => void
  onUploaded: () => void
}

export function useUploadDocumentDialog({
  isOpen,
  employeeId,
  onClose,
  onUploaded,
}: UseUploadDocumentDialogParams) {
  const { showToast } = useToast()
  const [docType, setDocType] = useState<HrDocumentType>("NIC")
  const [title, setTitle] = useState("")
  const [expiryDate, setExpiryDate] = useState("")
  const [pickedFile, setPickedFile] = useState<{ sourcePath: string; fileName: string; size: number } | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setDocType("NIC")
    setTitle("")
    setExpiryDate("")
    setPickedFile(null)
  }, [isOpen])

  const handlePickFile = useCallback(async () => {
    const file = await hrClient.pickFile()
    if (file) {
      setPickedFile(file)
      setTitle((prev) => prev || file.fileName.replace(/\.[^.]+$/, ""))
    }
  }, [])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      if (!pickedFile) {
        showToast({ variant: "error", title: "File required", message: "Choose an image or PDF document first." })
        return
      }
      setSubmitting(true)
      try {
        await hrClient.uploadDocument({
          EmployeeId: employeeId,
          DocType: docType,
          Title: title.trim(),
          ExpiryDate: expiryDate || null,
          sourcePath: pickedFile.sourcePath,
        })
        showToast({ variant: "success", title: "Document uploaded", message: "Encrypted and stored securely." })
        onUploaded()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Upload failed",
          message: err instanceof Error ? err.message : "Could not upload document",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [pickedFile, employeeId, docType, title, expiryDate, showToast, onUploaded, onClose],
  )

  return {
    docType,
    setDocType,
    title,
    setTitle,
    expiryDate,
    setExpiryDate,
    pickedFile,
    submitting,
    handlePickFile,
    handleSubmit,
  }
}
