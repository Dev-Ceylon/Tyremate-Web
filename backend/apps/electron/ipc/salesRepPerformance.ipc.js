const salesRepPerformanceService = require("../../../packages/services/salesRepPerformanceService")
const reportExportService = require("../services/ReportExportService")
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

registerIpcHandler(
  "salesRepPerformance:exportLeaderboardCsv",
  { auth: true },
  (_event, filters = {}) => {
    return reportExportService.exportSalesRepLeaderboardToCsv(filters || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:saveLeaderboardCsv",
  { auth: true },
  async (event, filters = {}) => {
    return reportExportService.saveSalesRepLeaderboardCsvDialog(
      filters || {},
      ctx(),
      event?.sender
    )
  }
)

registerIpcHandler(
  "salesRepPerformance:getMyScorecard",
  { auth: true, permission: "targets.view_own" },
  (_event, filters = {}) => {
    return salesRepPerformanceService.getMyScorecard(filters || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getMyCalendar",
  { auth: true, permission: "targets.view_own" },
  (_event, options = {}) => {
    return salesRepPerformanceService.getMyCalendar(options || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getMyDayActivity",
  { auth: true, permission: "targets.view_own" },
  (_event, options = {}) => {
    return salesRepPerformanceService.getMyDayActivity(options || {}, ctx())
  }
)

registerIpcHandler(
  "salesRepPerformance:getMyDrilldown",
  { auth: true, permission: "targets.view_own" },
  (_event, filters = {}) => {
    return salesRepPerformanceService.getMyDrilldown(filters || {}, ctx())
  }
)
