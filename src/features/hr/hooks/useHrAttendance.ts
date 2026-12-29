import { useCallback, useEffect, useRef, useState } from "react"
import { hrClient } from "../services/hrClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import type { HrAttendanceStatus, HrDailyAttendanceRow } from "../models/hr"

function localTodayIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function useHrAttendance(enabled: boolean, onSaved?: () => void) {
  const { showToast } = useToast()
  const [attendanceDate, setAttendanceDate] = useState<string>(localTodayIso)
  const [branchId, setBranchId] = useState<string>("")
  const [rows, setRows] = useState<HrDailyAttendanceRow[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const seqRef = useRef(0)

  const loadDaily = useCallback(async () => {
    if (!enabled) return
    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const data = await hrClient.getDailyAttendance({
        attendanceDate,
        branchId: branchId ? Number(branchId) : null,
      })
      if (seq !== seqRef.current) return
      setRows(data)
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load attendance")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [enabled, attendanceDate, branchId])

  useEffect(() => {
    void loadDaily()
  }, [loadDaily])

  const updateRowField = useCallback(
    (employeeId: number, patch: Partial<Pick<HrDailyAttendanceRow, "Status" | "CheckInTime" | "CheckOutTime" | "Notes">>) => {
      setRows((prev) =>
        prev.map((row) => (row.EmployeeId === employeeId ? { ...row, ...patch } : row)),
      )
    },
    [],
  )

  const markUnmarkedPresent = useCallback(() => {
    setRows((prev) =>
      prev.map((row) =>
        row.Status ? row : { ...row, Status: "PRESENT" as HrAttendanceStatus, CheckInTime: row.CheckInTime || "08:30" },
      ),
    )
  }, [])

  const saveAll = useCallback(async () => {
    const entries = rows
      .filter((r) => Boolean(r.Status))
      .map((r) => ({
        EmployeeId: r.EmployeeId,
        BranchId: r.BranchId,
        Status: r.Status,
        CheckInTime: r.CheckInTime || null,
        CheckOutTime: r.CheckOutTime || null,
        Notes: r.Notes || null,
      }))
    if (entries.length === 0) {
      showToast({ variant: "info", title: "Nothing to save", message: "Select a status for at least one employee." })
      return
    }
    setSaving(true)
    try {
      const updated = await hrClient.markBulkAttendance({
        attendanceDate,
        branchId: branchId ? Number(branchId) : null,
        entries,
      })
      setRows(updated)
      onSaved?.()
      showToast({ variant: "success", title: "Attendance saved", message: `Saved ${entries.length} attendance records.` })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Save failed",
        message: err instanceof Error ? err.message : "Could not save attendance",
      })
    } finally {
      setSaving(false)
    }
  }, [rows, attendanceDate, branchId, onSaved, showToast])

  return {
    attendanceDate,
    setAttendanceDate,
    branchId,
    setBranchId,
    rows,
    loading,
    saving,
    error,
    updateRowField,
    markUnmarkedPresent,
    saveAll,
    refresh: loadDaily,
  }
}
