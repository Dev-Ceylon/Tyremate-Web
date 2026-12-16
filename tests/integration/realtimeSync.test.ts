import { createRequire } from "node:module"
import path from "node:path"
import Database from "better-sqlite3"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { LibsqlDriver } from "../../web/db/libsqlDriver"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"
import { startHranaServer, type RunningHrana } from "../helpers/hrana"
import { createSyncHttpTransport } from "../helpers/syncHttp"

const require = createRequire(import.meta.url)
const root = path.resolve(__dirname, "../..")

let hrana: RunningHrana
let http: ReturnType<typeof createSyncHttpTransport>

beforeAll(async () => {
  hrana = await startHranaServer("tok")
  http = createSyncHttpTransport()
})

afterAll(async () => {
  hrana?.stop()
  await http?.close()
})

describe("realtime sync watermarks and polling", () => {
  it("increments Inquiry, SO, PO, and cross-link watermarks via SQLite triggers", async () => {
    resetBackendModules()
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    const initial = await backend.invoke("realtime:getSyncState")
    expect(initial.inquiry.version).toBe(0)
    expect(initial.so.version).toBe(0)
    expect(initial.po.version).toBe(0)

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "RT-CUST-1",
      Name: "Realtime Test Customer",
      Contacts: [{ PhoneNumber: "0771234567", IsPrimary: 1 }],
      Emails: [],
      Addresses: [],
    })
    const tyre = await backend.invoke("tyres:create", {
      Brand: "Ceat",
      Size: "195/65R15",
      Pattern: "SecuraDrive",
      PurchasedPrice: 10000,
      ActualSellingPrice: 14000,
    })

    const inquiry = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Notes: "Need 4 tyres",
      Tyres: [{ TyreID: tyre.Id, Price: 14000, Discount: 0, Qty: 4 }],
    })

    const afterInquiry = await backend.invoke("realtime:getSyncState")
    expect(afterInquiry.inquiry.version).toBeGreaterThan(0)
    expect(afterInquiry.inquiry.lastEntityId).toBe(inquiry.InquiryID)
    expect(afterInquiry.so.version).toBe(0)
    expect(afterInquiry.po.version).toBe(0)

    const so = await backend.invoke("so:create", {
      Date: "2026-12-16",
      Category: "tyre",
      CustomerID: customer.CustomerID,
      Tyres: [{ TyreID: tyre.Id, Price: 14000, Discount: 0, Qty: 2, NeedToOrderQty: 2 }],
    })

    const afterSo = await backend.invoke("realtime:getSyncState")
    expect(afterSo.so.version).toBeGreaterThan(0)
    expect(afterSo.so.lastEntityId).toBe(so.SoID)

    await backend.invoke("inquirySo:link", inquiry.InquiryID, so.SoID)
    const afterLink = await backend.invoke("realtime:getSyncState")
    expect(afterLink.inquiry.version).toBeGreaterThan(afterInquiry.inquiry.version)
    expect(afterLink.so.version).toBeGreaterThan(afterSo.so.version)

    const po = await backend.invoke("po:create", {
      SoID: so.SoID,
      Category: "tyre",
      Date: "2026-12-16",
      Tyres: [{ TyreID: tyre.Id, Price: 10000, Discount: 0, Qty: 2 }],
    })
    const afterPo = await backend.invoke("realtime:getSyncState")
    expect(afterPo.po.version).toBeGreaterThan(0)
    expect(afterPo.po.lastEntityId).toBe(po.ID)
  })

  it("detects remote writes from another device and emits realtime:entities-changed", async () => {
    resetBackendModules()
    const driver = new LibsqlDriver({ url: hrana.url, authToken: "tok" }, http.transport)
    const clientB = await bootBackend(driver)
    await clientB.login()

    const realtimeSyncService = require(path.join(root, "backend/packages/services/realtimeSyncService"))
    realtimeSyncService.resetState()
    realtimeSyncService.start({ pollIntervalMs: 60000 })

    try {
      // Simulate Client A (another browser/device) inserting an Inquiry and linking an SO directly on the shared DB.
      const remoteDb = new Database(hrana.dbFile)
      const insertCustomer = remoteDb
        .prepare("INSERT INTO CustomerM (CustomerCode, Name) VALUES (?, ?)")
        .run("REMOTE-1", "Remote Buyer")
      const customerId = Number(insertCustomer.lastInsertRowid)

      const insertInquiry = remoteDb
        .prepare("INSERT INTO Inquiry (Category, CustomerID, Notes) VALUES ('tyre', ?, 'Remote inquiry')")
        .run(customerId)
      const inquiryId = Number(insertInquiry.lastInsertRowid)

      const poll1 = realtimeSyncService.pollNow()
      expect(poll1?.changed).toEqual(["inquiry"])

      const event1 = clientB.events.emitted.find((e) => e.channel === "realtime:entities-changed")
      expect(event1).toBeTruthy()
      expect((event1!.payload as { changed: string[] }).changed).toEqual(["inquiry"])

      const inquiries = await clientB.invoke("inquiries:getAll")
      expect(inquiries.some((i: { InquiryID: number }) => i.InquiryID === inquiryId)).toBe(true)

      // Now Client A creates an SO and links it to the Inquiry.
      clientB.events.emitted.length = 0
      const insertSo = remoteDb.prepare("INSERT INTO SO (Date, Category) VALUES ('2026-12-16', 'tyre')").run()
      const soId = Number(insertSo.lastInsertRowid)
      remoteDb.prepare("INSERT INTO InquirySO (InquiryID, SOID) VALUES (?, ?)").run(inquiryId, soId)
      remoteDb.close()

      // Visibility resume triggers an immediate catch-up poll.
      await clientB.invoke("realtime:setVisibility", { visible: false })
      await clientB.invoke("realtime:setVisibility", { visible: true })

      const event2 = clientB.events.emitted.find((e) => e.channel === "realtime:entities-changed")
      expect(event2).toBeTruthy()
      expect((event2!.payload as { changed: string[] }).changed).toEqual(["inquiry", "so"])
    } finally {
      realtimeSyncService.resetState()
    }
  })
})
