export type RealtimeEntityKey = "inquiry" | "so" | "po"

export interface RealtimeEntityWatermark {
  version: number
  lastEntityId: number | null
  lastAction: string | null
  updatedAt: string | null
}

export type RealtimeSyncState = Record<RealtimeEntityKey, RealtimeEntityWatermark>

export interface RealtimeEntitiesChangedPayload {
  changed: RealtimeEntityKey[]
  state: RealtimeSyncState
  timestamp: string
}
