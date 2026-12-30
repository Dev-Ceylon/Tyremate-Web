const hrEmployeeService = require("../../../packages/services/hrEmployeeService")
const hrAttendanceService = require("../../../packages/services/hrAttendanceService")
const hrLeaveService = require("../../../packages/services/hrLeaveService")
const hrDocumentService = require("../../../packages/services/hrDocumentService")
const { registerIpcHandler, registerServiceHandler } = require("./errorMiddleware")

// Summary & Lookups
registerIpcHandler("hr:getSummary", { permission: "hr.view" }, () => hrEmployeeService.getSummary())

registerIpcHandler("hr:departments:list", { permission: "hr.view" }, (_event, options) =>
  hrEmployeeService.listDepartments(options || {}),
)
registerServiceHandler("hr:departments:save", { permission: "hr.manage" }, hrEmployeeService, "saveDepartment")

registerIpcHandler("hr:designations:list", { permission: "hr.view" }, (_event, options) =>
  hrEmployeeService.listDesignations(options || {}),
)
registerServiceHandler("hr:designations:save", { permission: "hr.manage" }, hrEmployeeService, "saveDesignation")

registerIpcHandler("hr:users:listForLinking", { permission: "hr.manage" }, () =>
  hrEmployeeService.listUsersForLinking(),
)

// Employees & Lifecycle
registerIpcHandler("hr:employees:getPaged", { permission: "hr.view" }, (_event, filters) =>
  hrEmployeeService.getPagedEmployees(filters || {}),
)
registerIpcHandler("hr:employees:getById", { permission: "hr.view" }, (_event, id) =>
  hrEmployeeService.getEmployeeById(id),
)
registerServiceHandler("hr:employees:getMine", { permission: "hr.leave.request" }, hrEmployeeService, "getMyEmployee")
registerServiceHandler("hr:employees:create", { permission: "hr.manage" }, hrEmployeeService, "createEmployee")
registerServiceHandler("hr:employees:update", { permission: "hr.manage" }, hrEmployeeService, "updateEmployee")
registerIpcHandler("hr:employees:listEvents", { permission: "hr.view" }, (_event, employeeId) =>
  hrEmployeeService.listEvents(employeeId),
)
registerServiceHandler("hr:employees:addEvent", { permission: "hr.manage" }, hrEmployeeService, "addEvent")
registerIpcHandler("hr:employees:exportCsv", { permission: "hr.view" }, (_event, filters) =>
  hrEmployeeService.exportCsv(filters || {}),
)

// Attendance
registerIpcHandler("hr:attendance:getDaily", { permission: "hr.view" }, (_event, params) =>
  hrAttendanceService.getDaily(params || {}),
)
registerServiceHandler("hr:attendance:markBulk", { permission: "hr.attendance" }, hrAttendanceService, "markBulk")
registerIpcHandler("hr:attendance:getEmployeeHistory", { permission: "hr.view" }, (_event, employeeId) =>
  hrAttendanceService.getEmployeeHistory(employeeId),
)
registerIpcHandler("hr:attendance:getMonthlySummary", { permission: "hr.view" }, (_event, params) =>
  hrAttendanceService.getMonthlySummary(params || {}),
)

// Leaves
registerIpcHandler("hr:leaves:getTypes", { permission: "hr.leave.request" }, (_event, options) =>
  hrLeaveService.listLeaveTypes(options || {}),
)
registerServiceHandler("hr:leaves:saveType", { permission: "hr.manage" }, hrLeaveService, "saveLeaveType")
registerIpcHandler("hr:leaves:getBalances", { permission: "hr.leave.request" }, (_event, params) =>
  hrLeaveService.getBalances(params || {}),
)
registerServiceHandler("hr:leaves:setBalance", { permission: "hr.manage" }, hrLeaveService, "setBalance")
registerIpcHandler("hr:leaves:getPaged", { permission: "hr.leave.request" }, (_event, filters) =>
  hrLeaveService.getPagedRequests(filters || {}),
)
registerServiceHandler("hr:leaves:create", { permission: "hr.leave.request" }, hrLeaveService, "createRequest")
registerServiceHandler("hr:leaves:review", { permission: "hr.leave.approve" }, hrLeaveService, "reviewRequest")
registerServiceHandler("hr:leaves:cancel", { permission: "hr.leave.request" }, hrLeaveService, "cancelRequest")

// Encrypted Employee Documents
registerIpcHandler("hr:documents:list", { permission: "hr.view" }, (_event, employeeId) =>
  hrDocumentService.listByEmployeeId(employeeId),
)
registerServiceHandler("hr:documents:upload", { permission: "hr.documents" }, hrDocumentService, "uploadDocument")
registerIpcHandler("hr:documents:read", { permission: "hr.view" }, (_event, id) =>
  hrDocumentService.readDocument(id),
)
registerIpcHandler("hr:documents:open", { permission: "hr.view" }, (_event, id) =>
  hrDocumentService.openDocument(id),
)
registerIpcHandler("hr:documents:delete", { permission: "hr.documents" }, (_event, id) =>
  hrDocumentService.deleteDocument(id),
)
