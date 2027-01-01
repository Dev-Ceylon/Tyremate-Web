import { describe, expect, it } from "vitest"
import { DEV_META_CSP, HTML_SECURITY_HEADERS, HTTP_CSP, HTTP_HTML_CSP, META_CSP, SECURITY_HEADERS } from "../../web/shared/securityHeaders.mjs"
import { injectCspHashesInHtml } from "../../scripts/inject-csp-hashes.mjs"

describe("securityHeaders", () => {
  it("provides static-export <meta> CSP without frame-ancestors or bare https: wildcard", () => {
    expect(META_CSP).toContain("default-src 'self'")
    expect(META_CSP).toContain("style-src 'self' 'unsafe-inline'")
    expect(META_CSP).toContain("'wasm-unsafe-eval'")
    expect(META_CSP).toContain("worker-src 'self' blob:")
    expect(META_CSP).toContain("object-src 'none'")
    expect(META_CSP).toContain("https://res.cloudinary.com")
    expect(META_CSP).toContain("https://api.cloudinary.com")
    expect(META_CSP).toContain("https://*.turso.io")
    expect(META_CSP).toContain("http://127.0.0.1:*")
    expect(META_CSP).not.toContain("https: ")
    expect(META_CSP).not.toContain("frame-ancestors")
    expect(META_CSP).not.toContain("'unsafe-eval'")
    expect(DEV_META_CSP).toContain("'unsafe-eval'")
  })

  it("provides full HTTP security headers without script-src unsafe-inline", () => {
    expect(HTTP_CSP).toContain("frame-ancestors 'none'")
    expect(HTTP_CSP).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toBe(HTTP_CSP)
    expect(SECURITY_HEADERS["X-Frame-Options"]).toBe("DENY")
    expect(SECURITY_HEADERS["X-Content-Type-Options"]).toBe("nosniff")
    expect(SECURITY_HEADERS["Referrer-Policy"]).toBe("strict-origin-when-cross-origin")
    expect(SECURITY_HEADERS["Permissions-Policy"]).toContain("camera=()")
    expect(HTML_SECURITY_HEADERS["Content-Security-Policy"]).toBe(HTTP_HTML_CSP)
  })

  it("injects SHA-256 script hashes and strips unsafe-inline from script-src post-build", () => {
    const encodedMeta = META_CSP.replace(/'/g, "&#x27;")
    const sampleHtml = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${encodedMeta}"/></head><body><script>console.log(1)</script><script>console.log(2)</script ><script src="/app.js"></script></body></html>`
    const hashed = injectCspHashesInHtml(sampleHtml)
    expect(hashed).toContain("script-src 'self' 'wasm-unsafe-eval' 'sha256-")
    expect(hashed.match(/'sha256-[^']+'/g)?.length).toBe(2)
    expect(hashed).not.toContain("script-src 'self' 'unsafe-inline'")
    expect(hashed).not.toContain("&#x27;")
  })
})
