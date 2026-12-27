const userProfileService = require("../../../packages/services/userProfileService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerServiceHandler("profile:getMe", { auth: true }, userProfileService, "getMyProfile")

registerServiceHandler("profile:updateMe", { auth: true }, userProfileService, "updateMyProfile")

registerIpcHandler("profile:getByUserId", { permission: "user.view" }, (_event, userId) =>
  userProfileService.getProfileByUserId(userId),
)
