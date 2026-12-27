import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { createToast, type ToastItem, type ToastPayload } from "../../services/toaster"
import { Icons } from "../icons/icon"

type ToastContextType = {
  showToast: (toast: ToastPayload) => void
  dismissToast: (id: number) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

const TOAST_DURATION_MS = 3800

function ToastVariantIcon({ variant }: { variant: ToastItem["variant"] }) {
  if (variant === "success") {
    return <Icons.Check size={15} />
  }
  if (variant === "error") {
    return <Icons.X size={15} />
  }
  return <Icons.Bell size={15} />
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timeoutRefs = useRef<Map<number, number>>(new Map())

  const dismissToast = useCallback((id: number) => {
    const timeoutId = timeoutRefs.current.get(id)

    if (timeoutId) {
      window.clearTimeout(timeoutId)
      timeoutRefs.current.delete(id)
    }

    setToasts((currentToasts) => currentToasts.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback(
    (toast: ToastPayload) => {
      const nextToast = createToast(toast)

      setToasts((currentToasts) => [...currentToasts, nextToast])

      const timeoutId = window.setTimeout(() => {
        dismissToast(nextToast.id)
      }, TOAST_DURATION_MS)

      timeoutRefs.current.set(nextToast.id, timeoutId)
    },
    [dismissToast]
  )

  useEffect(() => {
    const timeoutMap = timeoutRefs.current

    return () => {
      timeoutMap.forEach((timeoutId) => window.clearTimeout(timeoutId))
      timeoutMap.clear()
    }
  }, [])

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`app-toast app-toast-${toast.variant} tm-toast`}
            role="status"
          >
            <span className={`tm-toast-icon tm-toast-icon--${toast.variant}`} aria-hidden="true">
              <ToastVariantIcon variant={toast.variant} />
            </span>

            <div className="app-toast-body">
              {toast.content ? (
                toast.content
              ) : (
                <>
                  <strong>{toast.title}</strong>

                  {toast.message ? (
                    <p>{toast.message}</p>
                  ) : null}
                </>
              )}
            </div>

            <button
              type="button"
              className="app-toast-close tm-toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              <Icons.X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within ToastProvider")
  return ctx
}
