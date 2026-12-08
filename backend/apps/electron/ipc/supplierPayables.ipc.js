const supplierBillService = require("../../../packages/services/supplierBillService")
const supplierPaymentService = require("../../../packages/services/supplierPaymentService")
const supplierStatementService = require("../../../packages/services/supplierStatementService")
const reportExportService = require("../services/ReportExportService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

// Supplier Bills & GRN Billing
registerIpcHandler("supplierPayables:getBills", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return supplierBillService.getBills(filters)
})

registerIpcHandler("supplierPayables:getBillById", { permission: "suppliers.view" }, (_event, id) => {
  return supplierBillService.getBillById(id)
})

registerIpcHandler("supplierPayables:getBillSummary", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return supplierBillService.getBillSummary(filters)
})

registerIpcHandler("supplierPayables:getUnbilledGrns", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return supplierBillService.getUnbilledGoodsReceipts(filters)
})

registerIpcHandler("supplierPayables:getGrnForBilling", { permission: "suppliers.view" }, (_event, grnId) => {
  return supplierBillService.getGoodsReceiptForBilling(grnId)
})

registerIpcHandler(
  "supplierPayables:getSupplierTotals",
  { permission: "suppliers.view" },
  (_event, supplierId, asOfDate) => {
    return supplierBillService.getSupplierPayableTotals(supplierId, asOfDate)
  },
)

registerServiceHandler(
  "supplierPayables:createBillFromGrn",
  { permission: "suppliers.manage" },
  supplierBillService,
  "createBillFromGrn",
)

registerServiceHandler(
  "supplierPayables:createDirectBill",
  { permission: "suppliers.manage" },
  supplierBillService,
  "createDirectBill",
)

registerServiceHandler(
  "supplierPayables:createDebitNote",
  { permission: "suppliers.manage" },
  supplierBillService,
  "createDebitNote",
)

registerServiceHandler(
  "supplierPayables:cancelBill",
  { permission: "violations.approve" },
  supplierBillService,
  "cancelBill",
)

registerIpcHandler("supplierPayables:exportBillsCsv", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return reportExportService.exportSupplierBillsToCsv(filters)
})

registerIpcHandler("supplierPayables:saveBillsCsv", { permission: "suppliers.view" }, async (event, filters = {}) => {
  return reportExportService.saveSupplierBillsCsvDialog(filters, event.sender)
})

// Supplier Payments & Post-Dated Cheques
registerIpcHandler("supplierPayables:getPayments", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return supplierPaymentService.getPayments(filters)
})

registerIpcHandler("supplierPayables:getPaymentById", { permission: "suppliers.view" }, (_event, id) => {
  return supplierPaymentService.getPaymentById(id)
})

registerServiceHandler(
  "supplierPayables:recordPayment",
  { permission: "suppliers.manage" },
  supplierPaymentService,
  "recordPayment",
)

registerServiceHandler(
  "supplierPayables:clearCheque",
  { permission: "suppliers.manage" },
  supplierPaymentService,
  "clearCheque",
)

registerServiceHandler(
  "supplierPayables:bounceOrCancelPayment",
  { permission: "violations.approve" },
  supplierPaymentService,
  "bounceOrCancelPayment",
)

registerIpcHandler("supplierPayables:exportPaymentsCsv", { permission: "suppliers.view" }, (_event, filters = {}) => {
  return reportExportService.exportSupplierPaymentsToCsv(filters)
})

registerIpcHandler(
  "supplierPayables:savePaymentsCsv",
  { permission: "suppliers.view" },
  async (event, filters = {}) => {
    return reportExportService.saveSupplierPaymentsCsvDialog(filters, event.sender)
  },
)

// Supplier Statement (AP Ledger)
registerIpcHandler("supplierPayables:getStatement", { permission: "suppliers.view" }, (_event, params = {}) => {
  return supplierStatementService.getSupplierStatement(params)
})

registerIpcHandler(
  "supplierPayables:exportStatementCsv",
  { permission: "suppliers.view" },
  (_event, params = {}) => {
    return reportExportService.exportSupplierStatementToCsv(params)
  },
)

registerIpcHandler(
  "supplierPayables:saveStatementCsv",
  { permission: "suppliers.view" },
  async (event, params = {}) => {
    return reportExportService.saveSupplierStatementCsvDialog(params, event.sender)
  },
)
