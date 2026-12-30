/**
 * Shared Content-Security-Policy and HTTP security headers for both
 * static Next.js export (<meta> CSP) and HTTP servers (pagesServer / proxies).
 */

export const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: http://127.0.0.1:* http://localhost:*",
  "worker-src 'self' blob:",
  "frame-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
]

// Note: W3C CSP forbids frame-ancestors inside <meta http-equiv="Content-Security-Policy">.
export const META_CSP = BASE_CSP_DIRECTIVES.join("; ")

export const HTTP_CSP = [...BASE_CSP_DIRECTIVES, "frame-ancestors 'none'"].join("; ")

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": HTTP_CSP,
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
})
