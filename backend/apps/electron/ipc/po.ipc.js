const poService = require("../../../packages/services/poService")
const poTyresSuppliersService = require("../../../packages/services/poTyresSuppliersService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("po:getAll", { permission: "po.view" }, (_event, category) => poService.getPOs(category))

registerIpcHandler("po:getPaged", { permission: "po.view" }, (_event, filters) => poService.getPOsPaged(filters ?? {}))

registerIpcHandler("po:getPendingPOCount", { permission: "po.view" }, (_event, category) => poService.getPendingPOCount(category))

registerIpcHandler("po:getById", { permission: "po.view" }, (_event, id) => poService.getPOById(id))

registerServiceHandler("po:create", { permission: "po.create" }, poService, "createPO")

registerServiceHandler("po:createStandalone", { permission: "po.create" }, poService, "createStandalonePO")

registerServiceHandler("po:createUnified", { permission: "po.create" }, poService, "createUnifiedPO")

registerServiceHandler("po:update", { permission: "po.edit" }, poService, "updatePO")

registerServiceHandler("po:updateStandalone", { permission: "po.edit" }, poService, "updateStandalonePO")

registerServiceHandler("po:updateUnified", { permission: "po.edit" }, poService, "updateUnifiedPO")

registerServiceHandler("po:delete", { permission: "po.delete" }, poService, "deletePO")

registerServiceHandler("po:updateSupplierApproval", { permission: "po.approve" }, poTyresSuppliersService, "updateApprovalById")

registerServiceHandler("po:updateItemSupplierApproval", { permission: "po.approve" }, poService, "updateItemSupplierApproval")

registerServiceHandler("po:reassignItemSupplier", { permission: "po.edit" }, poService, "reassignItemSupplier")

registerServiceHandler("po:updateSupplierDeliveryDate", { permission: "po.edit" }, poTyresSuppliersService, "updateDeliveryDatesById")

registerServiceHandler("po:updateItemSupplierDeliveryDates", { permission: "po.edit" }, poService, "updateItemSupplierDeliveryDates")

registerServiceHandler("po:setSupplierExpectedDeliveryDate", { permission: "po.edit" }, poTyresSuppliersService, "setExpectedDeliveryDate")

registerServiceHandler("po:setSupplierActualDeliveryDate", { permission: "po.edit" }, poTyresSuppliersService, "setActualDeliveryDate")

registerServiceHandler("po:updateStatus", { permission: "po.edit" }, poService, "updatePOStatus")

registerServiceHandler("po:allocateLocation", { permission: "po.edit" }, poService, "AllocatePoTyreLocation")

registerServiceHandler("po:allocateItemLocations", { permission: "po.edit" }, poService, "allocatePOItemLocations")
