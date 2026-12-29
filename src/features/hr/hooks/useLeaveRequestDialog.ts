import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrEmployeeRecord, HrLeaveTypeRecord } from "../models/hr"

function localTodayIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

type UseLeaveRequestDialogParams = {
  isOpen: boolean
  leaveTypes: HrLeaveTypeRecord[]
  employees?: HrEmployeeRecord[]
  fixedEmployeeId?: number | null
  onClose: () => void
  onCreated: () => void
}

export function useLeaveRequestDialog({
  isOpen,
  leaveTypes,
  employees = [],
  fixedEmployeeId = null,
  onClose,
  onCreated,
}: UseLeaveRequestDialogParams) {
  const { showToast } = useToast()
  const [employeeId, setEmployeeId] = useState("")
  const [leaveTypeId, setLeaveTypeId] = useState("")
  const [fromDate, setFromDate] = useState(localTodayIso)
  const [toDate, setToDate] = useState(localTodayIso)
  const [isHalfDay, setIsHalfDay] = useState(false)
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setEmployeeId(fixedEmployeeId ? String(fixedEmployeeId) : employees[0] ? String(employees[0].Id) : "")
    setLeaveTypeId(leaveTypes[0] ? String(leaveTypes[0].Id) : "")
    const today = localTodayIso()
    setFromDate(today)
    setToDate(today)
    setIsHalfDay(false)
    setReason("")
  }, [isOpen, fixedEmployeeId, employees, leaveTypes])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSubmitting(true)
      try {
        await hrClient.createLeaveRequest({
          EmployeeId: fixedEmployeeId ?? (employeeId ? Number(employeeId) : null),
          LeaveTypeId: Number(leaveTypeId),
          FromDate: fromDate,
          ToDate: isHalfDay ? fromDate : toDate,
          IsHalfDay: isHalfDay,
          Reason: reason.trim(),
        })
        showToast({ variant: "success", title: "Leave requested", message: "Leave request submitted for approval." })
        onCreated()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Request failed",
          message: err instanceof Error ? err.message : "Could not submit leave request",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [fixedEmployeeId, employeeId, leaveTypeId, fromDate, toDate, isHalfDay, reason, showToast, onCreated, onClose],
  )

  return {
    employeeId,
    setEmployeeId,
    leaveTypeId,
    setLeaveTypeId,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    isHalfDay,
    setIsHalfDay,
    reason,
    setReason,
    submitting,
    handleSubmit,
  }
}
