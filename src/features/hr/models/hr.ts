export type HrEmploymentType = "FULL_TIME" | "PART_TIME" | "CONTRACT" | "PROBATION" | "INTERN"
export type HrEmployeeStatus = "ACTIVE" | "ON_LEAVE" | "SUSPENDED" | "RESIGNED" | "TERMINATED"
export type HrAttendanceStatus = "PRESENT" | "ABSENT" | "HALF_DAY" | "LATE" | "ON_LEAVE" | "HOLIDAY"
export type HrLeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"
export type HrDocumentType = "NIC" | "APPOINTMENT" | "LICENSE" | "CERTIFICATE" | "MEDICAL" | "OTHER"
export type HrEventType = "JOINED" | "CONFIRMED" | "PROMOTION" | "BRANCH_TRANSFER" | "WARNING" | "COMMENDATION" | "EXIT" | "NOTE"

export interface HrSummary {
  activeStaff: number
  presentToday: number
  onLeaveToday: number
  pendingLeaves: number
  upcomingProbations: number
  expiringDocs: number
}

export interface HrDepartmentRecord {
  Id: number
  Code: string
  Name: string
  Description: string | null
  IsActive: number
  CreatedAt: string
}

export interface HrDesignationRecord {
  Id: number
  Code: string
  Name: string
  Description: string | null
  IsActive: number
  CreatedAt: string
}

export interface HrLinkableUser {
  Id: number
  Username: string
  DisplayName: string | null
  LinkedEmployeeId: number | null
}

export interface HrEmployeeRecord {
  Id: number
  EmployeeCode: string
  UserId: number | null
  LinkedUsername: string | null
  FullName: string
  NicOrIdNo: string | null
  DateOfBirth: string | null
  Gender: string | null
  Phone: string | null
  SecondaryPhone: string | null
  Email: string | null
  Address: string | null
  EmergencyContactName: string | null
  EmergencyContactPhone: string | null
  BranchId: number | null
  BranchName: string | null
  DepartmentId: number | null
  DepartmentName: string | null
  DesignationId: number | null
  Designation: string | null
  EmploymentType: HrEmploymentType
  Status: HrEmployeeStatus
  JoinDate: string
  ProbationEndDate: string | null
  ConfirmationDate: string | null
  ExitDate: string | null
  ExitReason: string | null
  ReportingManagerId: number | null
  ReportingManagerName: string | null
  Notes: string | null
  CreatedBy: string | null
  CreatedAt: string
  UpdatedAt: string
}

export interface HrEmployeePayload {
  EmployeeCode?: string
  UserId?: number | null
  FullName: string
  NicOrIdNo?: string | null
  DateOfBirth?: string | null
  Gender?: string | null
  Phone?: string | null
  SecondaryPhone?: string | null
  Email?: string | null
  Address?: string | null
  EmergencyContactName?: string | null
  EmergencyContactPhone?: string | null
  BranchId?: number | null
  DepartmentId?: number | null
  DesignationId?: number | null
  Designation?: string | null
  EmploymentType?: HrEmploymentType
  Status?: HrEmployeeStatus
  JoinDate: string
  ProbationEndDate?: string | null
  ConfirmationDate?: string | null
  ExitDate?: string | null
  ExitReason?: string | null
  ReportingManagerId?: number | null
  Notes?: string | null
}

export interface HrEmployeeFilterParams {
  branchId?: number | null
  departmentId?: number | null
  status?: "ALL" | HrEmployeeStatus
  employmentType?: "ALL" | HrEmploymentType
  search?: string
  page?: number
  limit?: number
}

export interface HrEmployeePagedResult {
  items: HrEmployeeRecord[]
  totalCount: number
  page: number
  limit: number
  totalPages: number
}

export interface HrEmployeeEventRecord {
  Id: number
  EmployeeId: number
  EventType: HrEventType
  EventDate: string
  Title: string
  Details: string | null
  RecordedBy: string | null
  CreatedAt: string
}

export interface HrDailyAttendanceRow {
  EmployeeId: number
  EmployeeCode: string
  FullName: string
  Designation: string | null
  BranchId: number | null
  BranchName: string | null
  DepartmentName: string | null
  AttendanceId: number | null
  AttendanceDate: string
  Status: HrAttendanceStatus | ""
  CheckInTime: string | null
  CheckOutTime: string | null
  Notes: string | null
  MarkedBy: string | null
  UpdatedAt: string | null
}

export interface HrAttendanceHistoryRow {
  Id: number
  EmployeeId: number
  BranchId: number | null
  BranchName: string | null
  AttendanceDate: string
  Status: HrAttendanceStatus
  CheckInTime: string | null
  CheckOutTime: string | null
  Notes: string | null
  MarkedBy: string | null
  UpdatedAt: string
}

export interface HrMonthlyAttendanceSummaryRow {
  EmployeeId: number
  EmployeeCode: string
  FullName: string
  BranchName: string | null
  DepartmentName: string | null
  PresentDays: number
  LateDays: number
  HalfDays: number
  AbsentDays: number
  LeaveDays: number
  HolidayDays: number
}

export interface HrLeaveTypeRecord {
  Id: number
  Code: string
  Name: string
  DefaultAnnualDays: number
  RequiresDocument: number
  IsPaid: number
  IsActive: number
}

export interface HrLeaveBalanceRecord {
  LeaveTypeId: number
  LeaveTypeCode: string
  LeaveTypeName: string
  DefaultAnnualDays: number
  IsPaid: number
  AllocatedDays: number
  UsedDays: number
  RemainingDays: number
}

export interface HrLeaveFilterParams {
  status?: "ALL" | HrLeaveStatus
  employeeId?: number | null
  branchId?: number | null
  search?: string
  page?: number
  limit?: number
}

export interface HrLeaveRequestRecord {
  Id: number
  RequestNo: string
  EmployeeId: number
  EmployeeCode: string
  EmployeeName: string
  BranchId: number | null
  BranchName: string | null
  DepartmentName: string | null
  LeaveTypeId: number
  LeaveTypeCode: string
  LeaveTypeName: string
  FromDate: string
  ToDate: string
  Days: number
  IsHalfDay: number
  Reason: string
  Status: HrLeaveStatus
  ReviewedBy: string | null
  ReviewedAt: string | null
  ReviewNote: string | null
  CreatedBy: string | null
  CreatedAt: string
}

export interface HrLeaveRequestPagedResult {
  items: HrLeaveRequestRecord[]
  totalCount: number
  page: number
  limit: number
  totalPages: number
}

export interface HrLeaveRequestPayload {
  EmployeeId?: number | null
  LeaveTypeId: number
  FromDate: string
  ToDate: string
  IsHalfDay?: boolean
  Reason: string
}

export interface HrDocumentRecord {
  Id: number
  EmployeeId: number
  DocType: HrDocumentType
  Title: string
  OriginalFileName: string | null
  ExpiryDate: string | null
  UploadedBy: string | null
  UploadedAt: string
}
