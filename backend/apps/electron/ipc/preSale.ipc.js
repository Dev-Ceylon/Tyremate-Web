const preSaleService = require("../../../packages/services/preSaleService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("preSales:getAll", { permission: "presale.view" }, () => preSaleService.getPreSales())

registerIpcHandler("preSales:getPaged", { permission: "presale.view" }, (_event, params) => preSaleService.getPreSalesPaged(params))

registerIpcHandler("preSales:getById", { permission: "presale.view" }, (_event, preSaleId) => preSaleService.getPreSaleById(preSaleId))

registerServiceHandler("preSales:create", { permission: "presale.create" }, preSaleService, "createPreSale")

registerServiceHandler("preSales:update", { permission: "presale.edit" }, preSaleService, "updatePreSale")

registerIpcHandler("preSales:delete", { permission: "presale.delete" }, (_event, preSaleId) => preSaleService.deletePreSale(preSaleId))

registerIpcHandler("preSales:updateStatus", { permission: "presale.edit" }, (_event, preSaleId, status) => preSaleService.updatePreSaleStatus(preSaleId, status))

registerServiceHandler("preSales:completeDelivery", { permission: "presale.edit" }, preSaleService, "completeDelivery")

registerServiceHandler("preSales:makePayment", { permission: "presale.edit" }, preSaleService, "makeAPaymentForPreSale")

registerServiceHandler("preSales:makeDeliveryPayment", { permission: "presale.edit" }, preSaleService, "makeDeliveryPaymentForPreSale")

registerServiceHandler("preSales:completeChequePayment", { permission: "presale.edit" }, preSaleService, "completeChequePayment")

registerIpcHandler("preSaleReminders:add", { permission: "presale.edit" }, (_event, preSaleId, payload) => preSaleService.addReminder(preSaleId, payload))

registerIpcHandler("preSaleReminders:update", { permission: "presale.edit" }, (_event, reminderId, payload) => preSaleService.updateReminder(reminderId, payload))

registerIpcHandler("preSaleReminders:markDone", { permission: "presale.edit" }, (_event, reminderId, isDone) => preSaleService.markReminderDone(reminderId, isDone))

registerIpcHandler("preSaleReminders:delete", { permission: "presale.delete" }, (_event, reminderId) => preSaleService.deleteReminder(reminderId))
