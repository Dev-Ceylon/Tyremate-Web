const salesRepPerformanceService = require("../../../packages/services/salesRepPerformanceService")
const { sessionStore } = require("../auth/sessionStore")
const { registerIpcHandler } = require("./errorMiddleware")

const ctx = () => {
  const user = sessionStore.getUser() ?? null
  return {
    user,
    changedBy: user ? String(user.id) : null,
    requestedAt: new Date().toISOString(),
  }
}

registerIpcHandler("salesRepPerformance:getLeaderboard", { auth: true }, (_event, filters = {}) => {
  return salesRepPerformanceService.getLeaderboard(filters || {}, ctx())
})

registerIpcHandler(
  "salesRepPerformance:getRepScorecard",
  { auth: true },
  (_event, repId, filters = {}) => {
    return salesRepPerformanceService.getRepScorecard(repId, filters || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getRepCalendar",
  { auth: true },
  (_event, repId, options = {}) => {
    return salesRepPerformanceService.getRepCalendar(repId, options || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getRepDayActivity",
  { auth: true },
  (_event, repId, options = {}) => {
    return salesRepPerformanceService.getRepDayActivity(repId, options || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getRepDrilldown",
  { auth: true },
  (_event, repId, filters = {}) => {
    return salesRepPerformanceService.getRepDrilldown(repId, filters || {}, ctx())
  }
)
