"use client"
import dynamic from "next/dynamic"

export default dynamic(() => import("@/features/pre-sale/pages/PreSaleDetailsPage"), { ssr: false })
