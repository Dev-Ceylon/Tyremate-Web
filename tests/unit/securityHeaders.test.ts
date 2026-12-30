import { describe, expect, it } from "vitest"
import { HTTP_CSP, META_CSP, SECURITY_HEADERS } from "../../web/shared/securityHeaders.mjs"

describe("securityHeaders", () => {
  it("provides static-export <meta> CSP without frame-ancestors", () => {
    expect(META_CSP).toContain("default-src 'self'")
    expect(META_CSP).toContain("'wasm-unsafe-eval'")
    expect(META_CSP).toContain("worker-src 'self' blob:")
    expect(META_CSP).toContain("object-src 'none'")
    expect(META_CSP).toContain("https://res.cloudinary.com")
    expect(META_CSP).toContain("https://api.cloudinary.com")
    expect(META_CSP).toContain("https://*.turso.io")
    expect(META_CSP).not.toContain("https: ")
    expect(META_CSP).not.toContain(":*")
    expect(META_CSP).not.toContain("frame-ancestors")
  })

  it("provides full HTTP security headers including anti-clickjacking and nosniff", () => {
    expect(HTTP_CSP).toContain("frame-ancestors 'none'")
    expect(SECURITY_HEADERS["Content-Security-Policy"]).toBe(HTTP_CSP)
    expect(SECURITY_HEADERS["X-Frame-Options"]).toBe("DENY")
    expect(SECURITY_HEADERS["X-Content-Type-Options"]).toBe("nosniff")
    expect(SECURITY_HEADERS["Referrer-Policy"]).toBe("strict-origin-when-cross-origin")
    expect(SECURITY_HEADERS["Permissions-Policy"]).toContain("camera=()")
  })
})
