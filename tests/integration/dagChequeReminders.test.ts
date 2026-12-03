import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

describe("DAG Cheque Reminders & Lifecycle Parity", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("creates cheque reminders on DAG initial and take payments, enriches notifications, syncs clearance, and cleans up on delete", async () => {
    const driver = await createSqlJsDriver()
    const backend = await bootBackend(driver)
    await backend.login()

    // 1. Setup Branch & Storage Location
    const branch = await backend.invoke("branches:create", {
      BranchCode: "BR-DAG-REM-1",
      BranchName: "Main Branch",
    })
    const locationTypes = await backend.invoke("storageLocationTypes:getAll")
    const defaultType = locationTypes[0]

    const location = await backend.invoke("storageLocations:create", {
      LocationCode: "LOC-DAG-REM-01",
      LocationName: "DAG Rack",
      BranchId: branch.Id,
      LocationTypeId: defaultType.Id,
      Capacity: 100,
    })

    // 2. Setup Contractor & Customer
    const contractor = await backend.invoke("contractors:create", {
      ContractorCode: "CONT-REM-01",
      Name: "Bandag Retreaders",
      Phone: "+94770001122",
      Address: "Industrial Zone",
    })

    const customer = await backend.invoke("customers:create", {
      CustomerCode: "CUST-DAG-REM-01",
      Name: "Logistics Fleet Ltd",
      Phone: "+94773344556",
      Address: "Colombo 03",
    })

    // 3. Setup Tyre Master
    const tyre = await backend.invoke("tyres:create", {
      Brand: "Michelin",
      Size: "11R22.5",
      Pattern: "XDE2",
      DAGCost: 20000,
      PurchasedPrice: 40000,
      ActualSellingPrice: 50000,
    })

    // 4. Create DAG with initial cheque advance payment
    const createResult = await backend.invoke("dag:createWithTyres", {
      CustomerID: customer.CustomerID,
      ContractorID: contractor.ID,
      Date: "2026-11-28",
      Comment: "2 tyres retread with advance cheque",
      Tyres: [
        {
          TyreID: tyre.Id,
          StorageLocationID: location.Id,
          Qty: 2,
          Serials: [
            { SerialNumber: "SER-REM-01", DAGCost: 20000 },
            { SerialNumber: "SER-REM-02", DAGCost: 20000 },
          ],
        },
      ],
      Payment: {
        ChequePayment: {
          PaymentTypeCode: "chq",
          ChequeNumber: "CHQ-INIT-001",
          ChequeDate: "2026-12-05",
          BankName: "Commercial Bank",
          Amount: 15000,
          Collected: 0,
        },
      },
    })

    const dag = createResult.dag || createResult
    expect(dag.ID).toBeDefined()

    // 5. Verify pending reminders contains the newly created DAG cheque reminder
    const pendingReminders = await backend.invoke("reminders:getPending")
    const initChequeReminder = pendingReminders.find(
      (r: any) => r.ReminderTypeCode === "chfq" && r.Date === "2026-12-05"
    )
    expect(initChequeReminder).toBeDefined()
    expect(initChequeReminder.IsCompleted).toBe(0)

    // 6. Test entity lookup helpers
    const entity = await backend.invoke(
      "cheque-payment:getEntityByChequeReminderId",
      initChequeReminder.ID
    )
    expect(entity).toBeDefined()
    expect(entity.entityType).toBe("dag")
    expect(entity.dagId).toBe(dag.ID)

    const resolvedDagId = await backend.invoke(
      "cheque-payment:getDagIdByChequeReminderId",
      initChequeReminder.ID
    )
    expect(resolvedDagId).toBe(dag.ID)

    // 7. Verify reminder enrichment & notification payload for DAG
    const reminderDetails = await backend.invoke("reminders:getDetails", initChequeReminder.ID)
    expect(reminderDetails.chequeDetails).toBeDefined()
    expect(reminderDetails.chequeDetails.DagID).toBe(dag.ID)
    expect(reminderDetails.chequeDetails.entityType).toBe("dag")

    const notificationMonitorService = require("../../backend/packages/services/notifications/notificationMonitorService")
    notificationMonitorService.syncPendingReminderNotifications()

    const notifications = await backend.invoke("notifications:getAll")
    const dagNotification = notifications.find((n: any) =>
      n.code.startsWith(`chfq${initChequeReminder.ID}`)
    )
    expect(dagNotification).toBeDefined()
    expect(dagNotification.description).toContain(`Pending cheque follow-up for DAG #${dag.ID}`)
    expect(dagNotification.description).toContain("2026-12-05")
    expect(dagNotification.navigationPath).toBe(`/dag/${dag.ID}`)

    // 8. Contractor Approval & Gate Pass flow to allow taking tyres
    await backend.invoke("dag:assignContractor", dag.ID, { ContractorID: contractor.ID })
    const approvals = await backend.invoke("dag:getContractorApprovals", dag.ID)
    expect(approvals.length).toBeGreaterThan(0)
    await backend.invoke("dag:updateContractorApproval", approvals[0].ID, "approved")
    await backend.invoke("dag:issueGatePass", dag.ID)

    const detailedDag = await backend.invoke("dag:getDetailedById", dag.ID)
    const serial1 = detailedDag.Tyres[0].Serials[0]
    const serial2 = detailedDag.Tyres[0].Serials[1]

    // 9. Take tyre 1 with a second cheque payment
    const takeResult = await backend.invoke("dag:sellTyres", dag.ID, {
      SerialIds: [serial1.ID],
      Payment: {
        ChequePayment: {
          PaymentTypeCode: "chq",
          ChequeNumber: "CHQ-TAKE-002",
          ChequeDate: "2026-12-12",
          BankName: "Sampath Bank",
          Amount: 20000,
          Collected: 0,
        },
      },
    })
    expect(takeResult.success).toBe(true)

    const pendingAfterTake = await backend.invoke("reminders:getPending")
    const takeChequeReminder = pendingAfterTake.find(
      (r: any) => r.ReminderTypeCode === "chfq" && r.Date === "2026-12-12"
    )
    expect(takeChequeReminder).toBeDefined()
    expect(takeChequeReminder.IsCompleted).toBe(0)

    const takeEntity = await backend.invoke(
      "cheque-payment:getEntityByChequeReminderId",
      takeChequeReminder.ID
    )
    expect(takeEntity.dagId).toBe(dag.ID)

    // 10. Mark the initial cheque payment as collected via dag:completeChequePayment
    const dagAfterTake = await backend.invoke("dag:getDetailedById", dag.ID)
    const initChequePayment = dagAfterTake.Payments.find(
      (p: any) => p.ChequeNumber === "CHQ-INIT-001"
    )
    expect(initChequePayment).toBeDefined()
    expect(initChequePayment.Collected).toBe(0)

    const completeResult = await backend.invoke(
      "dag:completeChequePayment",
      dag.ID,
      initChequePayment.PaymentID
    )
    expect(completeResult.success).toBe(true)

    // Verify reminder is automatically marked completed when cheque is collected
    const allRemindersAfterCollect = await backend.invoke("reminders:getAll")
    const collectedReminder = allRemindersAfterCollect.find(
      (r: any) => r.ID === initChequeReminder.ID
    )
    expect(collectedReminder.IsCompleted).toBe(1)

    const pendingAfterCollect = await backend.invoke("reminders:getPending")
    expect(pendingAfterCollect.some((r: any) => r.ID === initChequeReminder.ID)).toBe(false)

    // 11. Test manual reminder markCompleted sync for the second cheque reminder
    await backend.invoke("reminders:markCompleted", takeChequeReminder.ID, true)
    const afterManualComplete = await backend.invoke("reminders:getPending")
    expect(afterManualComplete.some((r: any) => r.ID === takeChequeReminder.ID)).toBe(false)

    await backend.invoke("reminders:markCompleted", takeChequeReminder.ID, false)
    const afterManualUncomplete = await backend.invoke("reminders:getPending")
    expect(afterManualUncomplete.some((r: any) => r.ID === takeChequeReminder.ID)).toBe(true)

    // 12. Test DAG deletion cleans up linked cheque reminders cleanly
    const dag3Result = await backend.invoke("dag:createWithTyres", {
      CustomerID: customer.CustomerID,
      ContractorID: contractor.ID,
      Date: "2026-11-28",
      Comment: "Temporary DAG to test delete cleanup",
      Tyres: [
        {
          TyreID: tyre.Id,
          StorageLocationID: location.Id,
          Qty: 1,
          Serials: [{ SerialNumber: "SER-DEL-01", DAGCost: 20000 }],
        },
      ],
      Payment: {
        ChequePayment: {
          PaymentTypeCode: "chq",
          ChequeNumber: "CHQ-DEL-003",
          ChequeDate: "2026-12-20",
          BankName: "HNB",
          Amount: 20000,
          Collected: 0,
        },
      },
    })
    const dag3 = dag3Result.dag || dag3Result
    const remindersBeforeDelete = await backend.invoke("reminders:getAll")
    const delReminder = remindersBeforeDelete.find(
      (r: any) => r.ReminderTypeCode === "chfq" && r.Date === "2026-12-20"
    )
    expect(delReminder).toBeDefined()

    // Delete DAG
    const deleteRes = await backend.invoke("dag:delete", dag3.ID)
    expect(deleteRes.success).toBe(true)

    // Verify reminder was cleaned up
    const remindersAfterDelete = await backend.invoke("reminders:getAll")
    expect(remindersAfterDelete.some((r: any) => r.ID === delReminder.ID)).toBe(false)
  })
})
