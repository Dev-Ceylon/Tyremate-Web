import type { PreSaleRecord } from "../models/preSale"

export type PreSaleDeliveryState = "ready" | "delivered" | "not_ready" | "no_so"

export interface PreSaleDeliveryReadiness {
  state: PreSaleDeliveryState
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

export function getPreSaleDeliveryReadiness(
  preSale: Pick<
    PreSaleRecord,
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
    | "items"
  >,
): PreSaleDeliveryReadiness {
  const linkedCount = Number(preSale.LinkedSoCount ?? 0) || (preSale.LinkedSOs?.length ?? 0)
  const deliveryCount = Number(preSale.DeliveryCount ?? 0) || 0
  const hasSo = preSale.ConvertedSOID != null || linkedCount > 0 || deliveryCount > 0
  const pendingDeliveryCount = Number(preSale.PendingDeliveryCount ?? 0) || 0
  const completedDeliveryCount = Number(preSale.CompletedDeliveryCount ?? 0) || 0
  const deliveredQty = Number(preSale.DeliveredQty ?? 0) || 0
  const completedDeliveredQty =
    preSale.CompletedDeliveredQty !== undefined
      ? Number(preSale.CompletedDeliveredQty ?? 0) || 0
      : pendingDeliveryCount === 0
        ? deliveredQty
        : 0
  const pendingDeliveryQty =
    preSale.PendingDeliveryQty !== undefined
      ? Number(preSale.PendingDeliveryQty ?? 0) || 0
      : pendingDeliveryCount > 0 && completedDeliveryCount === 0
        ? deliveredQty
        : 0
  const itemsQty = (preSale.items ?? []).reduce((sum, item) => sum + (Number(item.Quantity) || 0), 0)
  const orderedQty = Math.max(Number(preSale.OrderedQty ?? 0) || 0, itemsQty)

  const hasPendingDispatch =
    pendingDeliveryCount > 0 ||
    (Number(preSale.IsReadyToDeliver) === 1 && completedDeliveryCount === 0 && deliveryCount === 0)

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
      hasSo,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty,
      label: `Ready to Deliver${qtyReadyText}`,
      shortLabel: "Ready to Deliver",
      tone: "approved",
      detailText: `${
        pendingDeliveryCount || 1
      } delivery ready for sales rep completion${qtyReadyText}${progressText}.`,
    }
  }

  const allOrderedDelivered =
    hasSo &&
    completedDeliveryCount > 0 &&
    (orderedQty <= 0 || completedDeliveredQty >= orderedQty)

  if (allOrderedDelivered) {
    return {
      state: "delivered",
      isReady: false,
      isDelivered: true,
      hasSo,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty,
      label:
        orderedQty > 0
          ? `Delivered (${completedDeliveredQty}/${orderedQty})`
          : "Delivered",
      shortLabel: "Delivered",
      tone: "completed",
      detailText:
        orderedQty > 0
          ? `All ${completedDeliveredQty}/${orderedQty} ordered units have been delivered.`
          : `${completedDeliveryCount} delivery completed.`,
    }
  }

  if (hasSo) {
    const partialText =
      completedDeliveredQty > 0 && orderedQty > 0
        ? ` (${completedDeliveredQty}/${orderedQty} delivered)`
        : ""
    return {
      state: "not_ready",
      isReady: false,
      isDelivered: false,
      hasSo: true,
      orderedQty,
      deliveryCount,
      pendingDeliveryCount,
      completedDeliveryCount,
      deliveredQty,
      completedDeliveredQty,
      pendingDeliveryQty,
      label: `Not Ready${partialText}`,
      shortLabel: "Not Ready",
      tone: "pending",
      detailText:
        completedDeliveredQty > 0 && orderedQty > 0
          ? `Partially delivered (${completedDeliveredQty}/${orderedQty} units). Awaiting next SO delivery.`
          : "Linked to a Sales Order, waiting for a delivery to be created.",
    }
  }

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
    label: "Not Ready (No SO)",
    shortLabel: "Not Ready",
    tone: "neutral",
    detailText: "No Sales Order linked yet.",
  }
}
