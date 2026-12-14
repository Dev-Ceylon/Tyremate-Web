import { describe, expect, it } from "vitest"
import type { InquiryBatteryRecord, InquiryTyreRecord } from "../../src/features/inquiry/models/inquiry"
import {
  DEFAULT_SPECIFICATION_FILTERS,
  filterInquirySpecifications,
  getSpecificationFilterOptions,
  isSpecificationFilteringActive,
} from "../../src/features/inquiry/utils/inquirySpecificationFilter"

const SAMPLE_TYRES: InquiryTyreRecord[] = [
  {
    ID: 1,
    InquiryID: 10,
    TyreID: 101,
    Brand: "Michelin",
    Size: "205/55R16",
    Pattern: "Primacy 4",
    Price: 32000,
    Discount: 5,
    Qty: 4,
    AvailableQuantity: 10,
    NeedToOrderQty: 0,
    DeliveredQty: 4,
    PendingDeliveryQty: 0,
  },
  {
    ID: 2,
    InquiryID: 10,
    TyreID: 102,
    Brand: "Bridgestone",
    Size: "215/60R17",
    Pattern: "Turanza T005",
    Price: 38000,
    Discount: 0,
    Qty: 4,
    AvailableQuantity: 2,
    NeedToOrderQty: 2,
    DeliveredQty: 1,
    PendingDeliveryQty: 2,
  },
  {
    ID: 3,
    InquiryID: 10,
    TyreID: 103,
    Brand: "Michelin",
    Size: "195/65R15",
    Pattern: "Energy XM2+",
    Price: 24500,
    Discount: 2,
    Qty: 2,
    AvailableQuantity: 0,
    NeedToOrderQty: 2,
    DeliveredQty: 0,
    PendingDeliveryQty: 0,
  },
]

const SAMPLE_BATTERIES: InquiryBatteryRecord[] = [
  {
    ID: 11,
    InquiryID: 20,
    BatteryID: 201,
    Brand: "Amaron",
    Model: "Pro",
    Capacity: "65Ah",
    Voltage: "12V",
    PartNumber: "AM-65",
    Price: 29000,
    Discount: 0,
    Qty: 2,
    AvailableQuantity: 4,
    NeedToOrderQty: 0,
    DeliveredQty: 2,
    PendingDeliveryQty: 0,
  },
  {
    ID: 12,
    InquiryID: 20,
    BatteryID: 202,
    Brand: "Exide",
    Model: "Matrix",
    Capacity: "75Ah",
    Voltage: "12V",
    PartNumber: "EX-MTX-75",
    Price: 34000,
    Discount: 5,
    Qty: 3,
    AvailableQuantity: 1,
    NeedToOrderQty: 2,
    DeliveredQty: 0,
    PendingDeliveryQty: 1,
  },
]

describe("inquirySpecificationFilter", () => {
  it("extracts sorted unique brand and size/capacity filter options", () => {
    expect(getSpecificationFilterOptions(SAMPLE_TYRES, false)).toEqual({
      brands: ["Bridgestone", "Michelin"],
      secondaryValues: ["195/65R15", "205/55R16", "215/60R17"],
    })

    expect(getSpecificationFilterOptions(SAMPLE_BATTERIES, true)).toEqual({
      brands: ["Amaron", "Exide"],
      secondaryValues: ["65Ah", "75Ah"],
    })
  })

  it("filters tyres by search query across brand, size, and pattern", () => {
    const byPattern = filterInquirySpecifications(SAMPLE_TYRES, false, {
      ...DEFAULT_SPECIFICATION_FILTERS,
      searchQuery: "primacy",
    })
    expect(byPattern.map((item) => item.ID)).toEqual([1])

    const bySize = filterInquirySpecifications(SAMPLE_TYRES, false, {
      ...DEFAULT_SPECIFICATION_FILTERS,
      searchQuery: "215/60",
    })
    expect(bySize.map((item) => item.ID)).toEqual([2])
  })

  it("filters tyres by brand, size, delivery status, and stock readiness", () => {
    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        brand: "Michelin",
      }).map((item) => item.ID),
    ).toEqual([1, 3])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        secondaryValue: "195/65R15",
      }).map((item) => item.ID),
    ).toEqual([3])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        deliveryStatus: "delivered",
      }).map((item) => item.ID),
    ).toEqual([1])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        deliveryStatus: "pending",
      }).map((item) => item.ID),
    ).toEqual([2])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        deliveryStatus: "remaining",
      }).map((item) => item.ID),
    ).toEqual([2, 3])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        stockStatus: "in_stock",
      }).map((item) => item.ID),
    ).toEqual([1])

    expect(
      filterInquirySpecifications(SAMPLE_TYRES, false, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        stockStatus: "to_order",
      }).map((item) => item.ID),
    ).toEqual([2, 3])
  })

  it("filters battery specifications uniformly", () => {
    expect(
      filterInquirySpecifications(SAMPLE_BATTERIES, true, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        searchQuery: "ex-mtx-75",
      }).map((item) => item.ID),
    ).toEqual([12])

    expect(
      filterInquirySpecifications(SAMPLE_BATTERIES, true, {
        ...DEFAULT_SPECIFICATION_FILTERS,
        secondaryValue: "65Ah",
      }).map((item) => item.ID),
    ).toEqual([11])
  })

  it("tracks whether any specification filter is active", () => {
    expect(isSpecificationFilteringActive(DEFAULT_SPECIFICATION_FILTERS)).toBe(false)
    expect(
      isSpecificationFilteringActive({
        ...DEFAULT_SPECIFICATION_FILTERS,
        searchQuery: "  ",
      }),
    ).toBe(false)
    expect(
      isSpecificationFilteringActive({
        ...DEFAULT_SPECIFICATION_FILTERS,
        brand: "Michelin",
      }),
    ).toBe(true)
    expect(
      isSpecificationFilteringActive({
        ...DEFAULT_SPECIFICATION_FILTERS,
        deliveryStatus: "pending",
      }),
    ).toBe(true)
  })
})
