import type { InquiryRecord } from "../models/inquiry"

export type InquiryDeliveryState = "ready" | "delivered" | "not_ready" | "no_so"

export interface InquiryDeliveryReadiness {
  state: InquiryDeliveryState
  isReady: boolean
  isDelivered: boolean
  hasSo: boolean
  orderedQty: number
  deliveryCount: number
  pendingDeliveryCount: number
  completedDeliveryCount: number
  deliveredQty: number
  completedDeliveredQty: number
  pendingDeliveryQty: number
  label: string
  shortLabel: string
  tone: "approved" | "completed" | "pending" | "neutral"
  detailText: string
}

/**
 * Derives whether an inquiry currently has deliveries ready for sales-rep completion,
 * has already completed all ordered deliveries, or is still waiting on SO deliveries.
 */
export function getInquiryDeliveryReadiness(
  inquiry: Pick<
    InquiryRecord,
    | "ConvertedSOID"
    | "LinkedSoCount"
    | "LinkedSOs"
    | "OrderedQty"
    | "DeliveryCount"
    | "PendingDeliveryCount"
    | "CompletedDeliveryCount"
    | "DeliveredQty"
    | "CompletedDeliveredQty"
    | "PendingDeliveryQty"
    | "IsReadyToDeliver"
    | "tyres"
    | "batteries"
  >,
): InquiryDeliveryReadiness {
  const linkedCount = Number(inquiry.LinkedSoCount ?? 0) || (inquiry.LinkedSOs?.length ?? 0)
  const deliveryCount = Number(inquiry.DeliveryCount ?? 0) || 0
  const hasSo = inquiry.ConvertedSOID != null || linkedCount > 0 || deliveryCount > 0
  const pendingDeliveryCount = Number(inquiry.PendingDeliveryCount ?? 0) || 0
  const completedDeliveryCount = Number(inquiry.CompletedDeliveryCount ?? 0) || 0
  const deliveredQty = Number(inquiry.DeliveredQty ?? 0) || 0
  const completedDeliveredQty =
    inquiry.CompletedDeliveredQty !== undefined
      ? Number(inquiry.CompletedDeliveredQty ?? 0) || 0
      : pendingDeliveryCount === 0
        ? deliveredQty
        : 0
  const pendingDeliveryQty =
    inquiry.PendingDeliveryQty !== undefined
      ? Number(inquiry.PendingDeliveryQty ?? 0) || 0
      : pendingDeliveryCount > 0 && completedDeliveryCount === 0
        ? deliveredQty
        : 0
  const itemsQty =
    (inquiry.tyres ?? []).reduce((sum, t) => sum + (Number(t.Qty) || 0), 0) +
    (inquiry.batteries ?? []).reduce((sum, b) => sum + (Number(b.Qty) || 0), 0)
  const orderedQty = Math.max(Number(inquiry.OrderedQty ?? 0) || 0, itemsQty)

  const hasPendingDispatch =
    pendingDeliveryCount > 0 ||
    (Number(inquiry.IsReadyToDeliver) === 1 && completedDeliveryCount === 0 && deliveryCount === 0)

  if (hasPendingDispatch) {
    const qtyReadyText =
      pendingDeliveryQty > 0
        ? ` (${pendingDeliveryQty} ${pendingDeliveryQty === 1 ? "unit" : "units"})`
        : ""
    const progressText =
      orderedQty > 0
        ? ` · ${completedDeliveredQty}/${orderedQty} delivered`
        : completedDeliveryCount > 0
          ? ` · ${completedDeliveryCount} completed`
          : ""
    return {
      state: "ready",
      isReady: true,
      isDelivered: false,
      hasSo: true,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty,
      label: "Ready to Deliver",
      shortLabel: "Ready",
      tone: "approved",
      detailText: `${pendingDeliveryCount} pending completion${qtyReadyText}${progressText}`,
    }
  }

  if (!hasSo) {
    return {
      state: "no_so",
      isReady: false,
      isDelivered: false,
      hasSo: false,
      orderedQty,
      deliveryCount: 0,
      pendingDeliveryCount: 0,
      completedDeliveryCount: 0,
      deliveredQty: 0,
      completedDeliveredQty: 0,
      pendingDeliveryQty: 0,
      label: "Not Ready to Deliver",
      shortLabel: "Not Ready",
      tone: "neutral",
      detailText: "Convert inquiry to Sales Order and record deliveries first",
    }
  }

  if (completedDeliveryCount > 0 && (orderedQty <= 0 || completedDeliveredQty >= orderedQty)) {
    const delText = `${completedDeliveryCount} ${completedDeliveryCount === 1 ? "delivery" : "deliveries"}`
    return {
      state: "delivered",
      isReady: false,
      isDelivered: true,
      hasSo: true,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount: 0,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty: 0,
      label: "All Delivered",
      shortLabel: "Delivered",
      tone: "completed",
      detailText:
        orderedQty > 0
          ? `All ${completedDeliveredQty}/${orderedQty} units delivered (${delText})`
          : `${delText} completed`,
    }
  }

  if (completedDeliveryCount > 0 && orderedQty > 0 && completedDeliveredQty < orderedQty) {
    const remainingQty = Math.max(0, orderedQty - completedDeliveredQty)
    return {
      state: "not_ready",
      isReady: false,
      isDelivered: false,
      hasSo: true,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount: 0,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty: 0,
      label: "Not Ready to Deliver",
      shortLabel: "Not Ready",
      tone: "pending",
      detailText: `${completedDeliveredQty}/${orderedQty} units delivered (${completedDeliveryCount} completed) — waiting for SO delivery for remaining ${remainingQty} ${remainingQty === 1 ? "unit" : "units"}`,
    }
  }

  return {
    state: "not_ready",
    isReady: false,
    isDelivered: false,
    hasSo: true,
    orderedQty,
    deliveryCount,
    pendingDeliveryCount: 0,
    completedDeliveryCount: 0,
    deliveredQty,
    completedDeliveredQty: 0,
    pendingDeliveryQty: 0,
    label: "Not Ready to Deliver",
    shortLabel: "Not Ready",
    tone: "pending",
    detailText: "No deliveries created in linked Sales Order yet",
  }
}
