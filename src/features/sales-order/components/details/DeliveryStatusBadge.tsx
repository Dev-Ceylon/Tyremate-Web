import type { SoDeliveryProgress } from "../../models/delivery"
import { StatusBadge } from "../../../../shared/ui/StatusBadge"

type StatusTone = "approved" | "rejected" | "pending" | "completed" | "arrived" | "neutral"

export interface SoDeliveryBadgeSummary {
  label: string
  shortLabel: string
  tone: StatusTone
  subText?: string
  detailText: string
}

/**
 * Derives a compact pill label plus muted sub-detail from sales order delivery progress.
 */
export function getSoDeliveryBadgeSummary(
  progress?: SoDeliveryProgress | null,
): SoDeliveryBadgeSummary | null {
  if (!progress) return null

  const orderedQty = Number(progress.Totals.OrderedQty ?? 0) || 0
  const deliveredQty = Number(progress.Totals.DeliveredQty ?? 0) || 0
  const pendingQty = Number(progress.Totals.PendingDeliveryQty ?? 0) || 0
  const remainingCollectable = Number(progress.Totals.RemainingCollectable ?? 0) || 0

  if (progress.IsFullyDelivered) {
    return {
      label: "Delivered",
      shortLabel: "Delivered",
      tone: "completed",
      subText: orderedQty > 0 ? `${deliveredQty}/${orderedQty} units` : undefined,
      detailText: orderedQty > 0 ? `All ${deliveredQty}/${orderedQty} units delivered` : "All items delivered",
    }
  }

  if (pendingQty > 0 && deliveredQty > 0) {
    const progressLabel = orderedQty > 0 ? `${deliveredQty}/${orderedQty}` : `${deliveredQty} done`
    return {
      label: "Partially Delivered",
      shortLabel: "Partial",
      tone: "arrived",
      subText: `${progressLabel} · ${pendingQty} pending`,
      detailText: `${progressLabel} units delivered · ${pendingQty} pending completion`,
    }
  }

  if (pendingQty > 0) {
    return {
      label: "Pending Completion",
      shortLabel: "Pending",
      tone: "pending",
      subText: orderedQty > 0 ? `${pendingQty}/${orderedQty} awaiting rep` : `${pendingQty} pending`,
      detailText: `${pendingQty} unit${pendingQty === 1 ? "" : "s"} awaiting sales-rep completion`,
    }
  }

  if (deliveredQty > 0 && remainingCollectable > 0) {
    const progressLabel = orderedQty > 0 ? `${deliveredQty}/${orderedQty}` : `${deliveredQty} done`
    return {
      label: "Partially Delivered",
      shortLabel: "Partial",
      tone: "arrived",
      subText: `${progressLabel} · ${remainingCollectable} ready`,
      detailText: `${progressLabel} units delivered · ${remainingCollectable} ready to collect`,
    }
  }

  if (deliveredQty > 0) {
    return {
      label: "Partially Delivered",
      shortLabel: "Partial",
      tone: "arrived",
      subText: orderedQty > 0 ? `${deliveredQty}/${orderedQty} units` : undefined,
      detailText: `${orderedQty > 0 ? `${deliveredQty}/${orderedQty}` : deliveredQty} units delivered`,
    }
  }

  if (remainingCollectable > 0) {
    return {
      label: "Ready to Collect",
      shortLabel: "Ready",
      tone: "arrived",
      subText: orderedQty > 0 ? `${remainingCollectable}/${orderedQty} ready` : `${remainingCollectable} ready`,
      detailText: `${remainingCollectable} unit${remainingCollectable === 1 ? "" : "s"} ready to collect`,
    }
  }

  return {
    label: "Not Delivered",
    shortLabel: "Not Delivered",
    tone: "pending",
    subText: orderedQty > 0 ? `0/${orderedQty} units` : undefined,
    detailText: "No deliveries recorded yet",
  }
}

type DeliveryStatusBadgeProps = {
  progress?: SoDeliveryProgress | null
  variant?: "inline" | "table"
}

/**
 * Summarises the collection state of a sales order as a compact status pill
 * with optional progress metadata beneath or beside it.
 */
export function DeliveryStatusBadge({
  progress,
  variant = "inline",
}: DeliveryStatusBadgeProps) {
  const summary = getSoDeliveryBadgeSummary(progress)
  if (!summary) return null

  if (variant === "table") {
    return (
      <div className="delivery-readiness-stack" title={summary.detailText}>
        <StatusBadge label={summary.shortLabel} tone={summary.tone} />
        {summary.subText ? (
          <span className="delivery-readiness-sub">{summary.subText}</span>
        ) : null}
      </div>
    )
  }

  return (
    <div className="delivery-readiness-inline" title={summary.detailText}>
      <StatusBadge label={summary.label} tone={summary.tone} />
      {summary.subText ? (
        <span className="delivery-readiness-sub">{summary.subText}</span>
      ) : null}
    </div>
  )
}
