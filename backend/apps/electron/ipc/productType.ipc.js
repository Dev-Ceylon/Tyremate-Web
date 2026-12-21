const productTypeService = require("../../../packages/services/productTypeService")
const { registerIpcHandler } = require("./errorMiddleware")

registerIpcHandler("productTypes:list", { permission: "products.view" }, (_event, options) =>
  productTypeService.list(options || {}),
)

registerIpcHandler("productTypes:getById", { permission: "products.view" }, (_event, id) =>
  productTypeService.getById(id),
)

registerIpcHandler("productTypes:create", { permission: "productTypes.manage" }, (_event, payload) =>
  productTypeService.create(payload),
)

registerIpcHandler("productTypes:update", { permission: "productTypes.manage" }, (_event, id, payload) =>
  productTypeService.update(id, payload),
)

registerIpcHandler("productTypes:setActive", { permission: "productTypes.manage" }, (_event, id, isActive) =>
  productTypeService.setActive(id, isActive),
)
