const stockTransferService = require("../../../packages/services/stockTransferService")
const reportExportService = require("../services/ReportExportService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("stockTransfer:getAll", { permission: "inventory.view" }, (_event, filters = {}) => {
  return stockTransferService.getTransfers(filters)
})

registerIpcHandler("stockTransfer:getById", { permission: "inventory.view" }, (_event, id) => {
  return stockTransferService.getTransferById(id)
})

registerIpcHandler("stockTransfer:getSummary", { permission: "inventory.view" }, (_event, filters = {}) => {
  return stockTransferService.getTransferSummary(filters)
})

registerIpcHandler("stockTransfer:getAvailableLots", { permission: "inventory.view" }, (_event, params = {}) => {
  return stockTransferService.getAvailableLotsForLocation(params)
})

registerServiceHandler("stockTransfer:create", { permission: "inventory.manage" }, stockTransferService, "createTransfer")
registerServiceHandler("stockTransfer:createUnified", { permission: "inventory.manage" }, stockTransferService, "createUnifiedTransfer")
registerServiceHandler("stockTransfer:dispatch", { permission: "inventory.manage" }, stockTransferService, "dispatchTransfer")
registerServiceHandler("stockTransfer:receive", { permission: "inventory.manage" }, stockTransferService, "receiveTransfer")
registerServiceHandler("stockTransfer:cancel", { permission: "inventory.manage" }, stockTransferService, "cancelTransfer")

registerIpcHandler("stockTransfer:exportCsv", { permission: "inventory.view" }, (_event, filters = {}) => {
  return reportExportService.exportStockTransfersToCsv(filters)
})

registerIpcHandler("stockTransfer:saveCsv", { permission: "inventory.view" }, async (event, filters = {}) => {
  return reportExportService.saveStockTransfersCsvDialog(filters, event.sender)
})
