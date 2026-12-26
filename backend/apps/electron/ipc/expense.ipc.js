const expenseService = require("../../../packages/services/expenseService")
const { printTemplate } = require("../services/PrinterService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("expense:listCategories", { permission: "expense.view" }, (_event, options) =>
  expenseService.listCategories(options || {}),
)

registerServiceHandler("expense:createCategory", { permission: "expense.manage_categories" }, expenseService, "createCategory")

registerServiceHandler("expense:updateCategory", { permission: "expense.manage_categories" }, expenseService, "updateCategory")

registerServiceHandler("expense:toggleCategory", { permission: "expense.manage_categories" }, expenseService, "toggleCategory")

registerIpcHandler("expense:getPaged", { permission: "expense.view" }, (_event, filters) =>
  expenseService.getPaged(filters || {}),
)

registerIpcHandler("expense:getById", { permission: "expense.view" }, (_event, id) =>
  expenseService.getById(id),
)

registerIpcHandler("expense:getSummary", { permission: "expense.view" }, (_event, filters) =>
  expenseService.getSummary(filters || {}),
)

registerServiceHandler("expense:create", { permission: "expense.create" }, expenseService, "create")

registerServiceHandler("expense:update", { permission: "expense.edit" }, expenseService, "update")

registerServiceHandler("expense:approve", { permission: "expense.approve" }, expenseService, "approve")

registerServiceHandler("expense:reject", { permission: "expense.approve" }, expenseService, "reject")

registerServiceHandler("expense:markPaid", { permission: "expense.edit" }, expenseService, "markPaid")

registerServiceHandler("expense:void", { permission: "expense.delete" }, expenseService, "voidExpense")

registerServiceHandler("expense:delete", { permission: "expense.delete" }, expenseService, "remove")

registerIpcHandler("expense:exportCsv", { permission: "expense.view" }, (_event, filters) =>
  expenseService.exportCsv(filters || {}),
)

registerIpcHandler("expense:printVoucher", { permission: "expense.view" }, (_event, id) => {
  const data = expenseService.buildVoucherPrintData(id)
  return printTemplate("expense-voucher.html", data)
})
