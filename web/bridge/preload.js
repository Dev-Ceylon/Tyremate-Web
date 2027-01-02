// Web edition of apps/electron/preload/preload.js. The API surface exposed as
// window.api is unchanged; ipcRenderer is backed by the backend Web Worker.
import { contextBridge, ipcRenderer, webUtils } from "./electronRenderer"
import { pickFiles } from "./mainHandlers"
import { redactDatabaseSecrets } from "../shared/redact"

const RECEIPT_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf"

const unauthorizedListeners = []
const errorListeners = []

function notifyUnauthorized() {
  for (const callback of unauthorizedListeners) {
    try {
      callback()
    } catch (error) {
      console.error("onUnauthorized callback error", error)
    }
  }
}

function registerUnauthorizedListener(callback) {
  unauthorizedListeners.push(callback)

  return () => {
    const index = unauthorizedListeners.indexOf(callback)
    if (index !== -1) {
      unauthorizedListeners.splice(index, 1)
    }
  }
}

function notifyError(info) {
  for (const callback of errorListeners) {
    try {
      callback(info)
    } catch (error) {
      console.error("onError callback error", error)
    }
  }
}

function registerErrorListener(callback) {
  errorListeners.push(callback)

  return () => {
    const index = errorListeners.indexOf(callback)
    if (index !== -1) {
      errorListeners.splice(index, 1)
    }
  }
}

const invoke = ipcRenderer.invoke.bind(ipcRenderer)

// In-band marker matching apps/electron/ipc/errorMiddleware.js. Errors thrown
// with this prefix are expected failures (e.g. background polling) and must not
// surface a global toast.
const SILENT_PREFIX = "\u0000TM_SILENT\u0000"
const SILENT_CHANNELS = new Set(["devTempLock:getStatus", "realtime:getSyncState", "realtime:setVisibility"])

function toErrorMessage(error) {
  if (error instanceof Error) {
    return error.message || String(error)
  }
  if (error && typeof error.message === "string") {
    return error.message
  }
  return String(error ?? "Unknown error")
}

function parseSilent(message) {
  const markerIndex = message.indexOf(SILENT_PREFIX)

  if (markerIndex === -1) {
    return { silent: false, message }
  }

  return {
    silent: true,
    message: message.slice(0, markerIndex) + message.slice(markerIndex + SILENT_PREFIX.length),
  }
}

function invokeWithAuthGuard(channel, ...args) {
  return invoke(channel, ...args).catch((error) => {
    const raw = redactDatabaseSecrets(toErrorMessage(error), undefined, { stripAllUrls: true })
    const { silent, message } = parseSilent(raw)
    const isSilent = silent || SILENT_CHANNELS.has(channel) || message === "The backend was restarted"

    if (message.includes("Unauthorized")) {
      notifyUnauthorized()
    }

    if (!isSilent) {
      notifyError({
        channel,
        message,
      })
      console.error(`IPC error on channel "${channel}": ${message}`)
    }

    throw new Error(message)
  })
}

ipcRenderer.invoke = invokeWithAuthGuard

const api = {
  devTempLock: {
    getStatus: () => ipcRenderer.invoke("devTempLock:getStatus"),
    configure: (payload) => ipcRenderer.invoke("devTempLock:configure", payload),
  },
  productTypes: {
    list: (options) => ipcRenderer.invoke("productTypes:list", options),
    getById: (id) => ipcRenderer.invoke("productTypes:getById", id),
    create: (payload) => ipcRenderer.invoke("productTypes:create", payload),
    update: (id, payload) => ipcRenderer.invoke("productTypes:update", id, payload),
    setActive: (id, isActive) => ipcRenderer.invoke("productTypes:setActive", id, isActive),
  },
  products: {
    getProducts: () => ipcRenderer.invoke("get-products"),
    getPaged: (options) => ipcRenderer.invoke("products:getPaged", options),
    search: (options) => ipcRenderer.invoke("products:search", options),
    getById: (id) => ipcRenderer.invoke("products:getById", id),
    getByIds: (ids) => ipcRenderer.invoke("products:getByIds", ids),
    create: (payload) => ipcRenderer.invoke("products:create", payload),
    update: (id, payload) => ipcRenderer.invoke("products:update", id, payload),
    setActive: (id, isActive) => ipcRenderer.invoke("products:setActive", id, isActive),
  },
  productSuppliers: {
    listByProduct: (productId, options) => ipcRenderer.invoke("productSuppliers:listByProduct", productId, options),
    listBySupplier: (supplierId, options) => ipcRenderer.invoke("productSuppliers:listBySupplier", supplierId, options),
    upsert: (payload) => ipcRenderer.invoke("productSuppliers:upsert", payload),
    remove: (id) => ipcRenderer.invoke("productSuppliers:remove", id),
  },

  suppliers: {
    suggest: (field, query) => ipcRenderer.invoke("suppliers:suggest", field, query),
    getSuppliers: () => ipcRenderer.invoke("suppliers:getAll"),
    getSupplierById: (supplierId) => ipcRenderer.invoke("suppliers:getById", supplierId),
    getSupplierTypes: () => ipcRenderer.invoke("suppliers:getTypes"),
    getSuppliersByProductType: (productTypeId) => ipcRenderer.invoke("suppliers:getByProductType", productTypeId),
    createSupplier: (data) => ipcRenderer.invoke("suppliers:create", data),
    updateSupplier: (supplierId, data) => ipcRenderer.invoke("suppliers:update", supplierId, data),
    deleteSupplier: (supplierId) => ipcRenderer.invoke("suppliers:delete", supplierId)
  },

  contractors: {
    suggest: (field, query) => ipcRenderer.invoke("contractors:suggest", field, query),
    getContractors: () => ipcRenderer.invoke("contractors:getAll"),
    getContractorById: (contractorId) => ipcRenderer.invoke("contractors:getById", contractorId),
    createContractor: (data) => ipcRenderer.invoke("contractors:create", data),
    updateContractor: (contractorId, data) => ipcRenderer.invoke("contractors:update", contractorId, data),
    deleteContractor: (contractorId) => ipcRenderer.invoke("contractors:delete", contractorId)
  },

  customers: {
    suggest: (field, query) => ipcRenderer.invoke("customers:suggest", field, query),
    getCustomers: () => ipcRenderer.invoke("customers:getAll"),
    searchCustomers: (params) => ipcRenderer.invoke("customers:search", params),
    getCustomerById: (customerId) => ipcRenderer.invoke("customers:getById", customerId),
    createCustomer: (data) => ipcRenderer.invoke("customers:create", data),
    updateCustomer: (customerId, data) => ipcRenderer.invoke("customers:update", customerId, data),
    deleteCustomer: (customerId) => ipcRenderer.invoke("customers:delete", customerId)
  },

  inquiries: {
    getInquiries: () => ipcRenderer.invoke("inquiries:getAll"),
    getInquiriesPaged: (params) => ipcRenderer.invoke("inquiries:getPaged", params),
    getInquiryById: (inquiryId) => ipcRenderer.invoke("inquiries:getById", inquiryId),
    createInquiry: (data) => ipcRenderer.invoke("inquiries:create", data),
    updateInquiry: (inquiryId, data) => ipcRenderer.invoke("inquiries:update", inquiryId, data),
    deleteInquiry: (inquiryId) => ipcRenderer.invoke("inquiries:delete", inquiryId),
    updateInquiryStatus: (inquiryId, status) =>
      ipcRenderer.invoke("inquiries:updateStatus", inquiryId, status),
    completeDelivery: (inquiryId, deliveryId) =>
      ipcRenderer.invoke("inquiries:completeDelivery", inquiryId, deliveryId),
    makePayment: (inquiryId, payment) =>
      ipcRenderer.invoke("inquiries:makePayment", inquiryId, payment),
    makeDeliveryPayment: (inquiryId, deliveryId, payment) =>
      ipcRenderer.invoke("inquiries:makeDeliveryPayment", inquiryId, deliveryId, payment),
    completeChequePayment: (inquiryId, paymentId) =>
      ipcRenderer.invoke("inquiries:completeChequePayment", inquiryId, paymentId),
    addReminder: (inquiryId, data) => ipcRenderer.invoke("inquiryReminders:add", inquiryId, data),
    updateReminder: (reminderId, data) =>
      ipcRenderer.invoke("inquiryReminders:update", reminderId, data),
    markReminderDone: (reminderId, isDone) =>
      ipcRenderer.invoke("inquiryReminders:markDone", reminderId, isDone),
    deleteReminder: (reminderId) => ipcRenderer.invoke("inquiryReminders:delete", reminderId)
},

  inquiryPo: {
    getByInquiryId: (inquiryId) => ipcRenderer.invoke("inquiryPo:getByInquiryId", inquiryId),
    getByPoId: (poId) => ipcRenderer.invoke("inquiryPo:getByPoId", poId),
    link: (inquiryId, poId) => ipcRenderer.invoke("inquiryPo:link", inquiryId, poId),
    unlink: (inquiryId, poId) => ipcRenderer.invoke("inquiryPo:unlink", inquiryId, poId),
    getConversionLines: (inquiryId) => ipcRenderer.invoke("inquiryPo:getConversionLines", inquiryId),
  },

  inquirySo: {
    getByInquiryId: (inquiryId) => ipcRenderer.invoke("inquirySo:getByInquiryId", inquiryId),
    getBySoId: (soId) => ipcRenderer.invoke("inquirySo:getBySoId", soId),
    link: (inquiryId, soId) => ipcRenderer.invoke("inquirySo:link", inquiryId, soId),
    unlink: (inquiryId, soId) => ipcRenderer.invoke("inquirySo:unlink", inquiryId, soId),
    getConversionLines: (inquiryId) => ipcRenderer.invoke("inquirySo:getConversionLines", inquiryId),
  },

  preSales: {
    getPreSales: () => ipcRenderer.invoke("preSales:getAll"),
    getPreSalesPaged: (params) => ipcRenderer.invoke("preSales:getPaged", params),
    getPreSaleById: (preSaleId) => ipcRenderer.invoke("preSales:getById", preSaleId),
    createPreSale: (data) => ipcRenderer.invoke("preSales:create", data),
    updatePreSale: (preSaleId, data) => ipcRenderer.invoke("preSales:update", preSaleId, data),
    deletePreSale: (preSaleId) => ipcRenderer.invoke("preSales:delete", preSaleId),
    updatePreSaleStatus: (preSaleId, status) =>
      ipcRenderer.invoke("preSales:updateStatus", preSaleId, status),
    completeDelivery: (preSaleId, deliveryId) =>
      ipcRenderer.invoke("preSales:completeDelivery", preSaleId, deliveryId),
    makePayment: (preSaleId, payment) =>
      ipcRenderer.invoke("preSales:makePayment", preSaleId, payment),
    makeDeliveryPayment: (preSaleId, deliveryId, payment) =>
      ipcRenderer.invoke("preSales:makeDeliveryPayment", preSaleId, deliveryId, payment),
    completeChequePayment: (preSaleId, paymentId) =>
      ipcRenderer.invoke("preSales:completeChequePayment", preSaleId, paymentId),
    addReminder: (preSaleId, data) => ipcRenderer.invoke("preSaleReminders:add", preSaleId, data),
    updateReminder: (reminderId, data) =>
      ipcRenderer.invoke("preSaleReminders:update", reminderId, data),
    markReminderDone: (reminderId, isDone) =>
      ipcRenderer.invoke("preSaleReminders:markDone", reminderId, isDone),
    deleteReminder: (reminderId) => ipcRenderer.invoke("preSaleReminders:delete", reminderId),
  },

  preSaleSo: {
    getByPreSaleId: (preSaleId) => ipcRenderer.invoke("preSaleSo:getByPreSaleId", preSaleId),
    getBySoId: (soId) => ipcRenderer.invoke("preSaleSo:getBySoId", soId),
    link: (preSaleId, soId) => ipcRenderer.invoke("preSaleSo:link", preSaleId, soId),
    unlink: (preSaleId, soId) => ipcRenderer.invoke("preSaleSo:unlink", preSaleId, soId),
    getConversionLines: (preSaleId) => ipcRenderer.invoke("preSaleSo:getConversionLines", preSaleId),
  },

  reminders: {
    getReminders: () => ipcRenderer.invoke("reminders:getAll"),
    getTodaysPendingReminders: () => ipcRenderer.invoke("reminders:getTodaysPending"),
    getPendingReminders: () => ipcRenderer.invoke("reminders:getPending"),
    getReminderById: (reminderId) => ipcRenderer.invoke("reminders:getById", reminderId),
    getReminderDetails: (reminderId) => ipcRenderer.invoke("reminders:getDetails", reminderId),
    createReminder: (data) => ipcRenderer.invoke("reminders:create", data),
    updateReminder: (reminderId, data) => ipcRenderer.invoke("reminders:update", reminderId, data),
    markReminderCompleted: (reminderId, isCompleted) =>
      ipcRenderer.invoke("reminders:markCompleted", reminderId, isCompleted),
    deleteReminder: (reminderId) => ipcRenderer.invoke("reminders:delete", reminderId),
    getSoIdBySOReminderId: (reminderId) => ipcRenderer.invoke("reminders:getSoIdBySOReminderId", reminderId),
    syncBatteryReminders: () => ipcRenderer.invoke("reminders:syncBatteryReminders"),
    syncTyreExpiryReminders: () => ipcRenderer.invoke("reminders:syncTyreExpiryReminders")
  },

  notifications: {
    getNotifications: () => ipcRenderer.invoke("notifications:getAll"),
    getNotificationById: (notificationId) => ipcRenderer.invoke("notifications:getById", notificationId),
    getNotificationByCode: (code) => ipcRenderer.invoke("notifications:getByCode", code),
    createNotification: (data) => ipcRenderer.invoke("notifications:create", data),
    updateNotification: (notificationId, data) =>
      ipcRenderer.invoke("notifications:update", notificationId, data),
    deleteNotification: (notificationId) => ipcRenderer.invoke("notifications:delete", notificationId),
    deleteAllNotifications: () => ipcRenderer.invoke("notifications:deleteAll")
  },

  errorAuditLogs: {
    getErrorAuditLogs: (options) => ipcRenderer.invoke("errorAuditLogs:getAll", options)
  },

  errorReporter: {
    report: (payload) => ipcRenderer.invoke("errors:reportRenderer", payload)
  },

  storageLocations: {
    suggest: (field, query) => ipcRenderer.invoke("storageLocations:suggest", field, query),
    getStorageLocations: () => ipcRenderer.invoke("storageLocations:getAll"),
    getStorageLocationsByBranch: (branchId, productTypeId) => ipcRenderer.invoke("storageLocations:getByBranch", branchId, productTypeId),
    getStorageLocationsByLocationType: (locationTypeId) => ipcRenderer.invoke("storageLocations:getByLocationType", locationTypeId),
    getStorageLocationById: (id) => ipcRenderer.invoke("storageLocations:getById", id),
    createStorageLocation: (data) => ipcRenderer.invoke("storageLocations:create", data),
    updateStorageLocation: (id, data) => ipcRenderer.invoke("storageLocations:update", id, data),
    deleteStorageLocation: (id) => ipcRenderer.invoke("storageLocations:delete", id)
  },

  storageLocationTypes: {
    suggest: (field, query) => ipcRenderer.invoke("storageLocationTypes:suggest", field, query),
    getStorageLocationTypes: () => ipcRenderer.invoke("storageLocationTypes:getAll"),
    getStorageLocationTypeById: (id) => ipcRenderer.invoke("storageLocationTypes:getById", id),
    createStorageLocationType: (data) => ipcRenderer.invoke("storageLocationTypes:create", data),
    updateStorageLocationType: (id, data) => ipcRenderer.invoke("storageLocationTypes:update", id, data),
    deleteStorageLocationType: (id) => ipcRenderer.invoke("storageLocationTypes:delete", id)
  },

  branches: {
    suggest: (field, query) => ipcRenderer.invoke("branches:suggest", field, query),
    getBranches: () => ipcRenderer.invoke("branches:getAll"),
    getBranchById: (id) => ipcRenderer.invoke("branches:getById", id),
    createBranch: (data) => ipcRenderer.invoke("branches:create", data),
    updateBranch: (id, data) => ipcRenderer.invoke("branches:update", id, data),
    deleteBranch: (id) => ipcRenderer.invoke("branches:delete", id)
  },

  storageManagers: {
    getStorageManagers: () => ipcRenderer.invoke("storageManagers:getAll"),
    getStorageManagersByLocation: (locationId) => ipcRenderer.invoke("storageManagers:getByLocation", locationId),
    getStorageManagerById: (id) => ipcRenderer.invoke("storageManagers:getById", id),
    getStorageManagersByTyreId: (tyreId) => ipcRenderer.invoke("storageManagers:getByTyreId", tyreId),
    getBatchesByTyreId: (tyreId) => ipcRenderer.invoke("storageManagers:getBatchesByTyreId", tyreId),
    getBatchesByStorageManagerId: (id) => ipcRenderer.invoke("storageManagers:getBatchesByStorageManagerId", id),
    getBatchesByLocation: (locationId) => ipcRenderer.invoke("storageManagers:getBatchesByLocation", locationId),
    createStorageManager: (data) => ipcRenderer.invoke("storageManagers:create", data),
    updateStorageManager: (id, data) => ipcRenderer.invoke("storageManagers:update", id, data),
    deleteStorageManager: (id) => ipcRenderer.invoke("storageManagers:delete", id)
  },

  consumables: {
    suggest: (field, query) => ipcRenderer.invoke("consumables:suggest", field, query),
    getConsumables: () => ipcRenderer.invoke("consumables:getAll"),
    getConsumableById: (id) => ipcRenderer.invoke("consumables:getById", id),
      getConsumablesByCategory: (category) => ipcRenderer.invoke("consumables:getByCategory", category),
      getConsumablesWithStock: () => ipcRenderer.invoke("consumables:getWithStock"),
      getLowStockCount: () => ipcRenderer.invoke("consumables:getLowStockCount"),
    createConsumable: (data) => ipcRenderer.invoke("consumables:create", data),
    updateConsumable: (id, data) => ipcRenderer.invoke("consumables:update", id, data),
    deleteConsumable: (id) => ipcRenderer.invoke("consumables:delete", id)
  },

  consumableLocations: {
    suggest: (field, query) => ipcRenderer.invoke("consumableLocations:suggest", field, query),
    getConsumableLocations: () => ipcRenderer.invoke("consumableLocations:getAll"),
    getConsumableLocationsByBranch: (branchId) => ipcRenderer.invoke("consumableLocations:getByBranch", branchId),
    getConsumableLocationById: (id) => ipcRenderer.invoke("consumableLocations:getById", id),
    createConsumableLocation: (data) => ipcRenderer.invoke("consumableLocations:create", data),
    updateConsumableLocation: (id, data) => ipcRenderer.invoke("consumableLocations:update", id, data),
    deleteConsumableLocation: (id) => ipcRenderer.invoke("consumableLocations:delete", id)
  },

  batteryLocations: {
    suggest: (field, query) => ipcRenderer.invoke("batteryLocations:suggest", field, query),
    getBatteryLocations: () => ipcRenderer.invoke("batteryLocations:getAll"),
    getBatteryLocationsByBranch: (branchId) => ipcRenderer.invoke("batteryLocations:getByBranch", branchId),
    getBatteryLocationById: (id) => ipcRenderer.invoke("batteryLocations:getById", id),
    createBatteryLocation: (data) => ipcRenderer.invoke("batteryLocations:create", data),
    updateBatteryLocation: (id, data) => ipcRenderer.invoke("batteryLocations:update", id, data),
    deleteBatteryLocation: (id) => ipcRenderer.invoke("batteryLocations:delete", id)
  },

  consumableStorageManagers: {
    getConsumableStorageManagers: () => ipcRenderer.invoke("consumableStorageManagers:getAll"),
    getConsumableStorageManagersByLocation: (locationId) => ipcRenderer.invoke("consumableStorageManagers:getByLocation", locationId),
    getConsumableStorageManagerById: (id) => ipcRenderer.invoke("consumableStorageManagers:getById", id),
    createConsumableStorageManager: (data) => ipcRenderer.invoke("consumableStorageManagers:create", data),
    updateConsumableStorageManager: (id, data) => ipcRenderer.invoke("consumableStorageManagers:update", id, data),
    deleteConsumableStorageManager: (id) => ipcRenderer.invoke("consumableStorageManagers:delete", id)
  },

  stockSnapshots: {
    getStockSnapshots: () => ipcRenderer.invoke("stockSnapshots:getAll"),
    getStockSnapshotByTyreId: (tyreId) => ipcRenderer.invoke("stockSnapshots:getByTyreId", tyreId),
    getUnifiedPaged: (options) => ipcRenderer.invoke("stockSnapshots:getUnifiedPaged", options),
  },
  productStorage: {
    getPaged: (options) => ipcRenderer.invoke("productStorage:getPaged", options),
    getByProductIds: (productIds) => ipcRenderer.invoke("productStorage:getByProductIds", productIds),
    listBatches: (storageId, options) => ipcRenderer.invoke("productStorage:listBatches", storageId, options),
    listBatchesByStorageIds: (storageIds, options) =>
      ipcRenderer.invoke("productStorage:listBatchesByStorageIds", storageIds, options),
    stockIn: (payload) => ipcRenderer.invoke("productStorage:stockIn", payload),
    stockOut: (payload) => ipcRenderer.invoke("productStorage:stockOut", payload),
    reserve: (payload) => ipcRenderer.invoke("productStorage:reserve", payload),
    releaseReservation: (payload) => ipcRenderer.invoke("productStorage:releaseReservation", payload),
    updateRechargeDate: (payload) => ipcRenderer.invoke("productStorage:updateRechargeDate", payload),
  },

  tyres: {
    suggest: (field, query) => ipcRenderer.invoke("tyres:suggest", field, query),
    getTyres: () => ipcRenderer.invoke("tyres:getAll"),
    getTyresWithAvailableQuantity: () => ipcRenderer.invoke("tyres:getAllWithAvailableQuantity"),
    searchTyresWithAvailableQuantity: (params) => ipcRenderer.invoke("tyres:searchWithAvailableQuantity", params),
    getLowStockCount: () => ipcRenderer.invoke("tyres:getLowStockCount"),
    getTyreById: (tyreId) => ipcRenderer.invoke("tyres:getById", tyreId),
    getTyreByIdWithAvailableQuantity: (tyreId) => ipcRenderer.invoke("tyres:getByIdWithAvailableQuantity", tyreId),
    createTyre: (data) => ipcRenderer.invoke("tyres:create", data),
    updateTyre: (tyreId, data) => ipcRenderer.invoke("tyres:update", tyreId, data),
    deleteTyre: (tyreId) => ipcRenderer.invoke("tyres:delete", tyreId)
  },

  tyreSuppliers: {
    getSuppliersByTyreId: (tyreId) => ipcRenderer.invoke("tyreSuppliers:getSuppliersByTyreId", tyreId),
    createTyreSupplier: (data) => ipcRenderer.invoke("tyreSuppliers:create", data)
  },

  batteries: {
    suggest: (field, query) => ipcRenderer.invoke("batteries:suggest", field, query),
    getBatteries: () => ipcRenderer.invoke("batteries:getAll"),
    getBatteriesWithAvailableQuantity: () => ipcRenderer.invoke("batteries:getAllWithAvailableQuantity"),
    searchBatteriesWithAvailableQuantity: (params) => ipcRenderer.invoke("batteries:searchWithAvailableQuantity", params),
    getLowStockCount: () => ipcRenderer.invoke("batteries:getLowStockCount"),
    getBatteryById: (batteryId) => ipcRenderer.invoke("batteries:getById", batteryId),
    getBatteryByIdWithAvailableQuantity: (batteryId) => ipcRenderer.invoke("batteries:getByIdWithAvailableQuantity", batteryId),
    createBattery: (data) => ipcRenderer.invoke("batteries:create", data),
    updateBattery: (batteryId, data) => ipcRenderer.invoke("batteries:update", batteryId, data),
    deleteBattery: (batteryId) => ipcRenderer.invoke("batteries:delete", batteryId)
  },

  batterySuppliers: {
    getSuppliersByBatteryId: (batteryId) => ipcRenderer.invoke("batterySuppliers:getSuppliersByBatteryId", batteryId),
    createBatterySupplier: (data) => ipcRenderer.invoke("batterySuppliers:create", data)
  },

  batteryStorageManagers: {
    getBatteryStorageManagers: () => ipcRenderer.invoke("batteryStorageManagers:getAll"),
    getBatteryStorageManagersByLocation: (locationId) =>
      ipcRenderer.invoke("batteryStorageManagers:getByLocation", locationId),
    getBatteryStorageManagerById: (id) =>
      ipcRenderer.invoke("batteryStorageManagers:getById", id),
    getBatteryStorageManagersByBatteryId: (batteryId) =>
      ipcRenderer.invoke("batteryStorageManagers:getByBatteryId", batteryId),
    getBatchesByBatteryId: (batteryId) =>
      ipcRenderer.invoke("batteryStorageManagers:getBatchesByBatteryId", batteryId),
    getBatchesByStorageManagerId: (id) =>
      ipcRenderer.invoke("batteryStorageManagers:getBatchesByStorageManagerId", id),
    getBatchesByLocation: (locationId) =>
      ipcRenderer.invoke("batteryStorageManagers:getBatchesByLocation", locationId),
    getStorageLocationsByBranch: (branchId) =>
      ipcRenderer.invoke("batteryStorageManagers:getLocationsByBranch", branchId),
    getStorageLocationById: (id) =>
      ipcRenderer.invoke("batteryStorageManagers:getLocationById", id),
    createBatteryStorageManager: (data) =>
      ipcRenderer.invoke("batteryStorageManagers:create", data),
    updateBatteryStorageManager: (id, data) =>
      ipcRenderer.invoke("batteryStorageManagers:update", id, data),
    deleteBatteryStorageManager: (id) =>
      ipcRenderer.invoke("batteryStorageManagers:delete", id),
    createBatch: (storageManagerId, data) =>
      ipcRenderer.invoke("batteryStorageManagers:createBatch", storageManagerId, data),
    updateBatch: (id, data) =>
      ipcRenderer.invoke("batteryStorageManagers:updateBatch", id, data),
    deleteBatch: (id) =>
      ipcRenderer.invoke("batteryStorageManagers:deleteBatch", id),
  },

  so: {
    getSOs: (category) => ipcRenderer.invoke("so:getAll", category),
    getSOsPaged: (params) => ipcRenderer.invoke("so:getPaged", params),
    getTodaySalesSummary: (date) => ipcRenderer.invoke("so:getTodaySalesSummary", date),
    getSalesTrendSummary: (fromDate, toDate) => ipcRenderer.invoke("so:getSalesTrendSummary", fromDate, toDate),
    getSOById: (soId) => ipcRenderer.invoke("so:getById", soId),
    getTyresBySoId: (soId) => ipcRenderer.invoke("so:getTyresBySoId", soId),
    getBatteriesBySoId: (soId) => ipcRenderer.invoke("so:getBatteriesBySoId", soId),
    getWarehouseDispatch: (soId) => ipcRenderer.invoke("so:getWarehouseDispatch", soId),
    getDeliveryWarehouseDispatch: (soId, deliveryId) => ipcRenderer.invoke("so:getDeliveryWarehouseDispatch", soId, deliveryId),
    getDeliveryProgress: (soId) => ipcRenderer.invoke("so:getDeliveryProgress", soId),
    getDeliveryProgressBatch: (soIds) => ipcRenderer.invoke("so:getDeliveryProgressBatch", soIds),
    getDeliveries: (soId) => ipcRenderer.invoke("so:getDeliveries", soId),
    getDeliveryById: (deliveryId) => ipcRenderer.invoke("so:getDeliveryById", deliveryId),
    getGatePasses: () => ipcRenderer.invoke("so:getGatePasses"),
    getPendingGatePasses: () => ipcRenderer.invoke("so:getPendingGatePasses"),
    recordDelivery: (soId, payload) => ipcRenderer.invoke("so:recordDelivery", soId, payload),
    issueDeliveryGatePass: (soId, deliveryId, options) => ipcRenderer.invoke("so:issueDeliveryGatePass", soId, deliveryId, options),
    createSO: (data) => ipcRenderer.invoke("so:create", data),
    createSOWithAutoPO: (data) => ipcRenderer.invoke("so:createWithAutoPO", data),
    updateSO: (soId, data) => ipcRenderer.invoke("so:update", soId, data),
    deleteSO: (soId) => ipcRenderer.invoke("so:delete", soId),
    makeAPaymentForSo: (soId, data) => ipcRenderer.invoke("so:makeAPayment", soId, data),
    completeChequePayment: (soId, paymentId) => ipcRenderer.invoke("so:completeChequePayment", soId, paymentId),
    createReturn: (soId, data) => ipcRenderer.invoke("so:createReturn", soId, data),
    getReturnsBySoId: (soId) => ipcRenderer.invoke("so:getReturnsBySoId", soId),
    getAllocationsBySoTyreId: (soTyreId) => ipcRenderer.invoke("so:getAllocationsBySoTyreId", soTyreId),
    getAllocationsBySoBatteryId: (soBatteryId) => ipcRenderer.invoke("so:getAllocationsBySoBatteryId", soBatteryId),
    completeSO: (soId) => ipcRenderer.invoke("so:complete", soId)
  },

  paymentReceipt: {
    // Browsers only open file pickers during a user gesture, so the picker is
    // opened here (UI thread) before handing the file to the backend.
    choose: async () => {
      const [file] = await pickFiles({ multiple: false, accept: RECEIPT_ACCEPT })
      if (!file) return null
      return ipcRenderer.invoke("paymentReceipt:saveFromPath", webUtils.getPathForFile(file))
    },
    chooseMultiple: async () => {
      const files = await pickFiles({ multiple: true, accept: RECEIPT_ACCEPT })
      const results = []
      for (const file of files) {
        results.push(await ipcRenderer.invoke("paymentReceipt:saveFromPath", webUtils.getPathForFile(file)))
      }
      return results
    },
    saveFromPath: (sourcePath) => ipcRenderer.invoke("paymentReceipt:saveFromPath", sourcePath),
    read: (meta) => ipcRenderer.invoke("paymentReceipt:read", meta),
    open: (meta) => ipcRenderer.invoke("paymentReceipt:open", meta),
    delete: (meta) => ipcRenderer.invoke("paymentReceipt:delete", meta),
    attach: (payload) => ipcRenderer.invoke("paymentReceipt:attach", payload),
    remove: (payload) => ipcRenderer.invoke("paymentReceipt:remove", payload)
  },

  getPathForFile: (file) => webUtils.getPathForFile(file),

  soCustomers: {
    getSoCustomers: () => ipcRenderer.invoke("soCustomers:getAll"),
    getSoCustomerByPair: (soId, customerId) => ipcRenderer.invoke("soCustomers:getByPair", soId, customerId),
    createSoCustomer: (data) => ipcRenderer.invoke("soCustomers:create", data),
    updateSoCustomer: (currentSoId, currentCustomerId, data) => ipcRenderer.invoke("soCustomers:update", currentSoId, currentCustomerId, data),
    deleteSoCustomer: (soId, customerId) => ipcRenderer.invoke("soCustomers:delete", soId, customerId)
  },

  otherServices: {
    getOtherServices: () => ipcRenderer.invoke("otherServices:getAll"),
    getOtherServiceById: (osId) => ipcRenderer.invoke("otherServices:getById", osId),
    createOtherService: (data) => ipcRenderer.invoke("otherServices:create", data),
    updateOtherService: (osId, data) => ipcRenderer.invoke("otherServices:update", osId, data),
    deleteOtherService: (osId) => ipcRenderer.invoke("otherServices:delete", osId),
    makeAPaymentForOS: (osId, data) => ipcRenderer.invoke("otherServices:makeAPayment", osId, data),
    completeChequePayment: (osId, paymentId) => ipcRenderer.invoke("otherServices:completeChequePayment", osId, paymentId),
    completeOtherService: (osId) => ipcRenderer.invoke("otherServices:complete", osId),
  },

  invoices: {
    getInvoices: () => ipcRenderer.invoke("invoice:getAll"),
    getOutstandingInvoices: () => ipcRenderer.invoke("invoice:getOutstanding"),
    getInvoiceById: (invoiceId) => ipcRenderer.invoke("invoice:getById", invoiceId),
    getBySource: (sourceType, sourceId) => ipcRenderer.invoke("invoice:getBySource", sourceType, sourceId),
    getBySourceIds: (sourceType, sourceIds) => ipcRenderer.invoke("invoice:getBySourceIds", sourceType, sourceIds),
    generateFromSO: (soId) => ipcRenderer.invoke("invoice:generateFromSO", soId),
    generateFromDAG: (dagId) => ipcRenderer.invoke("invoice:generateFromDAG", dagId),
    generateFromOtherService: (osId) => ipcRenderer.invoke("invoice:generateFromOtherService", osId),
    generateFromDelivery: (deliveryId) => ipcRenderer.invoke("invoice:generateFromDelivery", deliveryId),
    createDirect: (data) => ipcRenderer.invoke("invoice:createDirect", data),
    updateInvoice: (invoiceId, data) => ipcRenderer.invoke("invoice:update", invoiceId, data),
    cancelInvoice: (invoiceId, data) => ipcRenderer.invoke("invoice:cancel", invoiceId, data),
    createCreditNote: (invoiceId, data) => ipcRenderer.invoke("invoice:createCreditNote", invoiceId, data),
    recordPayment: (invoiceId, data) => ipcRenderer.invoke("invoice:recordPayment", invoiceId, data),
  },

  soTyres: {
    getSoTyres: () => ipcRenderer.invoke("soTyres:getAll"),
    getSoTyreByPair: (soId, tyreId) => ipcRenderer.invoke("soTyres:getByPair", soId, tyreId),
    createSoTyre: (data) => ipcRenderer.invoke("soTyres:create", data),
    updateSoTyre: (soId, tyreId, data) => ipcRenderer.invoke("soTyres:update", soId, tyreId, data),
    deleteSoTyre: (soId, tyreId) => ipcRenderer.invoke("soTyres:delete", soId, tyreId)
  },

  po: {
    getPOs: (category) => ipcRenderer.invoke("po:getAll", category),
    getPaged: (filters) => ipcRenderer.invoke("po:getPaged", filters ?? {}),
    getPendingPOCount: (category) => ipcRenderer.invoke("po:getPendingPOCount", category),
    getPOById: (id) => ipcRenderer.invoke("po:getById", id),
    createPO: (data) => ipcRenderer.invoke("po:create", data),
    createStandalonePO: (data) => ipcRenderer.invoke("po:createStandalone", data),
    createUnified: (data) => ipcRenderer.invoke("po:createUnified", data),
    updatePO: (id, data) => ipcRenderer.invoke("po:update", id, data),
    updateStandalonePO: (id, data) => ipcRenderer.invoke("po:updateStandalone", id, data),
    updateUnified: (id, data) => ipcRenderer.invoke("po:updateUnified", id, data),
    deletePO: (id) => ipcRenderer.invoke("po:delete", id),
    updateSupplierApproval: (id, isApproved) => ipcRenderer.invoke("po:updateSupplierApproval", id, isApproved),
    updateItemSupplierApproval: (id, isApproved) => ipcRenderer.invoke("po:updateItemSupplierApproval", id, isApproved),
    reassignItemSupplier: (id, payload) => ipcRenderer.invoke("po:reassignItemSupplier", id, payload),
    updateSupplierDeliveryDate: (id, dates) => ipcRenderer.invoke("po:updateSupplierDeliveryDate", id, dates),
    updateItemSupplierDeliveryDates: (id, dates) => ipcRenderer.invoke("po:updateItemSupplierDeliveryDates", id, dates),
    setSupplierExpectedDeliveryDate: (id, expectedDeliveryDate) => ipcRenderer.invoke("po:setSupplierExpectedDeliveryDate", id, expectedDeliveryDate),
    setSupplierActualDeliveryDate: (id, actualDeliveryDate) => ipcRenderer.invoke("po:setSupplierActualDeliveryDate", id, actualDeliveryDate),
    updatePOStatus: (id, statusCode) => ipcRenderer.invoke("po:updateStatus", id, statusCode),
    allocateLocation: (payloads) => ipcRenderer.invoke("po:allocateLocation", payloads),
    allocateItemLocations: (payloads) => ipcRenderer.invoke("po:allocateItemLocations", payloads),
  },

  poTyres: {
    getPoTyres: () => ipcRenderer.invoke("poTyres:getAll"),
    getPoTyreByPair: (poId, tyreId) => ipcRenderer.invoke("poTyres:getByPair", poId, tyreId),
    createPoTyre: (data) => ipcRenderer.invoke("poTyres:create", data),
    updatePoTyre: (poId, tyreId, data) => ipcRenderer.invoke("poTyres:update", poId, tyreId, data),
    updatePoTyreStatus: (poTyresId, statusCode) => ipcRenderer.invoke("poTyres:updateStatus", poTyresId, statusCode),
    deletePoTyre: (poId, tyreId) => ipcRenderer.invoke("poTyres:delete", poId, tyreId),
    getPoTyreBatches: (poTyresId) => ipcRenderer.invoke("poTyres:getBatches", poTyresId),
    savePoTyreBatches: (poTyresId, batches) => ipcRenderer.invoke("poTyres:saveBatches", poTyresId, batches),
    getPoTyreBatchStatusByPoId: (poId) => ipcRenderer.invoke("poTyres:getBatchStatusByPoId", poId),
  },

  manufactureOrders: {
    getManufactureOrders: () => ipcRenderer.invoke("manufactureOrders:getAll"),
    getManufactureOrderById: (id) => ipcRenderer.invoke("manufactureOrders:getById", id),
    createManufactureOrder: (data) => ipcRenderer.invoke("manufactureOrders:create", data),
    updateManufactureOrder: (id, data) => ipcRenderer.invoke("manufactureOrders:update", id, data),
    deleteManufactureOrder: (id) => ipcRenderer.invoke("manufactureOrders:delete", id)
  },

  dag: {
    getDAGs: () => ipcRenderer.invoke("dag:getAll"),
    getDAGById: (id) => ipcRenderer.invoke("dag:getById", id),
    getDetailedDAGById: (id) => ipcRenderer.invoke("dag:getDetailedById", id),
    createDAG: (data) => ipcRenderer.invoke("dag:create", data),
    createDAGWithTyres: (data) => ipcRenderer.invoke("dag:createWithTyres", data),
    processPayments: (id, payments) => ipcRenderer.invoke("dag:processPayments", id, payments),
    sellTyres: (id, payload) => ipcRenderer.invoke("dag:sellTyres", id, payload),
    updateDAG: (id, data) => ipcRenderer.invoke("dag:update", id, data),
    updateDAGTyreSerialCost: (id, cost) => ipcRenderer.invoke("dag:updateTyreSerialCost", id, cost),
    deleteDAG: (id) => ipcRenderer.invoke("dag:delete", id),
    issueGatePass: (id) => ipcRenderer.invoke("dag:issueGatePass", id),
    updateDAGStatus: (id, statusCode) => ipcRenderer.invoke("dag:updateStatus", id, statusCode),
    markDAGArrived: (id) => ipcRenderer.invoke("dag:markArrived", id),
    markDAGArriving: (id, deliveryDate) => ipcRenderer.invoke("dag:markArriving", id, deliveryDate),
    updateDAGDeliveryDate: (id, deliveryDate) => ipcRenderer.invoke("dag:updateDeliveryDate", id, deliveryDate),
    assignContractor: (id, payload) => ipcRenderer.invoke("dag:assignContractor", id, payload),
    updateContractorApproval: (approvalId, approvalStatus) =>
      ipcRenderer.invoke("dag:updateContractorApproval", approvalId, approvalStatus),
    getContractorApprovals: (id) => ipcRenderer.invoke("dag:getContractorApprovals", id),
    completeChequePayment: (id, paymentId) => ipcRenderer.invoke("dag:completeChequePayment", id, paymentId),
  },

  dagTyres: {
    getDAGTyres: () => ipcRenderer.invoke("dagTyres:getAll"),
    getDAGTyresByDAGId: (dagId) => ipcRenderer.invoke("dagTyres:getByDagId", dagId),
    getDAGTyreById: (id) => ipcRenderer.invoke("dagTyres:getById", id),
    createDAGTyre: (data) => ipcRenderer.invoke("dagTyres:create", data),
    updateDAGTyre: (id, data) => ipcRenderer.invoke("dagTyres:update", id, data),
    deleteDAGTyre: (id) => ipcRenderer.invoke("dagTyres:delete", id)
  },

  dagGatePass: {
    getDAGGatePasses: () => ipcRenderer.invoke("dagGatePass:getAll"),
    getDAGGatePassById: (id) => ipcRenderer.invoke("dagGatePass:getById", id),
    getDAGGatePassByDAGId: (dagId) => ipcRenderer.invoke("dagGatePass:getByDAGId", dagId),
    createDAGGatePass: (data) => ipcRenderer.invoke("dagGatePass:create", data),
    updateDAGGatePass: (id, data) => ipcRenderer.invoke("dagGatePass:update", id, data),
    deleteDAGGatePass: (id) => ipcRenderer.invoke("dagGatePass:delete", id)
  },

  statuses: {
    getStatuses: () => ipcRenderer.invoke("statuses:getAll"),
    getStatusById: (id) => ipcRenderer.invoke("statuses:getById", id),
    getStatusByCode: (statusCode) => ipcRenderer.invoke("statuses:getByCode", statusCode)
  },

  bankDetails: {
    suggest: (field, query) => ipcRenderer.invoke("bankDetails:suggest", field, query),
    getBankDetails: () => ipcRenderer.invoke("bank-details:get-all"),
    getBankDetailById: (id) => ipcRenderer.invoke("bank-details:get-by-id", id),
    createBankDetail: (payload) => ipcRenderer.invoke("bank-details:create", payload),
    updateBankDetail: (id, payload) => ipcRenderer.invoke("bank-details:update", id, payload),
    deleteBankDetail: (id) => ipcRenderer.invoke("bank-details:delete", id)
  },

  reminderEvents: {
    onChanged: (callback) => {
      ipcRenderer.on("reminder-changed", (_, payload) => {
        callback(payload);
      });
    },

    removeAllListeners: () => {
      ipcRenderer.removeAllListeners("reminder-changed");
    }
  },

  notificationEvents: {
    onChanged: (callback) => {
      const listener = (_, payload) => {
        callback(payload);
      };

      ipcRenderer.on("notification-changed", listener);

      return () => {
        ipcRenderer.removeListener("notification-changed", listener);
      };
    },

    inquiryNotification: (callback) => {

      const listener = (_, payload) => {
        callback(payload);
      };

      ipcRenderer.on(
        "inquiry-notification",
        listener
      );

      return () => {
        ipcRenderer.removeListener(
          "inquiry-notification",
          listener
        );
      };
    },

    removeAllListeners: () => {
      ipcRenderer.removeAllListeners("notification-changed");
      ipcRenderer.removeAllListeners("inquiry-notification");
    }
  },

  chequePayments: {
    getChequePaymentByPaymentId: (
      paymentId
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:getByPaymentId",
        paymentId
      ),

    createChequePayment: (
      payload
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:create",
        payload
      ),

    deleteChequePaymentByPaymentId: (
      paymentId
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:deleteByPaymentId",
        paymentId
      ),

    getSoIdByChequeReminderId: (
      chequeReminderId
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:getSoIdByChequeReminderId",
        chequeReminderId
      ),

    getDagIdByChequeReminderId: (
      chequeReminderId
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:getDagIdByChequeReminderId",
        chequeReminderId
      ),

    getEntityByChequeReminderId: (
      chequeReminderId
    ) =>
      ipcRenderer.invoke(
        "cheque-payment:getEntityByChequeReminderId",
        chequeReminderId
      ),
  },

  printer: {
    getAll: () => ipcRenderer.invoke("printer:getAll"),
    testPrint: (printerName) => ipcRenderer.invoke("printer:testPrint", printerName),
    getSelected: () => ipcRenderer.invoke("printer:getSelected"),
    setSelected: (name) => ipcRenderer.invoke("printer:setSelected", name),
    clearSelected: () => ipcRenderer.invoke("printer:clearSelected"),
    printTemplate: (templateName, data, deviceName) => ipcRenderer.invoke("printer:printTemplate", templateName, data, deviceName),
    downloadTemplatePdf: (templateName, data, defaultFileName) => ipcRenderer.invoke("printer:downloadTemplatePdf", templateName, data, defaultFileName),
  },

  auth: {
    login: (data) => ipcRenderer.invoke("auth-login", data),

    getUser: () => ipcRenderer.invoke("auth:getUser"),

    clearUser: () => ipcRenderer.invoke("auth:clearUser"),

    changePassword: (currentPassword, newPassword) =>
      ipcRenderer.invoke("auth:changePassword", currentPassword, newPassword),

    onUnauthorized: registerUnauthorizedListener
  },

    goodsReceipts: {
      getByPOId: (poId) => ipcRenderer.invoke("goodsReceipts:getByPO", poId),
      getPending: (filters) => ipcRenderer.invoke("goodsReceipts:getPending", filters ?? {}),
      getPendingPaged: (filters) => ipcRenderer.invoke("goodsReceipts:getPendingPaged", filters ?? {}),
      post: (payload) => ipcRenderer.invoke("goodsReceipts:post", payload),
      getPendingDag: () => ipcRenderer.invoke("goodsReceipts:getPendingDag"),
      postDag: (payload) => ipcRenderer.invoke("goodsReceipts:postDag", payload),
    },

  salesReturn: {
    createRequest: (data) => ipcRenderer.invoke("salesReturn:createRequest", data),
    inspectAndApprove: (data) => ipcRenderer.invoke("salesReturn:inspectAndApprove", data),
    receiveToQuarantine: (data) => ipcRenderer.invoke("salesReturn:receiveToQuarantine", data),
    transferToSaleable: (data) => ipcRenderer.invoke("salesReturn:transferToSaleable", data),
    moveToScrapOrSupplier: (data) => ipcRenderer.invoke("salesReturn:moveToScrapOrSupplier", data),
    reject: (data) => ipcRenderer.invoke("salesReturn:reject", data),
    linkExchangeSalesOrder: (data) => ipcRenderer.invoke("salesReturn:linkExchangeSalesOrder", data),
    list: () => ipcRenderer.invoke("salesReturn:list"),
    getById: (salesReturnId) => ipcRenderer.invoke("salesReturn:getById", salesReturnId),
    getDetails: (salesReturnId) => ipcRenderer.invoke("salesReturn:getDetails", salesReturnId),
  },

  quarantine: {
    receiveToQuarantine: (data) => ipcRenderer.invoke("quarantine:receiveToQuarantine", data),
    transferToSaleable: (data) => ipcRenderer.invoke("quarantine:transferToSaleable", data),
    moveToScrapOrSupplier: (data) => ipcRenderer.invoke("quarantine:moveToScrapOrSupplier", data),
  },

  creditNote: {
    create: (data) => ipcRenderer.invoke("creditNote:create", data),
    generateFromSalesReturn: (salesReturnId) => ipcRenderer.invoke("creditNote:generateFromSalesReturn", salesReturnId),
    approve: (id) => ipcRenderer.invoke("creditNote:approve", id),
    cancel: (id, reason) => ipcRenderer.invoke("creditNote:cancel", id, reason),
    createRefund: (creditNoteId, data) => ipcRenderer.invoke("creditNote:createRefund", creditNoteId, data),
    completeRefund: (refundId) => ipcRenderer.invoke("creditNote:completeRefund", refundId),
    failRefund: (refundId, reason) => ipcRenderer.invoke("creditNote:failRefund", refundId, reason),
    cancelRefund: (refundId, reason) => ipcRenderer.invoke("creditNote:cancelRefund", refundId, reason),
    issueStoreCredit: (creditNoteId) => ipcRenderer.invoke("creditNote:issueStoreCredit", creditNoteId),
    applyCustomerCredit: (customerId, invoiceId, amount) => ipcRenderer.invoke("creditNote:applyCustomerCredit", customerId, invoiceId, amount),
    getById: (id) => ipcRenderer.invoke("creditNote:getById", id),
    getByInvoiceId: (invoiceId) => ipcRenderer.invoke("creditNote:getByInvoiceId", invoiceId),
    getBySalesReturnId: (salesReturnId) => ipcRenderer.invoke("creditNote:getBySalesReturnId", salesReturnId),
    getCustomerCredit: (customerId) => ipcRenderer.invoke("creditNote:getCustomerCredit", customerId),
    getCustomerCreditTransactions: (customerId, limit) => ipcRenderer.invoke("creditNote:getCustomerCreditTransactions", customerId, limit),
    getRefundsByCreditNoteId: (creditNoteId) => ipcRenderer.invoke("creditNote:getRefundsByCreditNoteId", creditNoteId),
    getRefundsBySalesReturnId: (salesReturnId) => ipcRenderer.invoke("creditNote:getRefundsBySalesReturnId", salesReturnId),
    getPendingRefunds: () => ipcRenderer.invoke("creditNote:getPendingRefunds"),
    getRefundMethods: () => ipcRenderer.invoke("creditNote:getRefundMethods"),
    getCustomerCredit: (customerId) => ipcRenderer.invoke("creditNote:getCustomerCredit", customerId),
  },

  violations: {
    getBySoId: (soId) => ipcRenderer.invoke("violations:getBySoId", soId),
    getByInquiryId: (inquiryId) => ipcRenderer.invoke("violations:getByInquiryId", inquiryId),
    getByPreSaleId: (preSaleId) => ipcRenderer.invoke("violations:getByPreSaleId", preSaleId),
    getByTyreId: (soTyreId) => ipcRenderer.invoke("violations:getByTyreId", soTyreId),
    getAll: (filters) => ipcRenderer.invoke("violations:getAll", filters),
    getPending: () => ipcRenderer.invoke("violations:getPending"),
    getById: (violationId) => ipcRenderer.invoke("violations:getById", violationId),
    approve: (violationId, payload) => ipcRenderer.invoke("violations:approve", violationId, payload),
    reject: (violationId, rejectReason) => ipcRenderer.invoke("violations:reject", violationId, { rejectReason }),
    create: (data) => ipcRenderer.invoke("violations:create", data),
    getDOTsByViolationId: (violationId) => ipcRenderer.invoke("violations:getDOTsByViolationId", violationId),
  },

  reports: {
    getOverview: (params) => ipcRenderer.invoke("reports:getOverview", params),
    getTransactions: (params) => ipcRenderer.invoke("reports:getTransactions", params),
    getUnifiedStockValuationAndExpiry: (params) => ipcRenderer.invoke("reports:getUnifiedStockValuationAndExpiry", params),
    exportToCsv: (params) => ipcRenderer.invoke("reports:exportToCsv", params),
    saveCsv: (params) => ipcRenderer.invoke("reports:saveCsv", params),

    getPoOverview: (params) => ipcRenderer.invoke("reports:getPoOverview", params),
    getPoTransactions: (params) => ipcRenderer.invoke("reports:getPoTransactions", params),
    exportPoToCsv: (params) => ipcRenderer.invoke("reports:exportPoToCsv", params),
    savePoCsv: (params) => ipcRenderer.invoke("reports:savePoCsv", params),

    getCashFlowOverview: (params) => ipcRenderer.invoke("reports:getCashFlowOverview", params),
    getCashFlowLedger: (params) => ipcRenderer.invoke("reports:getCashFlowLedger", params),
    exportCashFlowToCsv: (params) => ipcRenderer.invoke("reports:exportCashFlowToCsv", params),
    saveCashFlowCsv: (params) => ipcRenderer.invoke("reports:saveCashFlowCsv", params),

    getBatteryOverview: (params) => ipcRenderer.invoke("reports:getBatteryOverview", params),
    getBatteryTransactions: (params) => ipcRenderer.invoke("reports:getBatteryTransactions", params),
    exportBatteryToCsv: (params) => ipcRenderer.invoke("reports:exportBatteryToCsv", params),
    saveBatteryCsv: (params) => ipcRenderer.invoke("reports:saveBatteryCsv", params),

    getArAging: (params) => ipcRenderer.invoke("reports:getArAging", params),
    exportArAgingToCsv: (params) => ipcRenderer.invoke("reports:exportArAgingToCsv", params),
    saveArAgingCsv: (params) => ipcRenderer.invoke("reports:saveArAgingCsv", params),

    getApAging: (params) => ipcRenderer.invoke("reports:getApAging", params),
    exportApAgingToCsv: (params) => ipcRenderer.invoke("reports:exportApAgingToCsv", params),
    saveApAgingCsv: (params) => ipcRenderer.invoke("reports:saveApAgingCsv", params),
  },

  // Web edition additions -------------------------------------------------
  salesTarget: {
    getAll: (filters) => ipcRenderer.invoke("salesTarget:getAll", filters),
    getById: (id) => ipcRenderer.invoke("salesTarget:getById", id),
    getMyActiveTargets: () => ipcRenderer.invoke("salesTarget:getMyActiveTargets"),
    create: (payload) => ipcRenderer.invoke("salesTarget:create", payload),
    update: (id, payload) => ipcRenderer.invoke("salesTarget:update", id, payload),
    delete: (id) => ipcRenderer.invoke("salesTarget:delete", id),
    getSalesReps: () => ipcRenderer.invoke("salesTarget:getSalesReps"),
  },

  salesRepPerformance: {
    getLeaderboard: (filters) => ipcRenderer.invoke("salesRepPerformance:getLeaderboard", filters),
    getRepScorecard: (repId, filters) =>
      ipcRenderer.invoke("salesRepPerformance:getRepScorecard", repId, filters),
    getRepCalendar: (repId, options) =>
      ipcRenderer.invoke("salesRepPerformance:getRepCalendar", repId, options),
    getRepDayActivity: (repId, options) =>
      ipcRenderer.invoke("salesRepPerformance:getRepDayActivity", repId, options),
    getRepDrilldown: (repId, filters) =>
      ipcRenderer.invoke("salesRepPerformance:getRepDrilldown", repId, filters),
    exportLeaderboardCsv: (filters) =>
      ipcRenderer.invoke("salesRepPerformance:exportLeaderboardCsv", filters),
    saveLeaderboardCsv: (filters) =>
      ipcRenderer.invoke("salesRepPerformance:saveLeaderboardCsv", filters),
    getMyScorecard: (filters) =>
      ipcRenderer.invoke("salesRepPerformance:getMyScorecard", filters),
    getMyCalendar: (options) =>
      ipcRenderer.invoke("salesRepPerformance:getMyCalendar", options),
    getMyDayActivity: (options) =>
      ipcRenderer.invoke("salesRepPerformance:getMyDayActivity", options),
    getMyDrilldown: (filters) =>
      ipcRenderer.invoke("salesRepPerformance:getMyDrilldown", filters),
  },

  customerCredit: {
    getSnapshot: (customerId, asOfDate) =>
      ipcRenderer.invoke("customerCredit:getSnapshot", customerId, asOfDate),
    evaluateOrder: (payload) =>
      ipcRenderer.invoke("customerCredit:evaluateOrder", payload),
    getStatement: (params) =>
      ipcRenderer.invoke("customerCredit:getStatement", params),
    exportStatementCsv: (params) =>
      ipcRenderer.invoke("customerCredit:exportStatementCsv", params),
    saveStatementCsv: (params) =>
      ipcRenderer.invoke("customerCredit:saveStatementCsv", params),
  },

  stockTransfer: {
    getAll: (filters) => ipcRenderer.invoke("stockTransfer:getAll", filters),
    getById: (id) => ipcRenderer.invoke("stockTransfer:getById", id),
    getSummary: (filters) => ipcRenderer.invoke("stockTransfer:getSummary", filters),
    getAvailableLots: (params) => ipcRenderer.invoke("stockTransfer:getAvailableLots", params),
    create: (payload) => ipcRenderer.invoke("stockTransfer:create", payload),
    createUnified: (payload) => ipcRenderer.invoke("stockTransfer:createUnified", payload),
    dispatch: (id, payload) => ipcRenderer.invoke("stockTransfer:dispatch", id, payload),
    receive: (id, payload) => ipcRenderer.invoke("stockTransfer:receive", id, payload),
    cancel: (id, payload) => ipcRenderer.invoke("stockTransfer:cancel", id, payload),
    exportCsv: (filters) => ipcRenderer.invoke("stockTransfer:exportCsv", filters),
    saveCsv: (filters) => ipcRenderer.invoke("stockTransfer:saveCsv", filters),
  },

  stockAdjustment: {
    getAll: (filters) => ipcRenderer.invoke("stockAdjustment:getAll", filters),
    getById: (id) => ipcRenderer.invoke("stockAdjustment:getById", id),
    getSummary: (filters) => ipcRenderer.invoke("stockAdjustment:getSummary", filters),
    create: (payload) => ipcRenderer.invoke("stockAdjustment:create", payload),
    createUnified: (payload) => ipcRenderer.invoke("stockAdjustment:createUnified", payload),
    approve: (id, payload) => ipcRenderer.invoke("stockAdjustment:approve", id, payload),
    reject: (id, payload) => ipcRenderer.invoke("stockAdjustment:reject", id, payload),
    exportCsv: (filters) => ipcRenderer.invoke("stockAdjustment:exportCsv", filters),
    saveCsv: (filters) => ipcRenderer.invoke("stockAdjustment:saveCsv", filters),
  },

  supplierPayables: {
    getBills: (filters) => ipcRenderer.invoke("supplierPayables:getBills", filters),
    getBillById: (id) => ipcRenderer.invoke("supplierPayables:getBillById", id),
    getBillSummary: (filters) => ipcRenderer.invoke("supplierPayables:getBillSummary", filters),
    getUnbilledGrns: (filters) => ipcRenderer.invoke("supplierPayables:getUnbilledGrns", filters),
    getGrnForBilling: (grnId) => ipcRenderer.invoke("supplierPayables:getGrnForBilling", grnId),
    getSupplierTotals: (supplierId, asOfDate) =>
      ipcRenderer.invoke("supplierPayables:getSupplierTotals", supplierId, asOfDate),
    createBillFromGrn: (payload) => ipcRenderer.invoke("supplierPayables:createBillFromGrn", payload),
    createDirectBill: (payload) => ipcRenderer.invoke("supplierPayables:createDirectBill", payload),
    createDebitNote: (payload) => ipcRenderer.invoke("supplierPayables:createDebitNote", payload),
    cancelBill: (id, payload) => ipcRenderer.invoke("supplierPayables:cancelBill", id, payload),
    exportBillsCsv: (filters) => ipcRenderer.invoke("supplierPayables:exportBillsCsv", filters),
    saveBillsCsv: (filters) => ipcRenderer.invoke("supplierPayables:saveBillsCsv", filters),

    getPayments: (filters) => ipcRenderer.invoke("supplierPayables:getPayments", filters),
    getPaymentById: (id) => ipcRenderer.invoke("supplierPayables:getPaymentById", id),
    recordPayment: (payload) => ipcRenderer.invoke("supplierPayables:recordPayment", payload),
    clearCheque: (id, payload) => ipcRenderer.invoke("supplierPayables:clearCheque", id, payload),
    bounceOrCancelPayment: (id, payload) =>
      ipcRenderer.invoke("supplierPayables:bounceOrCancelPayment", id, payload),
    exportPaymentsCsv: (filters) => ipcRenderer.invoke("supplierPayables:exportPaymentsCsv", filters),
    savePaymentsCsv: (filters) => ipcRenderer.invoke("supplierPayables:savePaymentsCsv", filters),
    getStatement: (params) => ipcRenderer.invoke("supplierPayables:getStatement", params),
    exportStatementCsv: (params) => ipcRenderer.invoke("supplierPayables:exportStatementCsv", params),
    saveStatementCsv: (params) => ipcRenderer.invoke("supplierPayables:saveStatementCsv", params),
  },

  expenses: {
    listCategories: (options) => ipcRenderer.invoke("expense:listCategories", options),
    createCategory: (payload) => ipcRenderer.invoke("expense:createCategory", payload),
    updateCategory: (id, payload) => ipcRenderer.invoke("expense:updateCategory", id, payload),
    toggleCategory: (id, isActive) => ipcRenderer.invoke("expense:toggleCategory", id, isActive),
    getPaged: (filters) => ipcRenderer.invoke("expense:getPaged", filters),
    getById: (id) => ipcRenderer.invoke("expense:getById", id),
    getSummary: (filters) => ipcRenderer.invoke("expense:getSummary", filters),
    create: (payload) => ipcRenderer.invoke("expense:create", payload),
    update: (id, payload) => ipcRenderer.invoke("expense:update", id, payload),
    approve: (id) => ipcRenderer.invoke("expense:approve", id),
    reject: (id) => ipcRenderer.invoke("expense:reject", id),
    markPaid: (id, payload) => ipcRenderer.invoke("expense:markPaid", id, payload),
    voidExpense: (id) => ipcRenderer.invoke("expense:void", id),
    deleteExpense: (id) => ipcRenderer.invoke("expense:delete", id),
    exportCsv: (filters) => ipcRenderer.invoke("expense:exportCsv", filters),
    printVoucher: (id) => ipcRenderer.invoke("expense:printVoucher", id),
  },

  featureFlags: {
    getAll: () => ipcRenderer.invoke("featureFlags:getAll"),
    setFlag: (key, enabled) => ipcRenderer.invoke("featureFlags:setFlag", key, enabled),
    setFlags: (updates) => ipcRenderer.invoke("featureFlags:setFlags", updates),
  },

  profile: {
    getMe: () => ipcRenderer.invoke("profile:getMe"),
    updateMe: (payload) => ipcRenderer.invoke("profile:updateMe", payload),
    getByUserId: (userId) => ipcRenderer.invoke("profile:getByUserId", userId),
  },

  admin: {
    getCloudinaryConfig: () => ipcRenderer.invoke("admin:getCloudinaryConfig"),
    setCloudinaryConfig: (config) => ipcRenderer.invoke("admin:setCloudinaryConfig", config),
    getBusinessConfig: () => ipcRenderer.invoke("admin:getBusinessConfig"),
    setBusinessConfig: (config) => ipcRenderer.invoke("admin:setBusinessConfig", config),
    listUsers: () => ipcRenderer.invoke("admin:listUsers"),
    listRoles: () => ipcRenderer.invoke("admin:listRoles"),
    createUser: (payload) => ipcRenderer.invoke("admin:createUser", payload),
    updateUser: (userId, payload) => ipcRenderer.invoke("admin:updateUser", userId, payload),
    resetPassword: (userId, newPassword) => ipcRenderer.invoke("admin:resetPassword", userId, newPassword),
    getSchemaStatus: () => ipcRenderer.invoke("admin:getSchemaStatus"),
    getTableCounts: () => ipcRenderer.invoke("admin:getTableCounts"),
    seedSampleData: (options) => ipcRenderer.invoke("admin:seedSampleData", options ?? {}),
    wipeAllData: () => ipcRenderer.invoke("admin:wipeAllData"),
  },

  realtime: {
    getSyncState: () => ipcRenderer.invoke("realtime:getSyncState"),
    setVisibility: (visible) =>
      ipcRenderer.invoke("realtime:setVisibility", { visible: Boolean(visible) }),
    onEntitiesChanged: (callback) => {
      const listener = (_, payload) => {
        callback(payload);
      };

      ipcRenderer.on("realtime:entities-changed", listener);

      return () => {
        ipcRenderer.removeListener("realtime:entities-changed", listener);
      };
    },
  },

  hr: {
    getSummary: () => ipcRenderer.invoke("hr:getSummary"),
    listDepartments: (options) => ipcRenderer.invoke("hr:departments:list", options ?? {}),
    saveDepartment: (payload) => ipcRenderer.invoke("hr:departments:save", payload),
    listDesignations: (options) => ipcRenderer.invoke("hr:designations:list", options ?? {}),
    saveDesignation: (payload) => ipcRenderer.invoke("hr:designations:save", payload),
    listUsersForLinking: () => ipcRenderer.invoke("hr:users:listForLinking"),
    getEmployeesPaged: (filters) => ipcRenderer.invoke("hr:employees:getPaged", filters ?? {}),
    getEmployeeById: (id) => ipcRenderer.invoke("hr:employees:getById", id),
    getMyEmployee: () => ipcRenderer.invoke("hr:employees:getMine"),
    createEmployee: (payload) => ipcRenderer.invoke("hr:employees:create", payload),
    updateEmployee: (id, payload) => ipcRenderer.invoke("hr:employees:update", id, payload),
    listEmployeeEvents: (employeeId) => ipcRenderer.invoke("hr:employees:listEvents", employeeId),
    addEmployeeEvent: (payload) => ipcRenderer.invoke("hr:employees:addEvent", payload),
    exportEmployeesCsv: (filters) => ipcRenderer.invoke("hr:employees:exportCsv", filters ?? {}),
    getDailyAttendance: (params) => ipcRenderer.invoke("hr:attendance:getDaily", params ?? {}),
    markBulkAttendance: (payload) => ipcRenderer.invoke("hr:attendance:markBulk", payload),
    getEmployeeAttendanceHistory: (employeeId) => ipcRenderer.invoke("hr:attendance:getEmployeeHistory", employeeId),
    getMonthlyAttendanceSummary: (params) => ipcRenderer.invoke("hr:attendance:getMonthlySummary", params ?? {}),
    getLeaveTypes: (options) => ipcRenderer.invoke("hr:leaves:getTypes", options ?? {}),
    saveLeaveType: (payload) => ipcRenderer.invoke("hr:leaves:saveType", payload),
    getLeaveBalances: (params) => ipcRenderer.invoke("hr:leaves:getBalances", params ?? {}),
    setLeaveBalance: (payload) => ipcRenderer.invoke("hr:leaves:setBalance", payload),
    getLeaveRequestsPaged: (filters) => ipcRenderer.invoke("hr:leaves:getPaged", filters ?? {}),
    createLeaveRequest: (payload) => ipcRenderer.invoke("hr:leaves:create", payload),
    reviewLeaveRequest: (id, payload) => ipcRenderer.invoke("hr:leaves:review", id, payload),
    cancelLeaveRequest: (id) => ipcRenderer.invoke("hr:leaves:cancel", id),
    listDocuments: (employeeId) => ipcRenderer.invoke("hr:documents:list", employeeId),
    pickFile: async () => {
      const [file] = await pickFiles({ multiple: false, accept: RECEIPT_ACCEPT })
      if (!file) return null
      return { sourcePath: webUtils.getPathForFile(file), fileName: file.name, size: file.size }
    },
    uploadDocument: (payload) => ipcRenderer.invoke("hr:documents:upload", payload),
    readDocument: (id) => ipcRenderer.invoke("hr:documents:read", id),
    openDocument: (id) => ipcRenderer.invoke("hr:documents:open", id),
    deleteDocument: (id) => ipcRenderer.invoke("hr:documents:delete", id),
  },

  pos: {
    getCatalog: (options) => ipcRenderer.invoke("pos:getCatalog", options ?? {}),
    lookupBarcode: (barcode, locationId) => ipcRenderer.invoke("pos:lookupBarcode", barcode, locationId ?? null),
    setFavorite: (productId, isFavorite) => ipcRenderer.invoke("pos:setFavorite", productId, isFavorite),
    setBarcode: (productId, barcode) => ipcRenderer.invoke("pos:setBarcode", productId, barcode),
    generateMissingBarcodes: (productIds) => ipcRenderer.invoke("pos:generateMissingBarcodes", productIds ?? []),
    listHeldCarts: (options) => ipcRenderer.invoke("pos:listHeldCarts", options ?? {}),
    saveHeldCart: (payload) => ipcRenderer.invoke("pos:saveHeldCart", payload),
    deleteHeldCart: (id) => ipcRenderer.invoke("pos:deleteHeldCart", id),
    checkout: (payload) => ipcRenderer.invoke("pos:checkout", payload),
    getReceiptTemplate: () => ipcRenderer.invoke("pos:getReceiptTemplate"),
    saveReceiptTemplate: (payload) => ipcRenderer.invoke("pos:saveReceiptTemplate", payload),
    getSaleReceipt: (soId) => ipcRenderer.invoke("pos:getSaleReceipt", soId),
  },

  onError: registerErrorListener
}

export function installApi() {
  contextBridge.exposeInMainWorld("api", api)
}
