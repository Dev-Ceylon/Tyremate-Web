"use client"
import dynamic from "next/dynamic"

export default dynamic(() => import("@/features/products/pages/ProductTypesPage"), { ssr: false })
