import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Pre Sale Feature ($name)", ({ getTarget }) => {
  it("isolates Pre Sales from Inquiries, logs OVMAX violations, attaches advance payments, converts to SO with SalesRep handover, and tracks Sales Targets", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login()
    await backend.invoke("admin:seedSampleData", { includeStock: true })

    // Create a SalesRep user and assign a monthly target
    const repUser = await backend.invoke("admin:createUser", {
      username: "presale_rep",
      password: "Password123!",
      displayName: "PreSale Rep",
      roleIds: [4], // SalesRep role
    })

    const now = new Date()
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    await backend.invoke("salesTarget:create", {
      SalesRepID: repUser.id,
      PeriodType: "monthly",
      TargetAmount: 100000,
      TargetQty: 10,
      Category: "all",
    })

    const customers = await backend.invoke("customers:getAll")
    const customer = customers[0]
    const typesRes = await backend.invoke("productTypes:list", { page: 1, limit: 50 })
    const tyreType = typesRes.items.find((t: any) => t.Code === "TYRE")
    const tyreProd = (await backend.invoke("products:getPaged", { productTypeId: tyreType.Id, page: 1, limit: 1 })).items[0]

    // Login as SalesRep to verify RBAC presale.* permissions and SalesRepID attribution
    await backend.login("presale_rep", "Password123!")

    // Create an Inquiry first to verify separate table isolation
    const inquiry = await backend.invoke("inquiries:create", {
      CustomerID: customer.CustomerID,
      Notes: "Standard inquiry",
      items: [{ ProductId: tyreProd.Id, Quantity: 1, UnitPrice: 20000, DiscountPercent: 0 }],
    })

    // Create a Pre Sale with an over-max discount (15% > maxDiscountPercent)
    const preSale = await backend.invoke("preSales:create", {
      CustomerID: customer.CustomerID,
      Notes: "Pre sale order",
      items: [{ ProductId: tyreProd.Id, Quantity: 2, UnitPrice: 25000, DiscountPercent: 15 }],
    })
    expect(preSale.PreSaleID).toBeGreaterThan(0)

    // Verify dedicated PreSale table is used and Inquiry table is untouched
    const inquiryRows = backend.db.prepare("SELECT * FROM Inquiry").all()
    const preSaleRows = backend.db.prepare("SELECT * FROM PreSale").all()
    expect(inquiryRows).toHaveLength(1)
    expect(inquiryRows[0].InquiryID).toBe(inquiry.InquiryID)
    expect(preSaleRows).toHaveLength(1)
    expect(preSaleRows[0].PreSaleID).toBe(preSale.PreSaleID)

    // Verify list isolation
    const preSaleList = await backend.invoke("preSales:getPaged", { page: 1, limit: 20 })
    expect(preSaleList.totalCount).toBe(1)
    expect(preSaleList.items[0].PreSaleID).toBe(preSale.PreSaleID)

    const inquiryList = await backend.invoke("inquiries:getPaged", { page: 1, limit: 20 })
    expect(inquiryList.totalCount).toBe(1)
    expect(inquiryList.items[0].InquiryID).toBe(inquiry.InquiryID)

    // Verify OVMAX violation logged with PreSaleID (and InquiryID is null)
    const violations = backend.db
      .prepare("SELECT * FROM SOPolicyViolation WHERE PreSaleID = ?")
      .all(preSale.PreSaleID)
    expect(violations).toHaveLength(1)
    expect(violations[0].InquiryID).toBeNull()
    expect(violations[0].AppliedDiscount).toBe(15)

    // Verify Sales Target pending pipeline includes both the Inquiry (20000) and Pre Sale (42500)
    const repTargetsBefore = await backend.invoke("salesTarget:getMyActiveTargets")
    expect(Number(repTargetsBefore.monthly.PendingInquiryAmount)).toBe(62500)

    // Record advance cash payment on the Pre Sale
    await backend.login()
    const payRes = await backend.invoke("preSales:makePayment", preSale.PreSaleID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 10000,
        BalanceToReturn: 0,
      },
    })
    expect(payRes.success).toBe(true)

    // Convert Pre Sale to Sales Order as Admin -> SalesRepID must stay repUser.id
    const convLines = await backend.invoke("preSaleSo:getConversionLines", preSale.PreSaleID)
    expect(convLines).toHaveLength(1)

    const so = await backend.invoke("so:create", {
      CustomerID: customer.CustomerID,
      PreSaleID: preSale.PreSaleID,
      Category: "unified",
      items: convLines.map((l: any) => ({
        ProductId: l.ProductId,
        Quantity: l.Quantity,
        UnitPrice: l.UnitPrice,
        DiscountPercent: l.DiscountPercent,
      })),
    })
    expect(so.SalesRepID).toBe(repUser.id)

    const linkedRecords = await backend.invoke("preSaleSo:getBySoId", so.SoID)
    expect(linkedRecords).toHaveLength(1)
    expect(linkedRecords[0].PreSaleID).toBe(preSale.PreSaleID)
    expect(linkedRecords[0].RecordType).toBe("presale")

    // Record delivery -> must start IsCompleted = 0 because SO is linked to a Pre Sale
    const delivery = await backend.invoke("so:recordDelivery", so.SoID, {
      DeliveryDate: `${monthKey}-15`,
      Lines: [{ SOItemId: so.items[0].Id, Qty: 2 }],
    })
    expect(delivery.IsCompleted).toBe(0)

    // Settle remaining balance (42500 - 10000 = 32500)
    await backend.invoke("preSales:makeDeliveryPayment", preSale.PreSaleID, delivery.ID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 32500,
        BalanceToReturn: 0,
      },
    })

    // Complete delivery as SalesRep -> auto-completes both SO and Pre Sale
    await backend.login("presale_rep", "Password123!")
    const completion = await backend.invoke("preSales:completeDelivery", preSale.PreSaleID, delivery.ID)
    expect(completion.autoCompleted).toBe(true)
    expect(completion.preSale.IsCompleted).toBe(1)

    // Verify Sales Target transitioned Pre Sale from pending pipeline to actuals (zero double-counting), leaving only the unconverted Inquiry (20000)
    const repTargetsAfter = await backend.invoke("salesTarget:getMyActiveTargets")
    expect(Number(repTargetsAfter.monthly.ActualAmount)).toBe(42500)
    expect(Number(repTargetsAfter.monthly.PendingInquiryAmount)).toBe(20000)
  })
})
