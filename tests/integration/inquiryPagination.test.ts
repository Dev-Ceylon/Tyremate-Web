import { describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("inquiries:getPaged", () => {
  it("paginates, filters, counts categories, hydrates walk-in customers, and handles edge args", async () => {
    resetBackendModules()
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: true })

    const customers = await backend.invoke("customers:getAll")
    const customer = customers[0]
    const tyres = await backend.invoke("tyres:getAll")
    const tyre = tyres[0]
    const batteries = await backend.invoke("batteries:getAll")
    const battery = batteries[0]

    // Create 3 tyre inquiries (1 registered, 1 walk-in, 1 converted+completed) + 1 battery inquiry
    const inq1 = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Notes: "Alpha fleet order",
      tyres: [{ TyreID: tyre.Id, Price: 15000, Discount: 0, Qty: 2 }],
    })

    const inq2 = await backend.invoke("inquiries:create", {
      Category: "tyre",
      WalkinCustomer: {
        CustomerName: "Walkin Pagination Buyer",
        CustomerPhone: "0779998888",
        CustomerAddress: "Galle Road",
      },
      Notes: "Walkin special request",
      tyres: [{ TyreID: tyre.Id, Price: 15000, Discount: 0, Qty: 1 }],
    })

    const inq3 = await backend.invoke("inquiries:create", {
      Category: "battery",
      CustomerID: customer.CustomerID,
      Notes: "Battery inquiry one",
      batteries: [{ BatteryID: battery.Id, Price: 12000, Discount: 0, Qty: 1 }],
    })

    const so = await backend.invoke("so:create", {
      Date: "2026-12-20",
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Tyres: [{ TyreID: tyre.Id, Price: 15000, Discount: 0, Qty: 2, NeedToOrderQty: 2 }],
    })
    await backend.invoke("inquirySo:link", inq1.InquiryID, so.SoID)
    await backend.invoke("inquiries:update", inq1.InquiryID, { ConvertedSOID: so.SoID, IsCompleted: 1 })

    // 1. Page 1 & Page 2 with limit=2 (ordered by InquiryID DESC)
    const page1 = await backend.invoke("inquiries:getPaged", { page: 1, limit: 2 })
    expect(page1.items).toHaveLength(2)
    expect(page1.totalCount).toBe(3)
    expect(page1.totalPages).toBe(2)
    expect(page1.page).toBe(1)
    expect(page1.limit).toBe(2)
    expect(page1.offset).toBe(0)
    expect(page1.categoryCounts).toEqual({ all: 3, tyre: 2, battery: 1, unified: 0 })
    expect(page1.items[0].InquiryID).toBe(inq3.InquiryID)
    expect(page1.items[1].InquiryID).toBe(inq2.InquiryID)

    // Walk-in customer is hydrated via SQL JOIN
    expect(page1.items[1].Customer?.IsWalkinCustomer).toBe(true)
    expect(page1.items[1].Customer?.CustomerName).toBe("Walkin Pagination Buyer")

    const page2 = await backend.invoke("inquiries:getPaged", { page: 2, limit: 2 })
    expect(page2.items).toHaveLength(1)
    expect(page2.items[0].InquiryID).toBe(inq1.InquiryID)

    // 2. Category filter
    const onlyBattery = await backend.invoke("inquiries:getPaged", { category: "battery" })
    expect(onlyBattery.totalCount).toBe(1)
    expect(onlyBattery.items[0].InquiryID).toBe(inq3.InquiryID)
    expect(onlyBattery.categoryCounts).toEqual({ all: 3, tyre: 2, battery: 1, unified: 0 })

    // 3. Conversion & Status filters
    const converted = await backend.invoke("inquiries:getPaged", { conversion: "converted", status: "completed" })
    expect(converted.totalCount).toBe(1)
    expect(converted.items[0].InquiryID).toBe(inq1.InquiryID)

    const unconverted = await backend.invoke("inquiries:getPaged", { conversion: "unconverted", status: "pending" })
    expect(unconverted.totalCount).toBe(2)

    // 4. Delivery readiness filter (inq1 has SO with no deliveries -> not_ready)
    const notReady = await backend.invoke("inquiries:getPaged", { delivery: "not_ready" })
    expect(notReady.totalCount).toBe(3)
    const ready = await backend.invoke("inquiries:getPaged", { delivery: "ready" })
    expect(ready.totalCount).toBe(0)

    // 5. Search filter (walk-in name + tyre brand)
    const searchWalkin = await backend.invoke("inquiries:getPaged", { search: "Walkin Pagination" })
    expect(searchWalkin.totalCount).toBe(1)
    expect(searchWalkin.items[0].InquiryID).toBe(inq2.InquiryID)

    const searchTyreBrand = await backend.invoke("inquiries:getPaged", { search: tyre.Brand })
    expect(searchTyreBrand.totalCount).toBeGreaterThanOrEqual(2)

    // 6. Edge args (undefined, non-object, capped limit)
    const defaultCall = await backend.invoke("inquiries:getPaged")
    expect(defaultCall.limit).toBe(25)
    expect(defaultCall.totalCount).toBe(3)

    const nonObjectCall = await backend.invoke("inquiries:getPaged", 1)
    expect(nonObjectCall.limit).toBe(25)

    const cappedLimit = await backend.invoke("inquiries:getPaged", { limit: 9999 })
    expect(cappedLimit.limit).toBe(500)
  })
})
