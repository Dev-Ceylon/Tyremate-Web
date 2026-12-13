import { describe, expect, it } from "vitest"
import { LibsqlDriver } from "../../web/db/libsqlDriver"
import { redactDatabaseSecrets } from "../../web/shared/redact"

describe("database URL and token redaction", () => {
  it("strips Turso URLs, XHR load failures, Bearer headers, and JWT tokens", () => {
    const raw =
      "Could not reach the database server: Failed to execute 'send' on 'XMLHttpRequest': Failed to load 'https://tyrematedev-thisarad.aws-ap-southeast-1.turso.io/v2/pipeline'."
    const redacted = redactDatabaseSecrets(raw)
    expect(redacted).not.toContain("turso.io")
    expect(redacted).not.toContain("tyrematedev-thisarad")
    expect(redacted).not.toContain("/v2/pipeline")

    const withSecrets = redactDatabaseSecrets(
      "Request to libsql://my-db.turso.io failed with Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig123",
      { urls: ["libsql://my-db.turso.io"], authToken: "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig123" },
      { stripAllUrls: true },
    )
    expect(withSecrets).not.toContain("my-db.turso.io")
    expect(withSecrets).not.toContain("eyJhbGciOiJIUzI1NiJ9")
    expect(withSecrets).not.toContain("sig123")
  })

  it("never exposes URL or token when LibsqlDriver transport fails or returns an error body", () => {
    const url = "https://tyrematedev-thisarad.aws-ap-southeast-1.turso.io"
    const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZWNyZXQiOiJ0cnVlIn0.supersecrettoken"

    const throwingDriver = new LibsqlDriver({ url, authToken: token }, () => {
      throw new Error(`Failed to execute 'send' on 'XMLHttpRequest': Failed to load '${url}/v2/pipeline'.`)
    })

    let caught: unknown
    try {
      throwingDriver.query("SELECT 1", [])
    } catch (err) {
      caught = err
    }

    expect(caught).toBeInstanceOf(Error)
    const msg = (caught as Error).message
    expect(msg).toContain("Could not reach the database server")
    expect(msg).not.toContain("turso.io")
    expect(msg).not.toContain("tyrematedev-thisarad")
    expect(msg).not.toContain("/v2/pipeline")
    expect(msg).not.toContain(token)

    const httpErrorDriver = new LibsqlDriver({ url, authToken: token }, () => ({
      status: 500,
      body: JSON.stringify({
        message: `Proxy error for ${url}/v2/pipeline with Bearer ${token}`,
      }),
    }))

    let httpCaught: unknown
    try {
      httpErrorDriver.query("SELECT 1", [])
    } catch (err) {
      httpCaught = err
    }

    const httpMsg = (httpCaught as Error).message
    expect(httpMsg).toContain("Database HTTP 500")
    expect(httpMsg).not.toContain("turso.io")
    expect(httpMsg).not.toContain("tyrematedev-thisarad")
    expect(httpMsg).not.toContain("/v2/pipeline")
    expect(httpMsg).not.toContain(token)
  })
})
