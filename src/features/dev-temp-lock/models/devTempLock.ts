export type DevTempLockStatus = {
  enabled: boolean
  locked: boolean
  durationDays?: number
  firstStartedAtUtc: string | null
  expiresAtUtc: string | null
  lockedAtUtc: string | null
}

export type DevTempLockConfigPayload = {
  enabled: boolean
  durationDays?: number
  restartPeriod?: boolean
  expiresAtUtc?: string
  clearLocked?: boolean
}
