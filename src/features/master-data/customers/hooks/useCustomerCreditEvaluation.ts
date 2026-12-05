import { useCallback, useEffect, useRef, useState } from "react"
import { customerCreditService } from "../services/customerCreditService"
import type { CustomerCreditEvaluation } from "../models/customerCredit"

type UseCustomerCreditEvaluationParams = {
  customerId: number | "" | null | undefined
  orderTotal?: number
  upfrontPayment?: number
  enabled?: boolean
}

export function useCustomerCreditEvaluation({
  customerId,
  orderTotal = 0,
  upfrontPayment = 0,
  enabled = true,
}: UseCustomerCreditEvaluationParams) {
  const [evaluation, setEvaluation] = useState<CustomerCreditEvaluation | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestSeqRef = useRef(0)

  const parsedCustomerId =
    typeof customerId === "number" && Number.isInteger(customerId) && customerId > 0
      ? customerId
      : null

  const normalizedOrderTotal = Math.max(0, Math.round((Number(orderTotal) || 0) * 100) / 100)
  const normalizedUpfront = Math.max(0, Math.round((Number(upfrontPayment) || 0) * 100) / 100)

  const runEvaluation = useCallback(async () => {
    if (!enabled || !parsedCustomerId) {
      setEvaluation(null)
      setError(null)
      setLoading(false)
      return
    }

    const seq = ++requestSeqRef.current
    setLoading(true)
    setError(null)

    try {
      const result = await customerCreditService.evaluateOrder({
        customerId: parsedCustomerId,
        orderTotal: normalizedOrderTotal,
        upfrontPayment: normalizedUpfront,
      })
      if (seq === requestSeqRef.current) {
        setEvaluation(result)
      }
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to evaluate customer credit")
        setEvaluation(null)
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
      }
    }
  }, [enabled, parsedCustomerId, normalizedOrderTotal, normalizedUpfront])

  useEffect(() => {
    if (!enabled || !parsedCustomerId) {
      requestSeqRef.current += 1
      setEvaluation(null)
      setError(null)
      setLoading(false)
      return
    }

    const timer = setTimeout(() => {
      void runEvaluation()
    }, 120)

    return () => {
      clearTimeout(timer)
    }
  }, [enabled, parsedCustomerId, runEvaluation])

  return {
    evaluation,
    loading,
    error,
    refresh: runEvaluation,
  }
}
