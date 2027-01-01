import { describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver } from "../helpers/backend"
import {
  SUPPLIER_TYPE_CODES,
  SUPPLIER_TYPE_METADATA,
  SUPPLIER_TYPE_OPTIONS,
  getSupplierTypeName,
  getSupplierTypeBadgeClass,
} from "../../src/shared/constants/supplierTypeConstants"
import { formatBatteryLabel } from "../../src/shared/battery/models/batteryDisplay"

describe("SupplierTypeM and Supplier Types", () => {
  it("seeds SupplierTypeM and handles suppliers with types end-to-end", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    // 1. Verify SupplierTypeM lookup table contains seeded data
    const types = await backend.invoke("suppliers:getTypes")
    expect(types).toHaveLength(4)
    expect(types.map((t: any) => t.TypeCode)).toEqual(
      expect.arrayContaining(["tyr", "bat", "cns", "gen"])
    )

    const tyreType = types.find((t: any) => t.TypeCode === SUPPLIER_TYPE_CODES.TYRES)
    const batteryType = types.find((t: any) => t.TypeCode === SUPPLIER_TYPE_CODES.BATTERIES)
    expect(tyreType.TypeName).toBe("Tyres")
    expect(batteryType.TypeName).toBe("Batteries")

    // Create a sample battery to assign
    const sampleBattery = await backend.invoke("batteries:create", {
      Brand: "Lucas",
      Model: "LU-12XL2.5L-C",
      Capacity: "2.5Ah",
      Voltage: "12V",
      Application: "Motorcycle",
      PurchasedPrice: 3500,
      ActualSellingPrice: 4800,
    })
    expect(sampleBattery.Id).toBeDefined()

    // 2. Verify creating a supplier with Battery type and assigning batteries
    const batterySupplierPayload = {
      SupplierCode: "SUP-BAT01",
      Name: "Apex Battery Distributors Ltd",
      TinNo: "9988776655",
      VatNo: "VAT-99887766",
      SupplierTypeCode: SUPPLIER_TYPE_CODES.BATTERIES,
      Contacts: [{ PhoneNumber: "0771234567", IsPrimary: 1 }],
      Emails: [{ EmailAddress: "orders@apexbattery.lk", IsPrimary: 1 }],
      Addresses: [
        {
          AddressType: "Warehouse",
          AddressLine1: "123 Battery Street",
          City: "Colombo",
          IsPrimary: 1,
        },
      ],
      Tyres: [],
      Batteries: [{ BatteryID: sampleBattery.Id, Price: 4200 }],
    }

    const createdSupplier = await backend.invoke("suppliers:create", batterySupplierPayload)
    expect(createdSupplier.SupplierID).toBeDefined()
    expect(createdSupplier.Name).toBe("Apex Battery Distributors Ltd")
    expect(createdSupplier.SupplierTypeID).toBe(batteryType.Id)
    expect(createdSupplier.SupplierTypeCode).toBe("bat")
    expect(createdSupplier.SupplierTypeName).toBe("Batteries")
    expect(createdSupplier.Batteries).toHaveLength(1)
    expect(createdSupplier.Batteries[0].BatteryID).toBe(sampleBattery.Id)
    expect(createdSupplier.Batteries[0].Price).toBe(4200)

    // 3. Verify getSupplierById retrieves type fields and assigned batteries
    const fetchedSupplier = await backend.invoke("suppliers:getById", createdSupplier.SupplierID)
    expect(fetchedSupplier.SupplierID).toBe(createdSupplier.SupplierID)
    expect(fetchedSupplier.SupplierTypeID).toBe(batteryType.Id)
    expect(fetchedSupplier.SupplierTypeCode).toBe("bat")
    expect(fetchedSupplier.SupplierTypeName).toBe("Batteries")
    expect(fetchedSupplier.Batteries).toHaveLength(1)
    expect(fetchedSupplier.Batteries[0].BatteryID).toBe(sampleBattery.Id)

    // 4. Verify updateSupplier updates the type (switch from Batteries to Tyres)
    const updatePayload = {
      ...fetchedSupplier,
      SupplierTypeCode: SUPPLIER_TYPE_CODES.TYRES,
      Batteries: [],
    }
    const updatedSupplier = await backend.invoke(
      "suppliers:update",
      createdSupplier.SupplierID,
      updatePayload
    )
    expect(updatedSupplier.SupplierTypeID).toBe(tyreType.Id)
    expect(updatedSupplier.SupplierTypeCode).toBe("tyr")
    expect(updatedSupplier.SupplierTypeName).toBe("Tyres")
    expect(updatedSupplier.Batteries).toHaveLength(0)

    // 5. Verify suppliers:getAll includes type fields
    const allSuppliers = await backend.invoke("suppliers:getAll")
    const found = allSuppliers.find((s: any) => s.SupplierID === createdSupplier.SupplierID)
    expect(found).toBeDefined()
    expect(found.SupplierTypeCode).toBe("tyr")
    expect(found.SupplierTypeName).toBe("Tyres")
    expect(found.ProductTypeCode).toBe("TYRE")

    // 6. Verify frontend constants helpers work correctly
    expect(getSupplierTypeName(SUPPLIER_TYPE_CODES.BATTERIES)).toBe("Batteries")
    expect(getSupplierTypeName(SUPPLIER_TYPE_CODES.TYRES)).toBe("Tyres")
    expect(getSupplierTypeBadgeClass(SUPPLIER_TYPE_CODES.BATTERIES)).toBe("status-badge type-badge-batteries")
    expect(SUPPLIER_TYPE_OPTIONS).toHaveLength(4)

    // 7. Verify formatBatteryLabel helper
    const formatted = formatBatteryLabel(sampleBattery, { preset: "full", showId: true })
    expect(formatted).toContain(sampleBattery.Brand)
    expect(formatted).toContain(sampleBattery.Model)
    expect(formatted).toContain(`[#${sampleBattery.Id}]`)

    // 8. Verify custom Unified ProductTypeM + ProductSupplier assignment on supplier
    const customPt = await backend.invoke("productTypes:create", {
      Code: "LUBRICANT",
      Name: "Lubricant",
      Description: "Engine oils and lubricants",
      DefaultUnit: "Ltr",
    })
    const customProduct = await backend.invoke("products:create", {
      ProductTypeId: customPt.Id,
      Code: "OIL-10W40",
      Name: "Castrol 10W-40 4L",
      Brand: "Castrol",
      CostPrice: 6500,
      SellingPrice: 8200,
    })
    const customSupplier = await backend.invoke("suppliers:create", {
      Name: "Lanka Lube Distributors",
      ProductTypeId: customPt.Id,
      Products: [{ ProductId: customProduct.Id, LastCostPrice: 6400, IsPreferred: true }],
    })
    expect(customSupplier.ProductTypeId).toBe(customPt.Id)
    expect(customSupplier.ProductTypeCode).toBe("LUBRICANT")
    expect(customSupplier.ProductTypeName).toBe("Lubricant")
    expect(customSupplier.Products).toHaveLength(1)
    expect(customSupplier.Products[0].ProductId).toBe(customProduct.Id)
    expect(customSupplier.Products[0].LastCostPrice).toBe(6400)
    expect(customSupplier.Products[0].IsPreferred).toBe(true)

    const byPt = await backend.invoke("suppliers:getByProductType", customPt.Id)
    expect(byPt.map((s: any) => s.SupplierID)).toContain(customSupplier.SupplierID)

    const planText = (
      backend.db.prepare("EXPLAIN QUERY PLAN SELECT SupplierID FROM SupplierM WHERE ProductTypeId = ?").all(customPt.Id) as Array<{
        detail?: string
      }>
    )
      .map((r) => r.detail || "")
      .join(" | ")
    expect(planText).toMatch(/idx_supplier_product_type/)
  })
})
