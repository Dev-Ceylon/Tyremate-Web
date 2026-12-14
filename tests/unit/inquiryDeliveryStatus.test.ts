import { describe, expect, it } from "vitest"
import { getInquiryDeliveryReadiness } from "../../src/features/inquiry/utils/inquiryDeliveryStatus"

describe("getInquiryDeliveryReadiness", () => {
  it("returns no_so / Not Ready when no sales order is linked", () => {
    const res = getInquiryDeliveryReadiness({
      ConvertedSOID: null,
      LinkedSoCount: 0,
      OrderedQty: 4,
      DeliveryCount: 0,
      PendingDeliveryCount: 0,
      CompletedDeliveryCount: 0,
      DeliveredQty: 0,
      CompletedDeliveredQty: 0,
      PendingDeliveryQty: 0,
      IsReadyToDeliver: 0,
    })

    expect(res.state).toBe("no_so")
    expect(res.isReady).toBe(false)
    expect(res.isDelivered).toBe(false)
    expect(res.shortLabel).toBe("Not Ready")
    expect(res.tone).toBe("neutral")
  })

  it("returns not_ready when SO is linked but no deliveries exist yet", () => {
    const res = getInquiryDeliveryReadiness({
      ConvertedSOID: 12,
      LinkedSoCount: 1,
      OrderedQty: 4,
      DeliveryCount: 0,
      PendingDeliveryCount: 0,
      CompletedDeliveryCount: 0,
      DeliveredQty: 0,
      CompletedDeliveredQty: 0,
      PendingDeliveryQty: 0,
      IsReadyToDeliver: 0,
    })

    expect(res.state).toBe("not_ready")
    expect(res.isReady).toBe(false)
    expect(res.isDelivered).toBe(false)
    expect(res.shortLabel).toBe("Not Ready")
    expect(res.tone).toBe("pending")
  })

  it("returns ready when at least one SO delivery is pending rep completion", () => {
    const res = getInquiryDeliveryReadiness({
      ConvertedSOID: 12,
      LinkedSoCount: 1,
      OrderedQty: 4,
      DeliveryCount: 1,
      PendingDeliveryCount: 1,
      CompletedDeliveryCount: 0,
      DeliveredQty: 2,
      CompletedDeliveredQty: 0,
      PendingDeliveryQty: 2,
      IsReadyToDeliver: 1,
    })

    expect(res.state).toBe("ready")
    expect(res.isReady).toBe(true)
    expect(res.isDelivered).toBe(false)
    expect(res.shortLabel).toBe("Ready")
    expect(res.tone).toBe("approved")
    expect(res.detailText).toContain("1 pending completion")
  })

  it("returns not_ready (Not Ready) when a partial delivery is completed and remaining items have no SO delivery yet", () => {
    const res = getInquiryDeliveryReadiness({
      ConvertedSOID: 12,
      LinkedSoCount: 1,
      OrderedQty: 4,
      DeliveryCount: 1,
      PendingDeliveryCount: 0,
      CompletedDeliveryCount: 1,
      DeliveredQty: 2,
      CompletedDeliveredQty: 2,
      PendingDeliveryQty: 0,
      IsReadyToDeliver: 0,
    })

    expect(res.state).toBe("not_ready")
    expect(res.isReady).toBe(false)
    expect(res.isDelivered).toBe(false)
    expect(res.shortLabel).toBe("Not Ready")
    expect(res.label).toBe("Not Ready to Deliver")
    expect(res.tone).toBe("pending")
    expect(res.completedDeliveredQty).toBe(2)
    expect(res.orderedQty).toBe(4)
    expect(res.detailText).toContain("waiting for SO delivery for remaining 2 units")
  })

  it("returns delivered once all ordered units are completed", () => {
    const res = getInquiryDeliveryReadiness({
      ConvertedSOID: 12,
      LinkedSoCount: 1,
      OrderedQty: 4,
      DeliveryCount: 2,
      PendingDeliveryCount: 0,
      CompletedDeliveryCount: 2,
      DeliveredQty: 4,
      CompletedDeliveredQty: 4,
      PendingDeliveryQty: 0,
      IsReadyToDeliver: 0,
    })

    expect(res.state).toBe("delivered")
    expect(res.isReady).toBe(false)
    expect(res.isDelivered).toBe(true)
    expect(res.shortLabel).toBe("Delivered")
    expect(res.label).toBe("All Delivered")
    expect(res.tone).toBe("completed")
  })
})
