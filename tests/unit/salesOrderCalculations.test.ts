import { describe, expect, it } from "vitest"
import {
  calculateDiscountAmount,
  calculateMaxDiscountAmount,
  calculateUnitMaxDiscountAmount,
  calculateLineTotal,
  getMaxLineTotal,
  parseLineDiscountOverride,
  parseLineTotalOverride,
} from "../../src/features/sales-order/utils/salesOrderCalculations"

describe("salesOrderCalculations - discount and amount calculations", () => {
  it("calculates applied discount amount correctly", () => {
    const line = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 2,
      Discount: 5,
    }
    // 12000 * 2 * 5 / 100 = 1200
    expect(calculateDiscountAmount(line)).toBe(1200)

    const zeroDiscountLine = {
      ...line,
      Discount: 0,
    }
    expect(calculateDiscountAmount(zeroDiscountLine)).toBe(0)
  })

  it("calculates max discount amount for line and returns null when not configured", () => {
    const unconfiguredLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 2,
      Discount: 5,
      MaxDiscount: null,
    }
    expect(calculateMaxDiscountAmount(unconfiguredLine)).toBeNull()

    const undefinedLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 2,
      Discount: 5,
      MaxDiscount: undefined,
    }
    expect(calculateMaxDiscountAmount(undefinedLine)).toBeNull()

    const configuredLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 3,
      Discount: 5,
      MaxDiscount: 10,
    }
    // 12000 * 3 * 10 / 100 = 3600
    expect(calculateMaxDiscountAmount(configuredLine)).toBe(3600)

    const zeroMaxDiscountLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 2,
      Discount: 0,
      MaxDiscount: 0,
    }
    expect(calculateMaxDiscountAmount(zeroMaxDiscountLine)).toBe(0)
  })

  it("calculates unit max discount amount correctly", () => {
    const configuredLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 4,
      Discount: 5,
      MaxDiscount: 10,
    }
    // Unit: 12000 * 10 / 100 = 1200
    expect(calculateUnitMaxDiscountAmount(configuredLine)).toBe(1200)

    const unconfiguredLine = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 4,
      Discount: 5,
      MaxDiscount: null,
    }
    expect(calculateUnitMaxDiscountAmount(unconfiguredLine)).toBeNull()
  })

  it("calculates line total and honors line total override", () => {
    const line = {
      Price: 10000,
      MRP_WithVAT: 12000,
      Qty: 2,
      Discount: 10,
    }
    // Max line total: 12000 * 2 * (1 - 0.10) = 21600
    expect(getMaxLineTotal(line)).toBe(21600)
    expect(calculateLineTotal(line)).toBe(21600)

    const overriddenLine = {
      ...line,
      LineTotal: 20000,
    }
    expect(calculateLineTotal(overriddenLine)).toBe(20000)

    // Cannot override higher than max line total
    expect(parseLineTotalOverride("25000", line)).toBeNull()
    expect(parseLineTotalOverride("20000", line)).toBe(20000)
    expect(parseLineTotalOverride("", line)).toBeNull()
  })

  it("validates line discount percentage override", () => {
    expect(parseLineDiscountOverride("")).toBeNull()
    expect(parseLineDiscountOverride("5.5")).toBe(5.5)
    expect(parseLineDiscountOverride("0")).toBe(0)
    expect(parseLineDiscountOverride("100")).toBe(100)
    expect(parseLineDiscountOverride("101")).toBeNull()
    expect(parseLineDiscountOverride("-5")).toBeNull()
    expect(parseLineDiscountOverride("abc")).toBeNull()
  })
})
