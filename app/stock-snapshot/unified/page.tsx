"use client"
import dynamic from "next/dynamic"

export default dynamic(() => import("@/features/stock-snapshot/pages/UnifiedStockSnapshotPage"), { ssr: false })
