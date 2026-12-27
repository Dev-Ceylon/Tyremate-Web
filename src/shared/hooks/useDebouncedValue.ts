import { useEffect, useState } from "react"

/**
 * Returns a debounced copy of `value` after `delayMs` milliseconds (default 250ms).
 * Avoids scheduling a redundant timer when `value` already equals the debounced value,
 * and cleans up pending timers on unmount or input change.
 */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value)

  useEffect(() => {
    if (Object.is(value, debouncedValue)) {
      return
    }
    const timer = window.setTimeout(() => {
      setDebouncedValue(value)
    }, delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs, debouncedValue])

  return debouncedValue
}
