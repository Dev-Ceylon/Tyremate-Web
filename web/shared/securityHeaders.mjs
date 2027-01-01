/**
 * Shared Content-Security-Policy and HTTP security headers for both
 * static Next.js export (<meta> CSP) and HTTP servers (pagesServer / proxies).
 */

export const BASE_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.turso.io https://api.cloudinary.com https://res.cloudinary.com http://127.0.0.1:* http://localhost:*",
  "worker-src 'self' blob:",
  "frame-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
]

// Note: W3C CSP forbids frame-ancestors inside <meta http-equiv="Content-Security-Policy">.
// `scripts/inject-csp-hashes.mjs` replaces `'unsafe-inline'` in `script-src` with `'sha256-...'` hashes post-build.
export const META_CSP = BASE_CSP_DIRECTIVES.join("; ")

// Next.js / React development mode requires `'unsafe-eval'` for callstack reconstruction and HMR.
// Production static exports never include `'unsafe-eval'`.
export const DEV_META_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'",
  ...BASE_CSP_DIRECTIVES.slice(2),
].join("; ")

// Non-HTML assets (including Web Worker scripts) do not need `'unsafe-inline'` in `script-src`.
export const HTTP_CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  ...BASE_CSP_DIRECTIVES.slice(2),
  "frame-ancestors 'none'",
].join("; ")

// HTML responses rely on the per-page <meta> CSP for `script-src` SHA-256 hashes;
// the HTTP header adds `frame-ancestors 'none'` (browser & ZAP intersect both).
export const HTTP_HTML_CSP = "frame-ancestors 'none'"

const COMMON_SECURITY_HEADERS = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
}

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": HTTP_CSP,
  ...COMMON_SECURITY_HEADERS,
})

export const HTML_SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy": HTTP_HTML_CSP,
  ...COMMON_SECURITY_HEADERS,
})
