import type { InquiryRecord } from "../models/inquiry"

export type InquiryDeliveryState = "ready" | "not_ready" | "no_so"

export interface InquiryDeliveryReadiness {
  state: InquiryDeliveryState
  isReady: boolean
  hasSo: boolean
  deliveryCount: number
  pendingDeliveryCount: number
  completedDeliveryCount: number
  deliveredQty: number
  label: string
  shortLabel: string
  tone: "approved" | "pending" | "neutral"
  detailText: string
}

export function getInquiryDeliveryReadiness(
  inquiry: Pick<
    InquiryRecord,
    | "ConvertedSOID"
    | "LinkedSoCount"
    | "LinkedSOs"
    | "DeliveryCount"
    | "PendingDeliveryCount"
    | "CompletedDeliveryCount"
    | "DeliveredQty"
    | "IsReadyToDeliver"
  >,
): InquiryDeliveryReadiness {
  const linkedCount = Number(inquiry.LinkedSoCount ?? 0) || (inquiry.LinkedSOs?.length ?? 0)
  const hasSo = inquiry.ConvertedSOID != null || linkedCount > 0
  const deliveryCount = Number(inquiry.DeliveryCount ?? 0) || 0
  const pendingDeliveryCount = Number(inquiry.PendingDeliveryCount ?? 0) || 0
  const completedDeliveryCount = Number(inquiry.CompletedDeliveryCount ?? 0) || 0
  const deliveredQty = Number(inquiry.DeliveredQty ?? 0) || 0
  const isReady = Number(inquiry.IsReadyToDeliver) === 1 || deliveryCount > 0

  if (isReady) {
    const delLabel = `${deliveryCount} ${deliveryCount === 1 ? "delivery" : "deliveries"}`
    const qtyLabel = deliveredQty > 0 ? ` (${deliveredQty} ${deliveredQty === 1 ? "unit" : "units"})` : ""
    const statusDetail =
      pendingDeliveryCount > 0
        ? `${pendingDeliveryCount} pending completion${completedDeliveryCount > 0 ? ` · ${completedDeliveryCount} completed` : ""}${qtyLabel}`
        : completedDeliveryCount > 0
          ? `${delLabel} completed${qtyLabel}`
          : `${delLabel} created in SO${qtyLabel}`
    return {
      state: "ready",
      isReady: true,
      hasSo: true,
      deliveryCount,
      pendingDeliveryCount,
      completedDeliveryCount,
      deliveredQty,
      label: "Ready to Deliver",
      shortLabel: "Ready",
      tone: "approved",
      detailText: statusDetail,
    }
  }

  if (hasSo) {
    return {
      state: "not_ready",
      isReady: false,
      hasSo: true,
      deliveryCount: 0,
      pendingDeliveryCount: 0,
      completedDeliveryCount: 0,
      deliveredQty: 0,
      label: "Not Ready to Deliver",
      shortLabel: "Not Ready",
      tone: "pending",
      detailText: "No deliveries created in linked Sales Order yet",
    }
  }

  return {
    state: "no_so",
    isReady: false,
    hasSo: false,
    deliveryCount: 0,
    pendingDeliveryCount: 0,
    completedDeliveryCount: 0,
    deliveredQty: 0,
    label: "Not Ready to Deliver",
    shortLabel: "Not Ready",
    tone: "neutral",
    detailText: "Convert inquiry to Sales Order and record deliveries first",
  }
}
