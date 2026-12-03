const { sessionStore } = require("../auth/sessionStore")
const { registerIpcHandler } = require("./errorMiddleware")

function registerAuthHandlers() {
  registerIpcHandler(
    "auth:getUser",
    { auth: false, allowWhenLocked: true },
    () => sessionStore.getUser(),
  )

  registerIpcHandler(
    "auth:clearUser",
    { auth: false, allowWhenLocked: true },
    () => sessionStore.clearUser(),
  )
}

module.exports = { registerAuthHandlers }
