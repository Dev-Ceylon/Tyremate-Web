const productTypeService = require("../../../packages/services/productTypeService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("productTypes:list", { permission: "products.view" }, (_event, options) =>
  productTypeService.list(options || {}),
)

registerIpcHandler("productTypes:getById", { permission: "products.view" }, (_event, id) =>
  productTypeService.getById(id),
)

registerServiceHandler("productTypes:create", { permission: "productTypes.manage" }, productTypeService, "create")

registerServiceHandler("productTypes:update", { permission: "productTypes.manage" }, productTypeService, "update")

registerServiceHandler("productTypes:setActive", { permission: "productTypes.manage" }, productTypeService, "setActive")
