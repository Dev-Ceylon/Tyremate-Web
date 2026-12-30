import { useCallback, useEffect, useRef, useState } from "react"
import { hrClient } from "../services/hrClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { useConfirm } from "../../../shared/ui/confirm/ConfirmProvider"
import type {
  HrAttendanceHistoryRow,
  HrDocumentRecord,
  HrEmployeeEventRecord,
  HrEmployeeRecord,
  HrLeaveBalanceRecord,
} from "../models/hr"

export function useEmployeeDetail(employeeId: number | null) {
  const { showToast } = useToast()
  const confirm = useConfirm()

  const [employee, setEmployee] = useState<HrEmployeeRecord | null>(null)
  const [balances, setBalances] = useState<HrLeaveBalanceRecord[]>([])
  const [attendance, setAttendance] = useState<HrAttendanceHistoryRow[]>([])
  const [documents, setDocuments] = useState<HrDocumentRecord[]>([])
  const [events, setEvents] = useState<HrEmployeeEventRecord[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [previewDoc, setPreviewDoc] = useState<{ title: string; dataUrl: string; mime: string } | null>(null)
  const [isUploadOpen, setUploadOpen] = useState<boolean>(false)
  const [isEventOpen, setEventOpen] = useState<boolean>(false)
  const seqRef = useRef(0)

  const refresh = useCallback(async () => {
    if (!employeeId) {
      setLoading(false)
      setError("Missing employee ID")
      return
    }
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const year = new Date().getFullYear()
      const [emp, bal, att, docs, evs] = await Promise.all([
        hrClient.getEmployeeById(employeeId),
        hrClient.getLeaveBalances({ employeeId, year }),
        hrClient.getEmployeeAttendanceHistory(employeeId),
        hrClient.listDocuments(employeeId),
        hrClient.listEmployeeEvents(employeeId),
      ])
      if (seq !== seqRef.current) return
      setEmployee(emp)
      setBalances(bal)
      setAttendance(att)
      setDocuments(docs)
      setEvents(evs)
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load employee profile")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [employeeId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const handlePreviewDocument = useCallback(
    async (doc: HrDocumentRecord) => {
      try {
        const res = await hrClient.readDocument(doc.Id)
        setPreviewDoc({ title: doc.Title, dataUrl: res.dataUrl, mime: res.mime })
      } catch (err) {
        showToast({
          variant: "error",
          title: "Cannot open document",
          message: err instanceof Error ? err.message : "Decryption failed",
        })
      }
    },
    [showToast],
  )

  const handleDownloadDocument = useCallback(
    async (doc: HrDocumentRecord) => {
      try {
        await hrClient.openDocument(doc.Id)
      } catch (err) {
        showToast({
          variant: "error",
          title: "Cannot open document",
          message: err instanceof Error ? err.message : "Decryption failed",
        })
      }
    },
    [showToast],
  )

  const handleDeleteDocument = useCallback(
    async (doc: HrDocumentRecord) => {
      const ok = await confirm({
        title: "Delete Document",
        message: `Remove "${doc.Title}" from this employee's vault?`,
        confirmLabel: "Delete",
        danger: true,
      })
      if (!ok) return
      try {
        await hrClient.deleteDocument(doc.Id)
        setDocuments((prev) => prev.filter((d) => d.Id !== doc.Id))
        showToast({ variant: "success", title: "Document removed", message: `"${doc.Title}" was deleted.` })
      } catch (err) {
        showToast({
          variant: "error",
          title: "Delete failed",
          message: err instanceof Error ? err.message : "Could not delete document",
        })
      }
    },
    [confirm, showToast],
  )

  const handleClosePreview = useCallback(() => {
    setPreviewDoc(null)
  }, [])

  return {
    employee,
    balances,
    attendance,
    documents,
    events,
    loading,
    error,
    previewDoc,
    isUploadOpen,
    setUploadOpen,
    isEventOpen,
    setEventOpen,
    refresh,
    handlePreviewDocument,
    handleDownloadDocument,
    handleDeleteDocument,
    handleClosePreview,
  }
}
