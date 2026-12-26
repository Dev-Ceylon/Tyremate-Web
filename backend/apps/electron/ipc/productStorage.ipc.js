const productStorageService = require("../../../packages/services/productStorageService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("productStorage:getPaged", { permission: "inventory.view" }, (_event, options) =>
  productStorageService.getPaged(options || {}),
)

registerIpcHandler(
  "productStorage:getByProductIds",
  { permission: ["inventory.view", "products.view", "inquiry.create", "so.create"] },
  (_event, productIds) => productStorageService.getStockByProductIds(productIds || []),
)

registerIpcHandler("productStorage:listBatches", { permission: "inventory.view" }, (_event, storageId, options) =>
  productStorageService.listBatches(storageId, options || {}),
)

registerIpcHandler(
  "productStorage:listBatchesByStorageIds",
  { permission: ["inventory.view", "products.view", "inquiry.create", "so.create"] },
  (_event, storageIds, options) => productStorageService.listBatchesByStorageIds(storageIds || [], options || {}),
)

registerServiceHandler("productStorage:stockIn", { permission: "inventory.manage" }, productStorageService, "stockIn")

registerServiceHandler("productStorage:stockOut", { permission: "inventory.manage" }, productStorageService, "stockOut")

registerServiceHandler("productStorage:reserve", { permission: "inventory.manage" }, productStorageService, "reserveStock")

registerServiceHandler("productStorage:releaseReservation", { permission: "inventory.manage" }, productStorageService, "releaseReservation")

registerServiceHandler("productStorage:updateRechargeDate", { permission: "inventory.manage" }, productStorageService, "updateRechargeDate")
