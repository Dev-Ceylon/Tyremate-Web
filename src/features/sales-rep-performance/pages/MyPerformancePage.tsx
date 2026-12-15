"use client"
import React from "react"
import { useAuthContext } from "@/features/auth/hooks/AuthProvider"
import { SalesRepSelfGuard } from "../components/SalesRepSelfGuard"
import { RepScorecardView } from "../components/RepScorecardView"
import { isSalesRepUser } from "../utils/performanceFormatters"

function MyPerformanceContent() {
  const { user } = useAuthContext()
  const enabled = isSalesRepUser(user)
  return <RepScorecardView mode="self" enabled={enabled} />
}

export default function MyPerformancePage() {
  return (
    <SalesRepSelfGuard>
      <MyPerformanceContent />
    </SalesRepSelfGuard>
  )
}
