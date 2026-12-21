const productService = require("../../../packages/services/productService")
const productSupplierService = require("../../../packages/services/productSupplierService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("get-products", {}, () => productService.getPaged({ limit: 50 }).items)

registerIpcHandler("products:getPaged", { permission: "products.view" }, (_event, options) =>
  productService.getPaged(options || {}),
)

registerIpcHandler("products:search", { permission: "products.view" }, (_event, options) =>
  productService.search(options || {}),
)

registerIpcHandler("products:getById", { permission: "products.view" }, (_event, id) =>
  productService.getById(id),
)

registerIpcHandler("products:getByIds", { permission: "products.view" }, (_event, ids) =>
  productService.getByIds(ids || []),
)

registerServiceHandler("products:create", { permission: "products.manage" }, productService, "create")

registerServiceHandler("products:update", { permission: "products.manage" }, productService, "update")

registerServiceHandler("products:setActive", { permission: "products.manage" }, productService, "setActive")

registerIpcHandler("productSuppliers:listByProduct", { permission: "products.view" }, (_event, productId, options) =>
  productSupplierService.listByProduct(productId, options || {}),
)

registerIpcHandler("productSuppliers:listBySupplier", { permission: "products.view" }, (_event, supplierId, options) =>
  productSupplierService.listBySupplier(supplierId, options || {}),
)

registerServiceHandler("productSuppliers:upsert", { permission: "products.manage" }, productSupplierService, "upsert")

registerServiceHandler("productSuppliers:remove", { permission: "products.manage" }, productSupplierService, "remove")
