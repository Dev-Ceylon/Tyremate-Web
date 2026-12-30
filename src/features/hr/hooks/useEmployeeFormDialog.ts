import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { hrClient } from "../services/hrClient"
import type { HrEmployeeRecord, HrEmployeeStatus, HrEmploymentType } from "../models/hr"

function localTodayIso() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

type UseEmployeeFormDialogParams = {
  isOpen: boolean
  employee: HrEmployeeRecord | null
  onClose: () => void
  onSaved: () => void
}

export function useEmployeeFormDialog({ isOpen, employee, onClose, onSaved }: UseEmployeeFormDialogParams) {
  const { showToast } = useToast()
  const [fullName, setFullName] = useState("")
  const [nicOrIdNo, setNicOrIdNo] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [address, setAddress] = useState("")
  const [branchId, setBranchId] = useState("")
  const [departmentId, setDepartmentId] = useState("")
  const [designationId, setDesignationId] = useState("")
  const [designation, setDesignation] = useState("")
  const [employmentType, setEmploymentType] = useState<HrEmploymentType>("FULL_TIME")
  const [status, setStatus] = useState<HrEmployeeStatus>("ACTIVE")
  const [joinDate, setJoinDate] = useState(localTodayIso)
  const [probationEndDate, setProbationEndDate] = useState("")
  const [userId, setUserId] = useState("")
  const [emergencyContactName, setEmergencyContactName] = useState("")
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("")
  const [notes, setNotes] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    setFullName(employee?.FullName || "")
    setNicOrIdNo(employee?.NicOrIdNo || "")
    setPhone(employee?.Phone || "")
    setEmail(employee?.Email || "")
    setAddress(employee?.Address || "")
    setBranchId(employee?.BranchId ? String(employee.BranchId) : "")
    setDepartmentId(employee?.DepartmentId ? String(employee.DepartmentId) : "")
    setDesignationId(employee?.DesignationId ? String(employee.DesignationId) : "")
    setDesignation(employee?.Designation || "")
    setEmploymentType(employee?.EmploymentType || "FULL_TIME")
    setStatus(employee?.Status || "ACTIVE")
    setJoinDate(employee?.JoinDate || localTodayIso())
    setProbationEndDate(employee?.ProbationEndDate || "")
    setUserId(employee?.UserId ? String(employee.UserId) : "")
    setEmergencyContactName(employee?.EmergencyContactName || "")
    setEmergencyContactPhone(employee?.EmergencyContactPhone || "")
    setNotes(employee?.Notes || "")
  }, [isOpen, employee])

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setSubmitting(true)
      try {
        const payload = {
          FullName: fullName.trim(),
          NicOrIdNo: nicOrIdNo.trim() || null,
          Phone: phone.trim() || null,
          Email: email.trim() || null,
          Address: address.trim() || null,
          BranchId: branchId ? Number(branchId) : null,
          DepartmentId: departmentId ? Number(departmentId) : null,
          DesignationId: designationId ? Number(designationId) : null,
          Designation: designationId ? null : designation.trim() || null,
          EmploymentType: employmentType,
          Status: status,
          JoinDate: joinDate,
          ProbationEndDate: probationEndDate || null,
          UserId: userId ? Number(userId) : null,
          EmergencyContactName: emergencyContactName.trim() || null,
          EmergencyContactPhone: emergencyContactPhone.trim() || null,
          Notes: notes.trim() || null,
        }
        if (employee) {
          await hrClient.updateEmployee(employee.Id, payload)
          showToast({ variant: "success", title: "Employee updated", message: `${payload.FullName} saved.` })
        } else {
          await hrClient.createEmployee(payload)
          showToast({ variant: "success", title: "Employee added", message: `${payload.FullName} onboarded.` })
        }
        onSaved()
        onClose()
      } catch (err) {
        showToast({
          variant: "error",
          title: "Save failed",
          message: err instanceof Error ? err.message : "Could not save employee",
        })
      } finally {
        setSubmitting(false)
      }
    },
    [
      fullName,
      nicOrIdNo,
      phone,
      email,
      address,
      branchId,
      departmentId,
      designation,
      employmentType,
      status,
      joinDate,
      probationEndDate,
      userId,
      emergencyContactName,
      emergencyContactPhone,
      notes,
      employee,
      showToast,
      onSaved,
      onClose,
    ],
  )

  return {
    fullName,
    setFullName,
    nicOrIdNo,
    setNicOrIdNo,
    phone,
    setPhone,
    email,
    setEmail,
    address,
    setAddress,
    branchId,
    setBranchId,
    departmentId,
    setDepartmentId,
    designationId,
    setDesignationId,
    designation,
    setDesignation,
    employmentType,
    setEmploymentType,
    status,
    setStatus,
    joinDate,
    setJoinDate,
    probationEndDate,
    setProbationEndDate,
    userId,
    setUserId,
    emergencyContactName,
    setEmergencyContactName,
    emergencyContactPhone,
    setEmergencyContactPhone,
    notes,
    setNotes,
    submitting,
    handleSubmit,
  }
}
