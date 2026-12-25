// Web edition: admin-panel channels (application settings, users, seeding,
// schema status). Low-level database operations (driver selection, backup,
// restore, copy between databases) run in the worker host itself.
const appSettingsService = require("../../../packages/services/appSettingsService")
const userAdminService = require("../../../packages/services/userAdminService")
const adminDatabaseService = require("../../../packages/services/adminDatabaseService")
const { sessionStore } = require("../auth/sessionStore")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

const ctx = () => {
  const user = sessionStore.getUser()
  return { user, changedBy: user ? String(user.id) : null, requestedAt: new Date().toISOString() }
}

// Cloudinary configuration is needed by every user that uploads receipts, but
// only settings managers may change it.
registerIpcHandler("admin:getCloudinaryConfig", {}, () => appSettingsService.getCloudinaryConfig())
registerServiceHandler("admin:setCloudinaryConfig", { permission: "settings.manage" }, appSettingsService, "setCloudinaryConfig")
registerIpcHandler("admin:getBusinessConfig", { auth: true }, () => appSettingsService.getBusinessConfig())
registerServiceHandler("admin:setBusinessConfig", { permission: "settings.manage" }, appSettingsService, "setBusinessConfig")

registerServiceHandler("admin:listUsers", { permission: "user.manage" }, userAdminService, "listUsers")
registerServiceHandler("admin:listRoles", { permission: "user.manage" }, userAdminService, "listRoles")
registerServiceHandler("admin:createUser", { permission: "user.manage" }, userAdminService, "createUser")
registerServiceHandler("admin:updateUser", { permission: "user.manage" }, userAdminService, "updateUser")
registerServiceHandler("admin:resetPassword", { permission: "user.manage" }, userAdminService, "resetPassword")

registerIpcHandler("auth:changePassword", {}, async (_event, currentPassword, newPassword) => {
  const result = await userAdminService.changeOwnPassword(currentPassword, newPassword, ctx())
  const user = sessionStore.getUser()
  if (user && user.usingDefaultPassword) sessionStore.setUser({ ...user, usingDefaultPassword: false })
  return result
})

registerIpcHandler("admin:getSchemaStatus", { permission: "settings.manage" }, () => {
  return adminDatabaseService.getSchemaStatus()
})

registerIpcHandler("admin:getTableCounts", { permission: "settings.manage" }, () => {
  return adminDatabaseService.getTableCounts()
})

registerIpcHandler("admin:seedSampleData", { permission: "settings.manage" }, async (_event, options = {}) => {
  return adminDatabaseService.seedSampleData(options)
})

registerIpcHandler("admin:wipeAllData", { auth: true, allowWhenLocked: true }, async () => {
  const user = sessionStore.getUser()
  return adminDatabaseService.wipeAllData(user)
})
