import { useEffect, useRef } from "react"

/**
 * Listens for rapid USB barcode scanner input (keyboard wedge ending in Enter)
 * when focus is not inside a text input / textarea / select.
 */
export function useBarcodeWedge(onScan: (barcode: string) => void, enabled = true) {
  const bufferRef = useRef("")
  const lastKeyTimeRef = useRef(0)

  useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return

      const now = Date.now()
      if (now - lastKeyTimeRef.current > 120) {
        bufferRef.current = ""
      }
      lastKeyTimeRef.current = now

      if (e.key === "Enter") {
        const scanned = bufferRef.current.trim()
        bufferRef.current = ""
        if (scanned.length >= 3) {
          e.preventDefault()
          onScan(scanned)
        }
        return
      }

      if (e.key.length === 1) {
        bufferRef.current += e.key
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onScan, enabled])
}
