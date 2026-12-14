import { useCallback, useEffect, useMemo, useState } from "react"
import {
  DEFAULT_SPECIFICATION_FILTERS,
  filterInquirySpecifications,
  getSpecificationFilterOptions,
  isSpecificationFilteringActive,
  type InquirySpecificationItem,
  type SpecificationDeliveryFilter,
  type SpecificationFilterCriteria,
  type SpecificationStockFilter,
} from "../utils/inquirySpecificationFilter"

type UseSpecificationFiltersArgs<T extends InquirySpecificationItem> = {
  inquiryId: number
  isBattery: boolean
  items: T[]
}

/**
 * Manages client-side filtering state and derived totals for the Inquiry Specifications table.
 */
export function useSpecificationFilters<T extends InquirySpecificationItem>({
  inquiryId,
  isBattery,
  items,
}: UseSpecificationFiltersArgs<T>) {
  const [filters, setFilters] = useState<SpecificationFilterCriteria>(DEFAULT_SPECIFICATION_FILTERS)

  useEffect(() => {
    setFilters(DEFAULT_SPECIFICATION_FILTERS)
  }, [inquiryId, isBattery])

  const filterOptions = useMemo(
    () => getSpecificationFilterOptions(items, isBattery),
    [items, isBattery],
  )

  const filteredItems = useMemo(
    () => filterInquirySpecifications(items, isBattery, filters),
    [items, isBattery, filters],
  )

  const isFiltering = useMemo(() => isSpecificationFilteringActive(filters), [filters])

  const filteredTotals = useMemo(() => {
    const qty = filteredItems.reduce((sum, item) => sum + (Number(item.Qty) || 0), 0)
    const value = filteredItems.reduce(
      (sum, item) => sum + item.Price * item.Qty * (1 - item.Discount / 100),
      0,
    )
    return { qty, value }
  }, [filteredItems])

  const setSearchQuery = useCallback((searchQuery: string) => {
    setFilters((prev) => ({ ...prev, searchQuery }))
  }, [])

  const setBrand = useCallback((brand: string) => {
    setFilters((prev) => ({ ...prev, brand }))
  }, [])

  const setSecondaryValue = useCallback((secondaryValue: string) => {
    setFilters((prev) => ({ ...prev, secondaryValue }))
  }, [])

  const setDeliveryStatus = useCallback((deliveryStatus: SpecificationDeliveryFilter) => {
    setFilters((prev) => ({ ...prev, deliveryStatus }))
  }, [])

  const setStockStatus = useCallback((stockStatus: SpecificationStockFilter) => {
    setFilters((prev) => ({ ...prev, stockStatus }))
  }, [])

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_SPECIFICATION_FILTERS)
  }, [])

  return {
    filters,
    filterOptions,
    filteredItems,
    isFiltering,
    filteredTotals,
    setSearchQuery,
    setBrand,
    setSecondaryValue,
    setDeliveryStatus,
    setStockStatus,
    resetFilters,
  }
}
