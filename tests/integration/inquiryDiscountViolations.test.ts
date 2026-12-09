import { beforeEach, describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import {
  bootBackend,
  createSqlJsDriver,
  resetBackendModules,
} from "../helpers/backend"

const drivers = [
  { name: "sql.js", boot: async () => bootBackend(await createSqlJsDriver()) },
  { name: "better-sqlite3", boot: async () => bootBackend({ native: new Database(":memory:") }) },
]

describe.each(drivers)("Inquiry Max Discount & Violation Detection ($name)", ({ boot }) => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("detects and logs ovmx violations for tyre inquiries exceeding DiscountOffered while allowing creation", async () => {
    const backend = await boot()
    await backend.login()

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-DISC-1",
      Name: "Lanka Fleet Movers",
      Phone: "+94771112233",
      Address: "12 Galle Road, Colombo",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Bridgestone",
      Size: "205/55R16",
      Pattern: "Turanza",
      PurchasedPrice: 25000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 32000,
      MRP_WithVAT: 37760,
      ActualSellingPrice: 34000,
    })

    // 1. Within max discount -> 0 violations
    const cleanInquiry = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-20",
      Notes: "Within policy discount",
      tyres: [
        {
          TyreID: tyre.Id,
          Price: 34000,
          Discount: 10,
          Qty: 4,
        },
      ],
    })
    expect(cleanInquiry.InquiryID).toBeDefined()
    expect(cleanInquiry.tyres[0].DiscountOffered).toBe(10)

    const cleanViolations = await backend.invoke("violations:getByInquiryId", cleanInquiry.InquiryID)
    expect(cleanViolations).toHaveLength(0)

    // 2. Exceeds max discount (15% > 10%) -> non-blocking creation + ovmx violation logged
    const overInquiry = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-22",
      Notes: "Special fleet discount requested",
      tyres: [
        {
          TyreID: tyre.Id,
          Price: 34000,
          Discount: 15,
          Qty: 2,
        },
      ],
    })
    expect(overInquiry.InquiryID).toBeDefined()

    const inquiryViolations = await backend.invoke("violations:getByInquiryId", overInquiry.InquiryID)
    expect(inquiryViolations).toHaveLength(1)

    const violation = inquiryViolations[0]
    expect(violation.SoID).toBeNull()
    expect(violation.InquiryID).toBe(overInquiry.InquiryID)
    expect(violation.InquiryItemID).toBe(overInquiry.tyres[0].ID)
    expect(violation.TyreID).toBe(tyre.Id)
    expect(violation.BatteryID).toBeNull()
    expect(violation.CustomerID).toBe(customer.CustomerID)
    expect(violation.ViolationTypeCode).toBe("ovmx")
    expect(violation.MaxDiscountAllowed).toBe(10)
    expect(violation.AppliedDiscount).toBe(15)
    expect(violation.DiscountExcess).toBe(5)
    expect(violation.Qty).toBe(2)
    expect(violation.Price).toBe(34000)
    expect(violation.IsApproved).toBe(0)
    expect(violation.ResponsibleUser).toBeTruthy()
    expect(violation.TyreBrand).toBe("Bridgestone")
    expect(violation.TyreSize).toBe("205/55R16")

    // Visible in global Deviations list & pending queue
    const allViolations = await backend.invoke("violations:getAll")
    expect(allViolations.some((v: any) => v.Id === violation.Id)).toBe(true)

    const pendingViolations = await backend.invoke("violations:getPending")
    expect(pendingViolations.some((v: any) => v.Id === violation.Id)).toBe(true)

    // 3. Updating inquiry lines within max discount clears pending ovmx violation
    await backend.invoke("inquiries:update", overInquiry.InquiryID, {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Notes: "Adjusted back to policy max",
      tyres: [
        {
          TyreID: tyre.Id,
          Price: 34000,
          Discount: 8,
          Qty: 2,
        },
      ],
    })

    const afterAdjust = await backend.invoke("violations:getByInquiryId", overInquiry.InquiryID)
    expect(afterAdjust).toHaveLength(0)

    // 4. Updating inquiry lines above max discount again logs updated violation and supports approval
    await backend.invoke("inquiries:update", overInquiry.InquiryID, {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Notes: "Manager approved 12.5%",
      tyres: [
        {
          TyreID: tyre.Id,
          Price: 34000,
          Discount: 12.5,
          Qty: 2,
        },
      ],
    })

    const reFlagged = await backend.invoke("violations:getByInquiryId", overInquiry.InquiryID)
    expect(reFlagged).toHaveLength(1)
    expect(reFlagged[0].AppliedDiscount).toBe(12.5)
    expect(reFlagged[0].DiscountExcess).toBe(2.5)

    const approved = await backend.invoke("violations:approve", reFlagged[0].Id, {
      ApproveNote: "Approved for repeat fleet buyer",
    })
    expect(approved.IsApproved).toBe(1)
    expect(approved.ApproveNote).toBe("Approved for repeat fleet buyer")
  })

  it("detects and logs ovmx violations for battery inquiries exceeding DiscountOffered", async () => {
    const backend = await boot()
    await backend.login()

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-BAT-DISC",
      Name: "Metro Auto Electricals",
      Phone: "+94774445566",
      Address: "45 Kandy Road, Kadawatha",
    })

    const battery = await backend.invoke("batteries:create", {
      Brand: "Amaron",
      Model: "PRO DIN74",
      Voltage: "12V",
      Capacity: "74Ah",
      Technology: "MF",
      Application: "Automotive",
      DiscountOffered: 8,
      MRP_WithVAT: 52000,
      ActualSellingPrice: 48000,
    })

    const batteryInquiry = await backend.invoke("inquiries:create", {
      Category: "battery",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-25",
      Notes: "Bulk battery quote",
      batteries: [
        {
          BatteryID: battery.Id,
          Price: 48000,
          Discount: 14,
          Qty: 3,
        },
      ],
    })
    expect(batteryInquiry.InquiryID).toBeDefined()
    expect(batteryInquiry.batteries[0].DiscountOffered).toBe(8)

    const violations = await backend.invoke("violations:getByInquiryId", batteryInquiry.InquiryID)
    expect(violations).toHaveLength(1)

    const v = violations[0]
    expect(v.SoID).toBeNull()
    expect(v.InquiryID).toBe(batteryInquiry.InquiryID)
    expect(v.InquiryItemID).toBe(batteryInquiry.batteries[0].ID)
    expect(v.TyreID).toBeNull()
    expect(v.BatteryID).toBe(battery.Id)
    expect(v.BatteryBrand).toBe("Amaron")
    expect(v.BatteryModel).toBe("PRO DIN74")
    expect(v.ViolationTypeCode).toBe("ovmx")
    expect(v.MaxDiscountAllowed).toBe(8)
    expect(v.AppliedDiscount).toBe(14)
    expect(v.DiscountExcess).toBe(6)

    // Verify reject deletes the violation cleanly
    await backend.invoke("violations:reject", v.Id, { rejectReason: "Not approved" })
    const remaining = await backend.invoke("violations:getByInquiryId", batteryInquiry.InquiryID)
    expect(remaining).toHaveLength(0)
  })
})
