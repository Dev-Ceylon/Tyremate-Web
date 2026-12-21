import { describe, expect, it } from "vitest"
import { createRequire } from "module"

const require = createRequire(import.meta.url)
const {
  validateProductTypePayload,
  validateProductPayload,
  buildProductSearchText,
} = require("../../backend/packages/validation/productValidation")

describe("productValidation", () => {
  it("normalizes and validates a custom product type with attribute schema", () => {
    const result = validateProductTypePayload({
      code: "lubricant",
      name: "Engine Lubricant",
      defaultUnit: "Liters",
      trackStock: true,
      trackBatch: true,
      attributeSchema: [
        { key: "viscosity", label: "Viscosity", type: "select", required: true, searchable: true, options: ["5W-30", "10W-40"] },
        { key: "volumeLiters", label: "Volume (L)", type: "number", required: true, searchable: false },
      ],
    })

    expect(result.Code).toBe("LUBRICANT")
    expect(result.Name).toBe("Engine Lubricant")
    expect(result.TrackStock).toBe(1)
    expect(result.TrackBatch).toBe(1)
    expect(result.AttributeSchema).toHaveLength(2)
    expect(result.AttributeSchema[0].options).toEqual(["5W-30", "10W-40"])
  })

  it("rejects duplicate attribute keys, select without options, and system code edits", () => {
    expect(() =>
      validateProductTypePayload({
        code: "OIL",
        name: "Oil",
        attributeSchema: [
          { key: "grade", label: "Grade", type: "text", required: false },
          { key: "grade", label: "Grade 2", type: "text", required: false },
        ],
      }),
    ).toThrow(/Duplicate attribute key/)

    expect(() =>
      validateProductTypePayload({
        code: "OIL",
        name: "Oil",
        attributeSchema: [{ key: "grade", label: "Grade", type: "select", required: false, options: [] }],
      }),
    ).toThrow(/at least one option/)

    expect(() =>
      validateProductTypePayload(
        { code: "TYRE_CUSTOM", name: "Tyre" },
        { isUpdate: true, existing: { Code: "TYRE", Name: "Tyre", IsSystem: 1 } },
      ),
    ).toThrow(/cannot be changed/)
  })

  it("validates product attributes against product type schema and builds SearchText", () => {
    const productType = {
      Id: 3,
      Code: "LUBRICANT",
      Name: "Lubricant",
      DefaultUnit: "Liters",
      AttributeSchema: [
        { key: "viscosity", label: "Viscosity", type: "select", required: true, searchable: true, options: ["5W-30", "10W-40"] },
        { key: "volumeLiters", label: "Volume", type: "number", required: true, searchable: false },
      ],
    }

    const valid = validateProductPayload(
      {
        productTypeId: 3,
        code: "lub-001",
        name: "Synthetic Oil",
        brand: "Mobil",
        model: "Super 3000",
        unitPrice: 4500,
        costPrice: 3600,
        maxDiscountPercent: 10,
        attributes: { viscosity: "5W-30", volumeLiters: "4" },
      },
      productType,
    )

    expect(valid.Code).toBe("LUB-001")
    expect(valid.Attributes.volumeLiters).toBe(4)
    expect(valid.SearchText).toContain("lub-001")
    expect(valid.SearchText).toContain("5w-30")

    expect(() =>
      validateProductPayload(
        {
          productTypeId: 3,
          code: "LUB-002",
          name: "Bad Oil",
          attributes: { viscosity: "99W-99", volumeLiters: 4 },
        },
        productType,
      ),
    ).toThrow(/must be one of/)

    expect(() =>
      validateProductPayload(
        {
          productTypeId: 3,
          code: "LUB-003",
          name: "Bad Discount",
          maxDiscountPercent: 120,
          attributes: { viscosity: "5W-30", volumeLiters: 4 },
        },
        productType,
      ),
    ).toThrow(/cannot exceed 100/)

    expect(
      buildProductSearchText(
        { Code: "X1", Name: "Filter", Brand: "Bosch", Attributes: { size: "M20" } },
        [{ key: "size", searchable: true }],
      ),
    ).toBe("x1 filter bosch m20")
  })
})
