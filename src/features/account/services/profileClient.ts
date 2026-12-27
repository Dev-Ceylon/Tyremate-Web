import type { UpdateUserProfilePayload, UserProfileRecord } from "../models/userProfile"

export const profileClient = {
  getMe(): Promise<UserProfileRecord> {
    return window.api.profile.getMe()
  },
  updateMe(payload: UpdateUserProfilePayload): Promise<UserProfileRecord> {
    return window.api.profile.updateMe(payload)
  },
  getByUserId(userId: number): Promise<UserProfileRecord> {
    return window.api.profile.getByUserId(userId)
  },
}
