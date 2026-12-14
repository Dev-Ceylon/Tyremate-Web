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

describe.each(drivers)("Inquiry Payments & Linked SO Sync ($name)", ({ boot }) => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("records payment on linked inquiry (as SalesRep), syncs to SO, releases gate passes, and completes order", async () => {
    const backend = await boot()
    await backend.login()

    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-INQ-PAY1",
      BranchName: "Payment Test Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType =
      locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]
    const location = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-INQ-PAY1",
      LocationName: "Tyre Showroom",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 50,
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-PAY-1",
      Name: "Colombo Logistics",
      Phone: "+94772223344",
      Address: "50 Union Place, Colombo",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "205/55R16",
      Pattern: "Primacy 4",
      PurchasedPrice: 22000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 28000,
      MRP_WithVAT: 33040,
      ActualSellingPrice: 28000,
    })

    await backend.invoke("storageManagers:create", {
      TyreId: tyre.Id,
      Qty: 5,
      LocationID: location.Id,
      DOT: "0125",
    })

    const inq = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-20",
      Notes: "Customer wants split deliveries and single payment",
      tyres: [{ TyreID: tyre.Id, Price: 28000, Discount: 0, Qty: 2 }],
    })

    const soResult = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-14",
      Category: "tyre",
      InquiryID: inq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 28000,
          MRP_WithVAT: 33040,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })

    const allocId = (await backend.invoke("so:getDeliveryProgress", soResult.so.SoID)).Allocations[0].AllocationID

    // Admin records two separate deliveries; gate passes withheld until payment lands
    const del1 = await backend.invoke("so:recordDelivery", soResult.so.SoID, {
      DeliveryDate: "2026-12-14",
      Lines: [{ SoTyreStorageAllocationID: allocId, Qty: 1 }],
    })
    const del2 = await backend.invoke("so:recordDelivery", soResult.so.SoID, {
      DeliveryDate: "2026-12-14",
      Lines: [{ SoTyreStorageAllocationID: allocId, Qty: 1 }],
    })
    expect(del1.GatePassNo).toBeNull()
    expect(del2.GatePassNo).toBeNull()

    // Sales rep completes both deliveries and collects single payment covering both deliveries
    await backend.login("salesrep", "1234")
    await backend.invoke("inquiries:completeDelivery", inq.InquiryID, del1.ID)
    await backend.invoke("inquiries:completeDelivery", inq.InquiryID, del2.ID)

    const beforePayInq = await backend.invoke("inquiries:getById", inq.InquiryID)
    expect(beforePayInq.PayableTotal).toBe(56000)
    expect(beforePayInq.SettledAmount).toBe(0)
    expect(beforePayInq.RemainingAmount).toBe(56000)
    expect(beforePayInq.IsPaymentCompleted).toBe(0)
    expect(beforePayInq.IsCompleted).toBe(0)

    const payRes = await backend.invoke("inquiries:makePayment", inq.InquiryID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 56000,
        BalanceToReturn: 0,
      },
    })
    expect(payRes.success).toBe(true)
    expect(payRes.soId).toBe(soResult.so.SoID)
    expect(payRes.isPaymentCompleted).toBe(1)

    expect(payRes.inquiry.Payments).toHaveLength(1)
    expect(payRes.inquiry.Payments?.[0]?.Amount).toBe(56000)
    expect(payRes.inquiry.SettledAmount).toBe(56000)
    expect(payRes.inquiry.RemainingAmount).toBe(0)
    expect(payRes.inquiry.IsPaymentCompleted).toBe(1)
    expect(payRes.inquiry.IsCompleted).toBe(1)

    // Linked SO must show the exact payment, updated completion, and issued gate passes
    await backend.login()
    const linkedSo = await backend.invoke("so:getById", soResult.so.SoID)
    expect(linkedSo.Payments).toHaveLength(1)
    expect(linkedSo.Payments?.[0]?.Amount).toBe(56000)
    expect(linkedSo.RemainingAmount).toBe(0)
    expect(linkedSo.IsPaymentCompleted).toBe(1)
    expect(linkedSo.IsCompleted).toBe(1)

    const soDeliveriesAfterPay = await backend.invoke("so:getDeliveries", soResult.so.SoID)
    expect(soDeliveriesAfterPay).toHaveLength(2)
    expect(soDeliveriesAfterPay.every((d: any) => Boolean(d.GatePassNo))).toBe(true)
  })

  it("syncs advance cash and pending cheque payments made on an inquiry before SO conversion, and handles cheque clearance", async () => {
    const backend = await boot()
    await backend.login()

    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-INQ-ADV1",
      BranchName: "Advance Test Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType =
      locationTypes.find((lt: any) => lt.LocationTypeCode?.toLowerCase() === "df") || locationTypes[0]
    const location = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-INQ-ADV1",
      LocationName: "Tyre Showroom",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 50,
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-INQ-ADV-1",
      Name: "Kandy Express",
      Phone: "+94774445566",
      Address: "100 Peradeniya Rd, Kandy",
    })

    const tyre = await backend.invoke("tyres:create", {
      Brand: "Bridgestone",
      Size: "195/65R15",
      Pattern: "Turanza",
      PurchasedPrice: 20000,
      DiscountOffered: 10,
      MRP_WithoutVAT: 26000,
      MRP_WithVAT: 30680,
      ActualSellingPrice: 26000,
    })

    await backend.invoke("storageManagers:create", {
      TyreId: tyre.Id,
      Qty: 4,
      LocationID: location.Id,
      DOT: "0225",
    })

    await backend.login("salesrep", "1234")
    const inq = await backend.invoke("inquiries:create", {
      Category: "tyre",
      CustomerID: customer.CustomerID,
      ReminderDate: "2026-12-22",
      Notes: "Customer pays deposit before SO creation",
      tyres: [{ TyreID: tyre.Id, Price: 26000, Discount: 0, Qty: 2 }],
    })

    // Advance payment: Cash 20,000 + uncollected Cheque 32,000 before SO exists
    const advRes = await backend.invoke("inquiries:makePayment", inq.InquiryID, {
      CashPayment: {
        PaymentTypeCode: "csh",
        AmountReceived: 20000,
        BalanceToReturn: 0,
      },
      ChequePayment: {
        PaymentTypeCode: "chq",
        ChequeNumber: "CHQ-8899",
        ChequeDate: "2026-12-25",
        BankName: "Commercial Bank",
        Amount: 32000,
        Collected: 0,
      },
    })
    expect(advRes.success).toBe(true)
    expect(advRes.soId).toBeNull()
    expect(advRes.inquiry.Payments).toHaveLength(2)
    expect(advRes.inquiry.SettledAmount).toBe(20000)
    expect(advRes.inquiry.RemainingAmount).toBe(32000)
    expect(advRes.inquiry.IsPaymentCompleted).toBe(0)

    const pendingCheque = advRes.inquiry.Payments?.find((p: any) => p.PaymentTypeCode === "chq")
    expect(pendingCheque?.Collected).toBe(0)

    // Admin creates SO from this inquiry -> pre-existing inquiry payments attach automatically to linked SO
    await backend.login()
    const soResult = await backend.invoke("so:createWithAutoPO", {
      Date: "2026-12-14",
      Category: "tyre",
      InquiryID: inq.InquiryID,
      CustomerID: customer.CustomerID,
      IsAdminApproved: 1,
      IsCompleted: 0,
      Lines: [
        {
          TyreID: tyre.Id,
          Price: 26000,
          MRP_WithVAT: 30680,
          Discount: 0,
          Allocations: [{ StorageManagerID: null, StorageManagerBatchID: null, Qty: 2 }],
          NeedToOrderQty: 0,
          IsAdminApproved: 0,
        },
      ],
    })

    const linkedSoBeforeCheque = await backend.invoke("so:getById", soResult.so.SoID)
    expect(linkedSoBeforeCheque.Payments).toHaveLength(2)
    expect(linkedSoBeforeCheque.RemainingAmount).toBe(32000)
    expect(linkedSoBeforeCheque.IsPaymentCompleted).toBe(0)

    // Sales rep collects the cheque from Inquiry Details -> updates linked SO too
    await backend.login("salesrep", "1234")
    const chequeCompleteRes = await backend.invoke(
      "inquiries:completeChequePayment",
      inq.InquiryID,
      pendingCheque.PaymentID,
    )
    expect(chequeCompleteRes.success).toBe(true)
    expect(chequeCompleteRes.soId).toBe(soResult.so.SoID)
    expect(chequeCompleteRes.inquiry.SettledAmount).toBe(52000)
    expect(chequeCompleteRes.inquiry.RemainingAmount).toBe(0)
    expect(chequeCompleteRes.inquiry.IsPaymentCompleted).toBe(1)

    await backend.login()
    const linkedSoAfterCheque = await backend.invoke("so:getById", soResult.so.SoID)
    expect(linkedSoAfterCheque.IsPaymentCompleted).toBe(1)
    expect(linkedSoAfterCheque.RemainingAmount).toBe(0)
    const soChequeRow = linkedSoAfterCheque.Payments?.find((p: any) => p.PaymentTypeCode === "chq")
    expect(soChequeRow?.Collected).toBe(1)
  })
})
