/*
 * TyreMate service worker. It makes the site installable as an app (PWA) and
 * shows a friendly page when a screen is opened without a connection.
 *
 * It deliberately caches nothing: every request goes to the network as usual,
 * so a new deployment is always picked up and code files can never be stale.
 * Only page navigations are handled; data requests (local database, Turso,
 * Cloudinary) are left completely untouched.
 */
const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>TyreMate - offline</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f6fa;
font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#334155;padding:24px;box-sizing:border-box}
main{max-width:420px;background:#fff;border-radius:16px;padding:28px;box-shadow:0 8px 20px rgba(15,23,42,.07);text-align:center}
h1{margin:0 0 8px;font-size:1.4rem;color:#0f172a}p{margin:0 0 18px;line-height:1.5}
button{border:0;border-radius:10px;background:#2563eb;color:#fff;font-weight:600;padding:10px 18px;font-size:1rem}</style>
</head><body><main><h1>You're offline</h1><p>TyreMate needs an internet connection to open this screen.
Check your Wi-Fi or mobile data, then try again.</p><button onclick="location.reload()">Try again</button></main></body></html>`

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }),
    ),
  )
})
