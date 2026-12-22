// Installs window.api (the Electron preload surface) on the client.
// Re-installs in development so HMR updates to web/bridge/preload.js take effect immediately.
import { installApi } from "../../../web/bridge/preload"

if (
  typeof window !== "undefined" &&
  (process.env.NODE_ENV !== "production" || !(window as unknown as { api?: unknown }).api)
) {
  installApi()
}

export {}
