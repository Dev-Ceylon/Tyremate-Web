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

  it("suppresses SO ovmx deviations when the linked inquiry deviation is Admin-approved, but still logs when unapproved or exceeded", async () => {
    const backend = await boot()
    await backend.login()

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-SO-SUPP",
      Name: "Ceylon Express Fleet",
      Phone: "+94778889900",
      Address: "100 Duplication Road, Colombo",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "215/60R17",
      Pattern: "Primacy",
      PurchasedPrice: 30000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 38000,
      MRP_WithVAT: 44840,
      ActualSellingPrice: 40000,
    })

    const battery = await backend.invoke("batteries:create", {
      Brand: "Exide",
      Model: "DIN80",
      Voltage: "12V",
      Capacity: "80Ah",
      Technology: "MF",
      Application: "Automotive",
      DiscountOffered: 8,
      MRP_WithVAT: 55000,
      ActualSellingPrice: 50000,
    })

    // --- 1. Unapproved Tyre Inquiry deviation -> creating SO MUST still record ovmx on SO ---
    const unapprovedTyreInq = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-20",
      Notes: "Pending discount approval",
      tyres: [{ TyreID: tyre.Id, Price: 40000, Discount: 15, Qty: 2 }],
    })
    const unapprovedInqViolations = await backend.invoke("violations:getByInquiryId", unapprovedTyreInq.InquiryID)
    expect(unapprovedInqViolations).toHaveLength(1)
    expect(unapprovedInqViolations[0].IsApproved).toBe(0)

    const soFromUnapproved = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-10",
      Category: "tyre",
      InquiryID: unapprovedTyreInq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 40000,
          MRP_WithVAT: 44840,
          Discount: 15,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 2,
          TakeNowQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    const soUnapprovedViolations = await backend.invoke("violations:getBySoId", soFromUnapproved.so.SoID)
    expect(soUnapprovedViolations).toHaveLength(1)
    expect(soUnapprovedViolations[0].ViolationTypeCode).toBe("ovmx")
    expect(soUnapprovedViolations[0].AppliedDiscount).toBe(15)

    // --- 2. Admin-approved Tyre Inquiry deviation (15% approved) -> SO at 15% creates ZERO deviations ---
    await backend.invoke("violations:approve", unapprovedInqViolations[0].Id, {
      ApproveNote: "Admin approved 15% for fleet order",
    })

    const fetchedApprovedInq = await backend.invoke("inquiries:getById", unapprovedTyreInq.InquiryID)
    expect(fetchedApprovedInq.ApprovedViolations).toHaveLength(1)
    expect(fetchedApprovedInq.ApprovedViolations[0].AppliedDiscount).toBe(15)

    const soFromApproved = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-10",
      Category: "tyre",
      InquiryID: unapprovedTyreInq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 40000,
          MRP_WithVAT: 44840,
          Discount: 15,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 2,
          TakeNowQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    const soApprovedViolations = await backend.invoke("violations:getBySoId", soFromApproved.so.SoID)
    expect(soApprovedViolations).toHaveLength(0)

    // --- 3. Raising SO discount ABOVE Admin-approved 15% (to 18%) -> MUST record new ovmx deviation ---
    const soExceededApproved = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-10",
      Category: "tyre",
      InquiryID: unapprovedTyreInq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 40000,
          MRP_WithVAT: 44840,
          Discount: 18,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 2,
          TakeNowQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    const soExceededViolations = await backend.invoke("violations:getBySoId", soExceededApproved.so.SoID)
    expect(soExceededViolations).toHaveLength(1)
    expect(soExceededViolations[0].ViolationTypeCode).toBe("ovmx")
    expect(soExceededViolations[0].AppliedDiscount).toBe(18)
    expect(soExceededViolations[0].DiscountExcess).toBe(8)

    // --- 4. Battery Inquiry: unapproved vs approved -> exact same parity ---
    const batInq = await backend.invoke("inquiries:create", {
      Category: "battery",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-22",
      Notes: "Battery fleet discount",
      batteries: [{ BatteryID: battery.Id, Price: 50000, Discount: 14, Qty: 2 }],
    })
    const batInqViolations = await backend.invoke("violations:getByInquiryId", batInq.InquiryID)
    expect(batInqViolations).toHaveLength(1)

    // Before approval -> Battery SO logs ovmx
    const batSoPending = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-10",
      Category: "battery",
      InquiryID: batInq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          BatteryID: battery.Id,
          Price: 50000,
          MRP_WithVAT: 55000,
          Discount: 14,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 2,
          TakeNowQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    const batSoPendingViolations = await backend.invoke("violations:getBySoId", batSoPending.so.SoID)
    expect(batSoPendingViolations).toHaveLength(1)
    expect(batSoPendingViolations[0].BatteryID).toBe(battery.Id)
    expect(batSoPendingViolations[0].AppliedDiscount).toBe(14)

    // After Admin approval -> Battery SO at 14% logs ZERO deviations
    await backend.invoke("violations:approve", batInqViolations[0].Id, {
      ApproveNote: "Approved 14% battery discount",
    })
    const batSoApproved = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-10",
      Category: "battery",
      InquiryID: batInq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          BatteryID: battery.Id,
          Price: 50000,
          MRP_WithVAT: 55000,
          Discount: 14,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 2,
          TakeNowQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    const batSoApprovedViolations = await backend.invoke("violations:getBySoId", batSoApproved.so.SoID)
    expect(batSoApprovedViolations).toHaveLength(0)
  })

  it("creates SO from Inquiry with zero initial deliveries or payments when TakeNowQty is omitted, then allows delivery from SO Details", async () => {
    const backend = await boot()
    await backend.login()

    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-INQ-DEL1",
      BranchName: "Delivery Test Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType = locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]
    const location = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-INQ-DEL1",
      LocationName: "Tyre Showroom",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 50,
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-DEL1",
      Name: "Lanka Deliveries Ltd",
      Phone: "+94775551122",
      Address: "50 Union Place, Colombo",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Dunlop",
      Size: "195/65R15",
      Pattern: "Enasave",
      PurchasedPrice: 20000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 26000,
      MRP_WithVAT: 30680,
      ActualSellingPrice: 28000,
    })

    await backend.invoke("storageManagers:create", {
      TyreId: tyre.Id,
      LocationID: location.Id,
      Qty: 10,
      DOT: "1225",
    })

    const inq = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-25",
      Notes: "Convert to SO without immediate delivery",
      tyres: [{ TyreID: tyre.Id, Price: 28000, Discount: 5, Qty: 3 }],
    })

    // Newly created inquiry without linked SO -> Not Ready to Deliver
    const initialInqDetail = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(initialInqDetail.IsReadyToDeliver).toBe(0)
    expect(initialInqDetail.DeliveryCount).toBe(0)
    expect(initialInqDetail.DeliveredQty).toBe(0)
    expect(initialInqDetail.LinkedSoCount).toBe(0)

    const initialAll = await backend.invoke("inquiries:getAll")
    const initialListRow = initialAll.find((row: any) => row.InquiryID === inq.InquiryID)
    expect(initialListRow?.IsReadyToDeliver).toBe(0)
    expect(initialListRow?.DeliveryCount).toBe(0)
    expect(initialListRow?.LinkedSoCount).toBe(0)

    // Convert inquiry without explicit TakeNowQty or Payment -> reserves stock, creates NO delivery or payment
    const soResult = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-13",
      Category: "tyre",
      InquiryID: inq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 28000,
          MRP_WithVAT: 30680,
          Discount: 5,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 3 }],
          NeedToOrderQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })

    expect(soResult.so.SoID).toBeDefined()
    expect(soResult.delivery).toBeNull()

    const deliveriesBefore = await backend.invoke("so:getDeliveries", soResult.so.SoID)
    expect(deliveriesBefore).toHaveLength(0)

    const soDetail = await backend.invoke("so:getById", soResult.so.SoID)
    expect(soDetail.Payments ?? []).toHaveLength(0)

    const progressBefore = await backend.invoke("so:getDeliveryProgress", soResult.so.SoID)
    expect(progressBefore.Totals.DeliveredQty).toBe(0)
    expect(progressBefore.Totals.RemainingCollectable).toBe(3)
    expect(progressBefore.Allocations).toHaveLength(1)
    expect(progressBefore.Allocations[0].Qty).toBe(3)

    // Linked SO created without deliveries -> Inquiry and LinkedSOs still Not Ready to Deliver
    const beforeDelInqDetail = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(beforeDelInqDetail.IsReadyToDeliver).toBe(0)
    expect(beforeDelInqDetail.DeliveryCount).toBe(0)
    expect(beforeDelInqDetail.DeliveredQty).toBe(0)
    expect(beforeDelInqDetail.LinkedSoCount).toBe(1)
    expect(beforeDelInqDetail.LinkedSOs?.[0]?.IsReadyToDeliver).toBe(0)
    expect(beforeDelInqDetail.LinkedSOs?.[0]?.DeliveryCount).toBe(0)

    const beforeDelLinked = await backend.invoke("inquirySo:getByInquiryId", inq.InquiryID)
    expect(beforeDelLinked).toHaveLength(1)
    expect(beforeDelLinked[0].IsReadyToDeliver).toBe(0)
    expect(beforeDelLinked[0].DeliveryCount).toBe(0)

    // Record delivery later from SO Details page
    const recorded = await backend.invoke("so:recordDelivery", soResult.so.SoID, {
      DeliveryDate: "2026-12-14",
      Lines: [
        {
          SoTyreStorageAllocationID: progressBefore.Allocations[0].AllocationID,
          Qty: 2,
        },
      ],
    })
    expect(recorded.ID).toBeDefined()
    // For inquiry-linked SOs, delivery status remains pending (not delivered) until completed by sales rep
    expect(recorded.Progress.Totals.DeliveredQty).toBe(0)
    expect(recorded.Progress.Totals.PendingDeliveryQty).toBe(2)
    expect(recorded.Progress.Totals.RemainingToCollect).toBe(3)
    expect(recorded.Progress.Totals.RemainingCollectable).toBe(1)
    expect(recorded.Progress.IsFullyDelivered).toBe(false)

    const deliveriesAfter = await backend.invoke("so:getDeliveries", soResult.so.SoID)
    expect(deliveriesAfter).toHaveLength(1)
    // Linked inquiry SO deliveries start incomplete (IsCompleted = 0) until the sales rep completes them
    expect(deliveriesAfter[0].IsCompleted).toBe(0)
    expect(recorded.IsCompleted).toBe(0)

    // After delivery is created in linked SO -> Inquiry and LinkedSOs become Ready to Deliver, pending completion
    const afterDelInqDetail = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(afterDelInqDetail.IsReadyToDeliver).toBe(1)
    expect(afterDelInqDetail.DeliveryCount).toBe(1)
    expect(afterDelInqDetail.PendingDeliveryCount).toBe(1)
    expect(afterDelInqDetail.CompletedDeliveryCount).toBe(0)
    expect(afterDelInqDetail.DeliveredQty).toBe(2)
    expect(afterDelInqDetail.LinkedSoCount).toBe(1)
    expect(afterDelInqDetail.LinkedDeliveries).toHaveLength(1)
    expect(afterDelInqDetail.LinkedDeliveries?.[0]?.IsCompleted).toBe(0)
    expect(afterDelInqDetail.tyres?.[0]?.DeliveredQty).toBe(0)
    expect(afterDelInqDetail.tyres?.[0]?.PendingDeliveryQty).toBe(2)
    expect(afterDelInqDetail.LinkedSOs?.[0]?.IsReadyToDeliver).toBe(1)
    expect(afterDelInqDetail.LinkedSOs?.[0]?.DeliveryCount).toBe(1)
    expect(afterDelInqDetail.LinkedSOs?.[0]?.PendingDeliveryCount).toBe(1)
    expect(afterDelInqDetail.LinkedSOs?.[0]?.CompletedDeliveryCount).toBe(0)
    expect(afterDelInqDetail.LinkedSOs?.[0]?.DeliveredQty).toBe(2)

    const afterDelAll = await backend.invoke("inquiries:getAll")
    const afterDelListRow = afterDelAll.find((row: any) => row.InquiryID === inq.InquiryID)
    expect(afterDelListRow?.IsReadyToDeliver).toBe(1)
    expect(afterDelListRow?.DeliveryCount).toBe(1)
    expect(afterDelListRow?.PendingDeliveryCount).toBe(1)
    expect(afterDelListRow?.CompletedDeliveryCount).toBe(0)
    expect(afterDelListRow?.DeliveredQty).toBe(2)
    expect(afterDelListRow?.LinkedSoCount).toBe(1)

    const afterDelLinked = await backend.invoke("inquirySo:getByInquiryId", inq.InquiryID)
    expect(afterDelLinked).toHaveLength(1)
    expect(afterDelLinked[0].IsReadyToDeliver).toBe(1)
    expect(afterDelLinked[0].DeliveryCount).toBe(1)
    expect(afterDelLinked[0].PendingDeliveryCount).toBe(1)
    expect(afterDelLinked[0].CompletedDeliveryCount).toBe(0)
    expect(afterDelLinked[0].DeliveredQty).toBe(2)

    // Sales rep marks the delivery complete from the Inquiry Details page
    await backend.login("salesrep", "1234")
    const repInqView = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(repInqView.LinkedDeliveries).toHaveLength(1)
    expect(repInqView.LinkedDeliveries[0].IsCompleted).toBe(0)

    const completionResult = await backend.invoke("inquiries:completeDelivery", inq.InquiryID, recorded.ID)
    expect(completionResult.delivery.IsCompleted).toBe(1)
    expect(completionResult.delivery.CompletedByName).toBe("Sales Representative")
    expect(completionResult.delivery.CompletedAt).toBeTruthy()
    expect(completionResult.inquiry.PendingDeliveryCount).toBe(0)
    expect(completionResult.inquiry.CompletedDeliveryCount).toBe(1)
    expect(completionResult.inquiry.LinkedDeliveries[0].IsCompleted).toBe(1)
    expect(completionResult.inquiry.tyres[0].DeliveredQty).toBe(2)
    expect(completionResult.inquiry.tyres[0].PendingDeliveryQty).toBe(0)

    await backend.login()
    const deliveriesCompleted = await backend.invoke("so:getDeliveries", soResult.so.SoID)
    expect(deliveriesCompleted[0].IsCompleted).toBe(1)

    const progressAfterComplete = await backend.invoke("so:getDeliveryProgress", soResult.so.SoID)
    expect(progressAfterComplete.Totals.DeliveredQty).toBe(2)
    expect(progressAfterComplete.Totals.PendingDeliveryQty).toBe(0)
    expect(progressAfterComplete.Totals.RemainingToCollect).toBe(1)
    expect(progressAfterComplete.Totals.RemainingCollectable).toBe(1)
    expect(progressAfterComplete.IsFullyDelivered).toBe(false)

    const finalInqListRow = (await backend.invoke("inquiries:getAll")).find(
      (row: any) => row.InquiryID === inq.InquiryID,
    )
    expect(finalInqListRow?.OrderedQty).toBe(3)
    expect(finalInqListRow?.PendingDeliveryCount).toBe(0)
    expect(finalInqListRow?.CompletedDeliveryCount).toBe(1)
    expect(finalInqListRow?.CompletedDeliveredQty).toBe(2)
    expect(finalInqListRow?.PendingDeliveryQty).toBe(0)
    // Remaining 1 unit has no SO delivery created yet -> must NOT be marked Ready to Deliver
    expect(finalInqListRow?.IsReadyToDeliver).toBe(0)

    const partialDetail = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(partialDetail.OrderedQty).toBe(3)
    expect(partialDetail.CompletedDeliveredQty).toBe(2)
    expect(partialDetail.PendingDeliveryQty).toBe(0)
    expect(partialDetail.IsReadyToDeliver).toBe(0)

    // Still partial (2/3 delivered): SO and Inquiry cannot be marked completed yet
    await expect(backend.invoke("so:complete", soResult.so.SoID)).rejects.toThrow(
      /must be delivered and completed/i,
    )
    expect((await backend.invoke("inquiries:getById", inq.InquiryID)).IsCompleted).toBe(0)

    // Deliver remaining 1 unit -> Delivery #2 starts incomplete (IsCompleted = 0)
    const secondDelivery = await backend.invoke("so:recordDelivery", soResult.so.SoID, {
      DeliveryDate: "2026-12-15",
      Lines: [
        {
          SoTyreStorageAllocationID: progressBefore.Allocations[0].AllocationID,
          Qty: 1,
        },
      ],
    })
    expect(secondDelivery.IsCompleted).toBe(0)
    expect(secondDelivery.Progress.IsFullyDelivered).toBe(false)

    // Once admin creates Delivery #2 for the remaining unit -> Inquiry is Ready to Deliver again
    const readyAgainRow = (await backend.invoke("inquiries:getAll")).find(
      (row: any) => row.InquiryID === inq.InquiryID,
    )
    expect(readyAgainRow?.PendingDeliveryCount).toBe(1)
    expect(readyAgainRow?.PendingDeliveryQty).toBe(1)
    expect(readyAgainRow?.CompletedDeliveredQty).toBe(2)
    expect(readyAgainRow?.IsReadyToDeliver).toBe(1)

    // Still cannot complete SO while Delivery #2 is pending sales rep completion
    await expect(backend.invoke("so:complete", soResult.so.SoID)).rejects.toThrow(
      /must be delivered and completed/i,
    )

    // Sales rep completes Delivery #2 -> all 3 units are delivered & completed,
    // BUT payment is still unsettled, so SO and Inquiry MUST remain incomplete (IsCompleted = 0)
    await backend.login("salesrep", "1234")
    const completion2 = await backend.invoke("inquiries:completeDelivery", inq.InquiryID, secondDelivery.ID)
    expect(completion2.autoCompleted).toBe(false)
    await backend.login()

    const fullProgress = await backend.invoke("so:getDeliveryProgress", soResult.so.SoID)
    expect(fullProgress.IsFullyDelivered).toBe(true)
    expect(fullProgress.Totals.DeliveredQty).toBe(3)
    expect((await backend.invoke("so:getById", soResult.so.SoID)).IsCompleted).toBe(0)
    const inqBeforePayment = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(inqBeforePayment.IsCompleted).toBe(0)
    expect(inqBeforePayment.IsReadyToDeliver).toBe(0)
    expect(inqBeforePayment.OrderedQty).toBe(3)
    expect(inqBeforePayment.CompletedDeliveredQty).toBe(3)
    expect(inqBeforePayment.tyres?.[0]?.DeliveredQty).toBe(3)
    expect(inqBeforePayment.tyres?.[0]?.PendingDeliveryQty).toBe(0)

    // Settling the payment now auto-completes both SO and Inquiry because all products are delivered
    const paymentRes = await backend.invoke("so:makeAPayment", soResult.so.SoID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 79800,
        BalanceToReturn: 0,
      },
    })
    expect(paymentRes.isPaymentCompleted).toBe(1)
    expect((await backend.invoke("so:getById", soResult.so.SoID)).IsCompleted).toBe(1)
    expect((await backend.invoke("inquiries:getById", inq.InquiryID)).IsCompleted).toBe(1)

    // Case 2: Payment is settled FIRST, then sales rep completes all deliveries -> auto-completes on last delivery
    const inqPaidFirst = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-26",
      Notes: "Paid before delivery completion",
      tyres: [{ TyreID: tyre.Id, Price: 28000, Discount: 0, Qty: 2 }],
    })
    const soPaidFirst = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-15",
      Category: "tyre",
      InquiryID: inqPaidFirst.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 28000,
          MRP_WithVAT: 30680,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    // Settle full payment (2 x 28,000 = 56,000) before deliveries -> must NOT complete yet
    await backend.invoke("so:makeAPayment", soPaidFirst.so.SoID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 56000,
        BalanceToReturn: 0,
      },
    })
    expect((await backend.invoke("so:getById", soPaidFirst.so.SoID)).IsPaymentCompleted).toBe(1)
    expect((await backend.invoke("so:getById", soPaidFirst.so.SoID)).IsCompleted).toBe(0)
    expect((await backend.invoke("inquiries:getById", inqPaidFirst.InquiryID)).IsCompleted).toBe(0)

    const progPaid = await backend.invoke("so:getDeliveryProgress", soPaidFirst.so.SoID)
    const delAll = await backend.invoke("so:recordDelivery", soPaidFirst.so.SoID, {
      DeliveryDate: "2026-12-15",
      Lines: [{ SoTyreStorageAllocationID: progPaid.Allocations[0].AllocationID, Qty: 2 }],
    })
    // Delivery recorded (IsCompleted = 0) -> still not completed until sales rep completes it
    expect((await backend.invoke("so:getById", soPaidFirst.so.SoID)).IsCompleted).toBe(0)
    expect((await backend.invoke("inquiries:getById", inqPaidFirst.InquiryID)).IsCompleted).toBe(0)

    await backend.login("salesrep", "1234")
    const paidAutoComplete = await backend.invoke("inquiries:completeDelivery", inqPaidFirst.InquiryID, delAll.ID)
    expect(paidAutoComplete.autoCompleted).toBe(true)
    expect(paidAutoComplete.inquiry.IsCompleted).toBe(1)
    await backend.login()
    expect((await backend.invoke("so:getById", soPaidFirst.so.SoID)).IsCompleted).toBe(1)

    // Standalone SO (no linked inquiry) still marks created deliveries completed immediately
    const standaloneSo = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-14",
      Category: "tyre",
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 28000,
          MRP_WithVAT: 30680,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 1 }],
          NeedToOrderQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })
    expect(standaloneSo.delivery).toBeTruthy()
    expect(standaloneSo.delivery.IsCompleted).toBe(1)
  })
})
