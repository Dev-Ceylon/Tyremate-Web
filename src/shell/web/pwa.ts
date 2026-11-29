/**
 * Registers the service worker that makes TyreMate installable as an app on
 * phones, tablets and desktops (see public/sw.js and public/manifest.webmanifest).
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return
  // Service workers need a secure origin; localhost counts as secure for testing.
  if (!window.isSecureContext) return
  navigator.serviceWorker.register(`${basePath}/sw.js`, { scope: `${basePath}/` }).catch((error) => {
    // Installing as an app is optional; the site keeps working without it.
    console.warn("Service worker registration failed:", error)
  })
}
