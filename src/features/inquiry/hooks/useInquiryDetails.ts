import { useCallback, useEffect, useState } from "react"
import { useParams } from "@/lib/router"
import type { InquiryRecord } from "../models/inquiry"
import { inquiryService } from "../services/inquiryService"
import { violationService } from "../../violations/services/violationService"
import type { ViolationGroup } from "../../violations/models/violation"

export function useInquiryDetails() {
  const { inquiryId } = useParams<{ inquiryId: string }>()
  const [inquiry, setInquiry] = useState<InquiryRecord | null>(null)
  const [violations, setViolations] = useState<ViolationGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchInquiryDetails = useCallback(async () => {
    if (!inquiryId) return

    setLoading(true)
    try {
      const idNum = Number(inquiryId)
      const [data, inquiryViolations] = await Promise.all([
        inquiryService.getInquiryById(idNum),
        violationService.getByInquiryId(idNum).catch(() => []),
      ])
      setInquiry(data)
      setViolations(Array.isArray(inquiryViolations) ? inquiryViolations : [])
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inquiry details")
    } finally {
      setLoading(false)
    }
  }, [inquiryId])

  useEffect(() => {
    void fetchInquiryDetails()
  }, [fetchInquiryDetails])

  return {
    inquiry,
    violations,
    loading,
    error,
    refresh: fetchInquiryDetails,
  }
}
