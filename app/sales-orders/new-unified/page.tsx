"use client"
import dynamic from "next/dynamic"

export default dynamic(() => import("@/features/sales-order/pages/UnifiedSalesOrderCreatePage"), { ssr: false })
