import type { InquiryBatteryRecord, InquiryTyreRecord } from "../models/inquiry"

export type InquirySpecificationItem = InquiryTyreRecord | InquiryBatteryRecord

export type SpecificationDeliveryFilter = "all" | "delivered" | "pending" | "remaining"
export type SpecificationStockFilter = "all" | "in_stock" | "to_order"

export interface SpecificationFilterCriteria {
  searchQuery: string
  brand: string
  secondaryValue: string
  deliveryStatus: SpecificationDeliveryFilter
  stockStatus: SpecificationStockFilter
}

export interface SpecificationFilterOptions {
  brands: string[]
  secondaryValues: string[]
}

export const DEFAULT_SPECIFICATION_FILTERS: SpecificationFilterCriteria = {
  searchQuery: "",
  brand: "all",
  secondaryValue: "all",
  deliveryStatus: "all",
  stockStatus: "all",
}

function normalizeLabel(value: unknown): string {
  return String(value ?? "").trim()
}

function getSecondaryAttribute(item: InquirySpecificationItem, isBattery: boolean): string {
  if (isBattery) {
    return normalizeLabel((item as InquiryBatteryRecord).Capacity)
  }
  return normalizeLabel((item as InquiryTyreRecord).Size)
}

function getSearchableText(item: InquirySpecificationItem, isBattery: boolean): string {
  if (isBattery) {
    const battery = item as InquiryBatteryRecord
    return [
      battery.Brand,
      battery.Model,
      battery.Capacity,
      battery.Voltage,
      battery.Application,
      battery.Technology,
      battery.PartNumber,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
  }

  const tyre = item as InquiryTyreRecord
  return [tyre.Brand, tyre.Size, tyre.Pattern].filter(Boolean).join(" ").toLowerCase()
}

/**
 * Extracts sorted unique brand and size/capacity filter choices from specification rows.
 */
export function getSpecificationFilterOptions(
  items: InquirySpecificationItem[],
  isBattery: boolean,
): SpecificationFilterOptions {
  const brandSet = new Set<string>()
  const secondarySet = new Set<string>()

  for (const item of items) {
    const brand = normalizeLabel(item.Brand)
    if (brand) brandSet.add(brand)

    const secondary = getSecondaryAttribute(item, isBattery)
    if (secondary) secondarySet.add(secondary)
  }

  return {
    brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
    secondaryValues: Array.from(secondarySet).sort((a, b) => a.localeCompare(b)),
  }
}

/**
 * Filters inquiry tyre or battery specifications by text query, brand, size/capacity,
 * delivery progress, and stock readiness.
 */
export function filterInquirySpecifications<T extends InquirySpecificationItem>(
  items: T[],
  isBattery: boolean,
  criteria: SpecificationFilterCriteria,
): T[] {
  const query = criteria.searchQuery.trim().toLowerCase()

  return items.filter((item) => {
    if (criteria.brand !== "all") {
      if (normalizeLabel(item.Brand) !== criteria.brand) return false
    }

    if (criteria.secondaryValue !== "all") {
      if (getSecondaryAttribute(item, isBattery) !== criteria.secondaryValue) return false
    }

    const orderedQty = Number(item.Qty ?? 0) || 0
    const deliveredQty = Number(item.DeliveredQty ?? 0) || 0
    const pendingDeliveryQty = Number(item.PendingDeliveryQty ?? 0) || 0
    const isFullyDelivered = orderedQty > 0 && deliveredQty >= orderedQty

    if (criteria.deliveryStatus === "delivered" && !isFullyDelivered) {
      return false
    }
    if (
      criteria.deliveryStatus === "pending" &&
      !(pendingDeliveryQty > 0 && !isFullyDelivered)
    ) {
      return false
    }
    if (criteria.deliveryStatus === "remaining" && isFullyDelivered) {
      return false
    }

    const toOrder = Number(item.NeedToOrderQty ?? 0) || 0
    if (criteria.stockStatus === "in_stock" && toOrder > 0) {
      return false
    }
    if (criteria.stockStatus === "to_order" && toOrder <= 0) {
      return false
    }

    if (query) {
      const searchable = getSearchableText(item, isBattery)
      if (!searchable.includes(query)) return false
    }

    return true
  })
}

/**
 * Returns true when any specification filter diverges from its default state.
 */
export function isSpecificationFilteringActive(criteria: SpecificationFilterCriteria): boolean {
  return (
    Boolean(criteria.searchQuery.trim()) ||
    criteria.brand !== "all" ||
    criteria.secondaryValue !== "all" ||
    criteria.deliveryStatus !== "all" ||
    criteria.stockStatus !== "all"
  )
}
