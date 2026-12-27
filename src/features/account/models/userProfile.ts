import type { UserRole } from "../../auth/models/user"

export interface UserProfileRecord {
  UserId: number
  Username: string
  DisplayName: string | null
  IsActive: number
  CreatedAt: string
  AccountUpdatedAt: string
  Email: string | null
  Phone: string | null
  SecondaryPhone: string | null
  JobTitle: string | null
  Department: string | null
  EmployeeCode: string | null
  BranchId: number | null
  BranchCode: string | null
  BranchName: string | null
  Address: string | null
  NicOrIdNo: string | null
  EmergencyContactName: string | null
  EmergencyContactPhone: string | null
  Bio: string | null
  AvatarColor: string
  ProfileUpdatedAt: string | null
  Roles: UserRole[]
  Permissions: string[]
}

export interface UpdateUserProfilePayload {
  displayName?: string | null
  email?: string | null
  phone?: string | null
  secondaryPhone?: string | null
  jobTitle?: string | null
  department?: string | null
  employeeCode?: string | null
  branchId?: number | null
  address?: string | null
  nicOrIdNo?: string | null
  emergencyContactName?: string | null
  emergencyContactPhone?: string | null
  bio?: string | null
  avatarColor?: string
}
