const productService = require("../../../packages/services/productService")
const productSupplierService = require("../../../packages/services/productSupplierService")
const { registerIpcHandler } = require("./errorMiddleware")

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

registerIpcHandler("products:create", { permission: "products.manage" }, (_event, payload) =>
  productService.create(payload),
)

registerIpcHandler("products:update", { permission: "products.manage" }, (_event, id, payload) =>
  productService.update(id, payload),
)

registerIpcHandler("products:setActive", { permission: "products.manage" }, (_event, id, isActive) =>
  productService.setActive(id, isActive),
)

registerIpcHandler("productSuppliers:listByProduct", { permission: "products.view" }, (_event, productId, options) =>
  productSupplierService.listByProduct(productId, options || {}),
)

registerIpcHandler("productSuppliers:listBySupplier", { permission: "products.view" }, (_event, supplierId, options) =>
  productSupplierService.listBySupplier(supplierId, options || {}),
)

registerIpcHandler("productSuppliers:upsert", { permission: "products.manage" }, (_event, payload) =>
  productSupplierService.upsert(payload),
)

registerIpcHandler("productSuppliers:remove", { permission: "products.manage" }, (_event, id) =>
  productSupplierService.remove(id),
)
