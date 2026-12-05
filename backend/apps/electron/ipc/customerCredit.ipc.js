const customerCreditControlService = require("../../../packages/services/customerCreditControlService")
const { registerIpcHandler } = require("./errorMiddleware")

// Read-only credit summary for registered customers (available to Sales Reps, Cashiers, Managers, Admins).
registerIpcHandler("customerCredit:getSnapshot", { auth: true }, (_event, customerId, asOfDate) => {
  return customerCreditControlService.getCustomerCreditSnapshot(customerId, asOfDate)
})

// Evaluates credit impact of a proposed Sales Order or Inquiry in real time.
registerIpcHandler("customerCredit:evaluateOrder", { auth: true }, (_event, payload) => {
  return customerCreditControlService.evaluateOrderCredit(payload)
})
