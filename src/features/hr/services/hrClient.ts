import type {
  HrAttendanceHistoryRow,
  HrDailyAttendanceRow,
  HrDepartmentRecord,
  HrDesignationRecord,
  HrDocumentRecord,
  HrEmployeeEventRecord,
  HrEmployeeFilterParams,
  HrEmployeePagedResult,
  HrEmployeePayload,
  HrEmployeeRecord,
  HrLeaveBalanceRecord,
  HrLeaveFilterParams,
  HrLeaveRequestPagedResult,
  HrLeaveRequestPayload,
  HrLeaveRequestRecord,
  HrLeaveTypeRecord,
  HrLinkableUser,
  HrMonthlyAttendanceSummaryRow,
  HrSummary,
} from "../models/hr"

export const hrClient = {
  getSummary: (): Promise<HrSummary> => window.api.hr.getSummary(),
  listDepartments: (options?: { activeOnly?: boolean }): Promise<HrDepartmentRecord[]> =>
    window.api.hr.listDepartments(options),
  saveDepartment: (payload: Partial<HrDepartmentRecord>): Promise<HrDepartmentRecord> =>
    window.api.hr.saveDepartment(payload),
  listDesignations: (options?: { activeOnly?: boolean }): Promise<HrDesignationRecord[]> =>
    window.api.hr.listDesignations(options),
  saveDesignation: (payload: Partial<HrDesignationRecord>): Promise<HrDesignationRecord> =>
    window.api.hr.saveDesignation(payload),
  listUsersForLinking: (): Promise<HrLinkableUser[]> => window.api.hr.listUsersForLinking(),

  getEmployeesPaged: (filters?: HrEmployeeFilterParams): Promise<HrEmployeePagedResult> =>
    window.api.hr.getEmployeesPaged(filters),
  getEmployeeById: (id: number): Promise<HrEmployeeRecord> => window.api.hr.getEmployeeById(id),
  getMyEmployee: (): Promise<HrEmployeeRecord | null> => window.api.hr.getMyEmployee(),
  createEmployee: (payload: HrEmployeePayload): Promise<HrEmployeeRecord> =>
    window.api.hr.createEmployee(payload),
  updateEmployee: (id: number, payload: Partial<HrEmployeePayload>): Promise<HrEmployeeRecord> =>
    window.api.hr.updateEmployee(id, payload),
  listEmployeeEvents: (employeeId: number): Promise<HrEmployeeEventRecord[]> =>
    window.api.hr.listEmployeeEvents(employeeId),
  addEmployeeEvent: (payload: {
    EmployeeId: number
    EventType: string
    EventDate: string
    Title: string
    Details?: string
  }): Promise<HrEmployeeEventRecord> => window.api.hr.addEmployeeEvent(payload),
  exportEmployeesCsv: (filters?: HrEmployeeFilterParams): Promise<string> =>
    window.api.hr.exportEmployeesCsv(filters),

  getDailyAttendance: (params: { attendanceDate: string; branchId?: number | null }): Promise<HrDailyAttendanceRow[]> =>
    window.api.hr.getDailyAttendance(params),
  markBulkAttendance: (payload: {
    attendanceDate: string
    branchId?: number | null
    entries: Array<{
      EmployeeId: number
      BranchId?: number | null
      Status: string
      CheckInTime?: string | null
      CheckOutTime?: string | null
      Notes?: string | null
    }>
  }): Promise<HrDailyAttendanceRow[]> => window.api.hr.markBulkAttendance(payload),
  getEmployeeAttendanceHistory: (employeeId: number): Promise<HrAttendanceHistoryRow[]> =>
    window.api.hr.getEmployeeAttendanceHistory(employeeId),
  getMonthlyAttendanceSummary: (params: { yearMonth: string; branchId?: number | null }): Promise<HrMonthlyAttendanceSummaryRow[]> =>
    window.api.hr.getMonthlyAttendanceSummary(params),

  getLeaveTypes: (options?: { activeOnly?: boolean }): Promise<HrLeaveTypeRecord[]> =>
    window.api.hr.getLeaveTypes(options),
  saveLeaveType: (payload: Partial<HrLeaveTypeRecord>): Promise<HrLeaveTypeRecord> =>
    window.api.hr.saveLeaveType(payload),
  getLeaveBalances: (params: { employeeId: number; year?: number }): Promise<HrLeaveBalanceRecord[]> =>
    window.api.hr.getLeaveBalances(params),
  setLeaveBalance: (payload: { EmployeeId: number; LeaveTypeId: number; Year?: number; AllocatedDays: number }): Promise<HrLeaveBalanceRecord[]> =>
    window.api.hr.setLeaveBalance(payload),
  getLeaveRequestsPaged: (filters?: HrLeaveFilterParams): Promise<HrLeaveRequestPagedResult> =>
    window.api.hr.getLeaveRequestsPaged(filters),
  createLeaveRequest: (payload: HrLeaveRequestPayload): Promise<HrLeaveRequestRecord> =>
    window.api.hr.createLeaveRequest(payload),
  reviewLeaveRequest: (id: number, payload: { decision: "APPROVED" | "REJECTED"; reviewNote?: string }): Promise<HrLeaveRequestRecord> =>
    window.api.hr.reviewLeaveRequest(id, payload),
  cancelLeaveRequest: (id: number): Promise<HrLeaveRequestRecord> => window.api.hr.cancelLeaveRequest(id),

  listDocuments: (employeeId: number): Promise<HrDocumentRecord[]> => window.api.hr.listDocuments(employeeId),
  pickFile: () => window.api.hr.pickFile(),
  uploadDocument: (payload: {
    EmployeeId: number
    DocType: string
    Title: string
    ExpiryDate?: string | null
    sourcePath: string
  }): Promise<HrDocumentRecord> => window.api.hr.uploadDocument(payload),
  readDocument: (id: number) => window.api.hr.readDocument(id),
  openDocument: (id: number) => window.api.hr.openDocument(id),
  deleteDocument: (id: number) => window.api.hr.deleteDocument(id),
}
