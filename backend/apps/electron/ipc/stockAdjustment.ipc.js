const stockAdjustmentService = require("../../../packages/services/stockAdjustmentService")
const reportExportService = require("../services/ReportExportService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("stockAdjustment:getAll", { permission: "inventory.view" }, (_event, filters = {}) => {
  return stockAdjustmentService.getAdjustments(filters)
})

registerIpcHandler("stockAdjustment:getById", { permission: "inventory.view" }, (_event, id) => {
  return stockAdjustmentService.getAdjustmentById(id)
})

registerIpcHandler("stockAdjustment:getSummary", { permission: "inventory.view" }, (_event, filters = {}) => {
  return stockAdjustmentService.getAdjustmentSummary(filters)
})

registerServiceHandler("stockAdjustment:create", { permission: "inventory.manage" }, stockAdjustmentService, "createAdjustment")
registerServiceHandler("stockAdjustment:createUnified", { permission: "inventory.manage" }, stockAdjustmentService, "createUnifiedAdjustment")
registerServiceHandler("stockAdjustment:approve", { permission: "violations.approve" }, stockAdjustmentService, "approveAdjustment")
registerServiceHandler("stockAdjustment:reject", { permission: "violations.approve" }, stockAdjustmentService, "rejectAdjustment")

registerIpcHandler("stockAdjustment:exportCsv", { permission: "inventory.view" }, (_event, filters = {}) => {
  return reportExportService.exportStockAdjustmentsToCsv(filters)
})

registerIpcHandler("stockAdjustment:saveCsv", { permission: "inventory.view" }, async (event, filters = {}) => {
  return reportExportService.saveStockAdjustmentsCsvDialog(filters, event.sender)
})
