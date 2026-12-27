const featureFlagService = require("../../../packages/services/featureFlagService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

registerIpcHandler("featureFlags:getAll", { auth: true }, () => featureFlagService.getFeatureFlags())

registerServiceHandler("featureFlags:setFlag", { auth: true }, featureFlagService, "setFeatureFlag")

registerServiceHandler("featureFlags:setFlags", { auth: true }, featureFlagService, "setFeatureFlags")
