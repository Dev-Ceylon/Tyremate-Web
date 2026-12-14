import { describe, expect, it } from "vitest"
import type { SoDeliveryProgress } from "../../src/features/sales-order/models/delivery"
import { getSoDeliveryBadgeSummary } from "../../src/features/sales-order/components/details/DeliveryStatusBadge"

function buildProgress(
  overrides: Partial<SoDeliveryProgress["Totals"]> & { IsFullyDelivered?: boolean },
): SoDeliveryProgress {
  const { IsFullyDelivered = false, ...totals } = overrides
  return {
    SoID: 1,
    IsFullyDelivered,
    HasAnyDelivery: (totals.DeliveredQty ?? 0) > 0 || (totals.PendingDeliveryQty ?? 0) > 0,
    Totals: {
      OrderedQty: 4,
      DeliveredQty: 0,
      PendingDeliveryQty: 0,
      RemainingToCollect: 4,
      RemainingCollectable: 0,
      ToOrderQty: 0,
      ...totals,
    },
    Lines: [],
    Allocations: [],
  }
}

describe("getSoDeliveryBadgeSummary", () => {
  it("keeps compact single-line labels with secondary progress text", () => {
    const partialReady = getSoDeliveryBadgeSummary(
      buildProgress({ OrderedQty: 4, DeliveredQty: 2, RemainingCollectable: 2 }),
    )
    expect(partialReady).toMatchObject({
      label: "Partially Delivered",
      shortLabel: "Partial",
      tone: "arrived",
      subText: "2/4 · 2 ready",
    })

    const partialPending = getSoDeliveryBadgeSummary(
      buildProgress({ OrderedQty: 4, DeliveredQty: 1, PendingDeliveryQty: 2 }),
    )
    expect(partialPending).toMatchObject({
      label: "Partially Delivered",
      shortLabel: "Partial",
      tone: "arrived",
      subText: "1/4 · 2 pending",
    })

    const delivered = getSoDeliveryBadgeSummary(
      buildProgress({ OrderedQty: 4, DeliveredQty: 4, RemainingToCollect: 0, IsFullyDelivered: true }),
    )
    expect(delivered).toMatchObject({
      label: "Delivered",
      shortLabel: "Delivered",
      tone: "completed",
      subText: "4/4 units",
    })
  })
})
