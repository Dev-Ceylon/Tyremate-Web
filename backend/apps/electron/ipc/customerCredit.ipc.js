const customerCreditControlService = require("../../../packages/services/customerCreditControlService")
const customerStatementService = require("../../../packages/services/customerStatementService")
const reportExportService = require("../services/ReportExportService")
const { registerIpcHandler } = require("./errorMiddleware")

// Read-only credit summary for registered customers (available to Sales Reps, Cashiers, Managers, Admins).
registerIpcHandler("customerCredit:getSnapshot", { auth: true }, (_event, customerId, asOfDate) => {
  return customerCreditControlService.getCustomerCreditSnapshot(customerId, asOfDate)
})

// Evaluates credit impact of a proposed Sales Order or Inquiry in real time.
registerIpcHandler("customerCredit:evaluateOrder", { auth: true }, (_event, payload) => {
  return customerCreditControlService.evaluateOrderCredit(payload)
})

// Customer Statement of Account (Running Ledger + Opening/Closing Balance + Aging Footer)
registerIpcHandler("customerCredit:getStatement", { permission: "invoice.view" }, (_event, params = {}) => {
  return customerStatementService.getCustomerStatement(params)
})

registerIpcHandler("customerCredit:exportStatementCsv", { permission: "invoice.view" }, (_event, params = {}) => {
  return reportExportService.exportCustomerStatementToCsv(params)
})

registerIpcHandler("customerCredit:saveStatementCsv", { permission: "invoice.view" }, async (event, params = {}) => {
  return reportExportService.saveCustomerStatementCsvDialog(params, event.sender)
})
