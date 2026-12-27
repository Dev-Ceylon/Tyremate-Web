import { useCallback, useState, type FormEvent } from "react"
import { useAuthContext } from "../../auth/hooks/AuthProvider"
import { useToast } from "../../../shared/ui/toast/ToastProvider"

export function useChangePassword() {
  const { refreshUser } = useAuthContext()
  const { showToast } = useToast()
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [repeat, setRepeat] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setError(null)
      if (next !== repeat) {
        setError("The new passwords do not match")
        return
      }
      setSaving(true)
      try {
        await window.api.auth.changePassword(current, next)
        await refreshUser()
        setCurrent("")
        setNext("")
        setRepeat("")
        showToast({
          variant: "success",
          title: "Password changed",
          message: "Use the new password next time you sign in.",
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setSaving(false)
      }
    },
    [current, next, repeat, refreshUser, showToast],
  )

  return {
    current,
    setCurrent,
    next,
    setNext,
    repeat,
    setRepeat,
    saving,
    error,
    handleSubmit,
  }
}
