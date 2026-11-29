const devTempLockService = require("../../../packages/services/devTempLockService")
const { registerIpcHandler } = require("./errorMiddleware")
const { sessionStore } = require("../auth/sessionStore")

function isSuperAdmin(user) {
  if (!user) return false
  if (
    Array.isArray(user.roles) &&
    user.roles.some((r) => Number(r.roleId) === 0 || r.roleName === "Super Admin")
  ) {
    return true
  }
  if (Array.isArray(user.roleIds) && user.roleIds.some((id) => Number(id) === 0)) {
    return true
  }
  return user.username === "superadmin"
}

registerIpcHandler(
  "devTempLock:getStatus",
  { auth: false, allowWhenLocked: true, silent: true },
  () => devTempLockService.getStatus(),
)

registerIpcHandler(
  "devTempLock:configure",
  { auth: true, allowWhenLocked: true },
  async (_event, payload) => {
    const user = sessionStore.getUser()
    if (!isSuperAdmin(user)) {
      throw new Error("Only a Super Admin can configure temporary system lock settings")
    }
    return devTempLockService.configure(payload, user)
  },
)
