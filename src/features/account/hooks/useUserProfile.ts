import { useCallback, useEffect, useState, type FormEvent } from "react"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import type { BranchRecord } from "../../master-data/branches/models/branch"
import type { UserProfileRecord } from "../models/userProfile"
import { profileClient } from "../services/profileClient"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

export const AVATAR_SWATCHES = [
  { color: "#2563eb", label: "Royal Blue", className: "tm-avatar-swatch--blue" },
  { color: "#0d9488", label: "Teal", className: "tm-avatar-swatch--teal" },
  { color: "#7c3aed", label: "Violet", className: "tm-avatar-swatch--violet" },
  { color: "#d97706", label: "Amber", className: "tm-avatar-swatch--amber" },
  { color: "#e11d48", label: "Rose", className: "tm-avatar-swatch--rose" },
  { color: "#334155", label: "Slate", className: "tm-avatar-swatch--slate" },
] as const

export function getAvatarColorClass(color?: string | null): string {
  const match = AVATAR_SWATCHES.find((s) => s.color.toLowerCase() === String(color || "").toLowerCase())
  return match ? match.className : "tm-avatar-swatch--blue"
}

export function useUserProfile() {
  const { refreshUser } = useAuthContext()
  const { showToast } = useToast()

  const [profile, setProfile] = useState<UserProfileRecord | null>(null)
  const [branches, setBranches] = useState<BranchRecord[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [saving, setSaving] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  const [displayName, setDisplayName] = useState<string>("")
  const [employeeCode, setEmployeeCode] = useState<string>("")
  const [jobTitle, setJobTitle] = useState<string>("")
  const [department, setDepartment] = useState<string>("")
  const [branchId, setBranchId] = useState<string>("")
  const [nicOrIdNo, setNicOrIdNo] = useState<string>("")
  const [email, setEmail] = useState<string>("")
  const [phone, setPhone] = useState<string>("")
  const [secondaryPhone, setSecondaryPhone] = useState<string>("")
  const [address, setAddress] = useState<string>("")
  const [emergencyContactName, setEmergencyContactName] = useState<string>("")
  const [emergencyContactPhone, setEmergencyContactPhone] = useState<string>("")
  const [bio, setBio] = useState<string>("")
  const [avatarColor, setAvatarColor] = useState<string>("#2563eb")

  const syncForm = useCallback((p: UserProfileRecord) => {
    setDisplayName(p.DisplayName || "")
    setEmployeeCode(p.EmployeeCode || "")
    setJobTitle(p.JobTitle || "")
    setDepartment(p.Department || "")
    setBranchId(p.BranchId ? String(p.BranchId) : "")
    setNicOrIdNo(p.NicOrIdNo || "")
    setEmail(p.Email || "")
    setPhone(p.Phone || "")
    setSecondaryPhone(p.SecondaryPhone || "")
    setAddress(p.Address || "")
    setEmergencyContactName(p.EmergencyContactName || "")
    setEmergencyContactPhone(p.EmergencyContactPhone || "")
    setBio(p.Bio || "")
    setAvatarColor(p.AvatarColor || "#2563eb")
  }, [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    Promise.all([
      profileClient.getMe(),
      window.api.branches.getBranches().catch(() => []),
    ])
      .then(([p, brs]) => {
        if (cancelled) return
        setProfile(p)
        setBranches(brs)
        syncForm(p)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : "Failed to load user profile")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [syncForm])

  const handleSave = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)
      setSaving(true)
      try {
        const updated = await profileClient.updateMe({
          displayName: displayName.trim() || null,
          employeeCode: employeeCode.trim() || null,
          jobTitle: jobTitle.trim() || null,
          department: department.trim() || null,
          branchId: branchId ? Number(branchId) : null,
          nicOrIdNo: nicOrIdNo.trim() || null,
          email: email.trim() || null,
          phone: phone.trim() || null,
          secondaryPhone: secondaryPhone.trim() || null,
          address: address.trim() || null,
          emergencyContactName: emergencyContactName.trim() || null,
          emergencyContactPhone: emergencyContactPhone.trim() || null,
          bio: bio.trim() || null,
          avatarColor,
        })
        setProfile(updated)
        syncForm(updated)
        await refreshUser()
        showToast({ title: "Profile updated", variant: "success" })
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save profile")
      } finally {
        setSaving(false)
      }
    },
    [
      displayName,
      employeeCode,
      jobTitle,
      department,
      branchId,
      nicOrIdNo,
      email,
      phone,
      secondaryPhone,
      address,
      emergencyContactName,
      emergencyContactPhone,
      bio,
      avatarColor,
      syncForm,
      refreshUser,
      showToast,
    ],
  )

  const handleReset = useCallback(() => {
    if (profile) {
      setError(null)
      syncForm(profile)
    }
  }, [profile, syncForm])

  return {
    profile,
    branches,
    loading,
    saving,
    error,
    displayName,
    setDisplayName,
    employeeCode,
    setEmployeeCode,
    jobTitle,
    setJobTitle,
    department,
    setDepartment,
    branchId,
    setBranchId,
    nicOrIdNo,
    setNicOrIdNo,
    email,
    setEmail,
    phone,
    setPhone,
    secondaryPhone,
    setSecondaryPhone,
    address,
    setAddress,
    emergencyContactName,
    setEmergencyContactName,
    emergencyContactPhone,
    setEmergencyContactPhone,
    bio,
    setBio,
    avatarColor,
    setAvatarColor,
    handleSave,
    handleReset,
  }
}
