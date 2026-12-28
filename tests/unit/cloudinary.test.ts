import { afterEach, describe, expect, it, vi } from "vitest"
import Database from "better-sqlite3"
import { MANUAL_IMAGES_VERSION } from "../../src/shell/web/assets"
// @ts-expect-error plain ESM script without types
import { listAssets, parseCloudinaryUrl, signParams } from "../../scripts/upload-cloudinary-assets.mjs"
import { bootBackend, resetBackendModules } from "../helpers/backend"

describe("Cloudinary asset upload script", () => {
  it("signs parameters like Cloudinary's documented example", () => {
    // https://cloudinary.com/documentation/authentication_signatures
    const params = { eager: "w_400,h_300,c_pad|w_260,h_200,c_crop", public_id: "sample_image", timestamp: 1315060510 }
    expect(signParams(params, "abcd")).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e")
  })

  it("parses CLOUDINARY_URL", () => {
    expect(parseCloudinaryUrl("cloudinary://123:s3cr%40t@demo")).toEqual({ apiKey: "123", apiSecret: "s3cr@t", cloudName: "demo" })
    expect(() => parseCloudinaryUrl("https://x")).toThrow()
  })

  it("publishes brand images and every manual screenshot", () => {
    const assets = listAssets() as { publicId: string }[]
    expect(assets.map((a) => a.publicId)).toContain("tyremate/static/logo")
    expect(assets.filter((a) => a.publicId.includes("/manual/")).length).toBe(23)
    // The upload script and the app must agree on the screenshot set version.
    expect(assets.map((a) => a.publicId)).toContain(`tyremate/static/manual/${MANUAL_IMAGES_VERSION}/01_login`)
  })
})

describe("Production Cloudinary config & encrypted upload pipeline", () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("uses GitHub Secrets env config in production and locks UI overrides", async () => {
    process.env.NODE_ENV = "production"
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "prod-cloud"
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET = "prod-preset"
    process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER = "tyremate/prod-docs"

    resetBackendModules()
    const backend = await bootBackend({ native: new Database(":memory:") as any })
    await backend.login("superadmin", "1234")

    const cfg = (await backend.invoke("admin:getCloudinaryConfig")) as any
    expect(cfg).toEqual({
      cloudName: "prod-cloud",
      uploadPreset: "prod-preset",
      folder: "tyremate/prod-docs",
      configured: true,
      source: "env",
      locked: true,
    })

    await expect(
      backend.invoke("admin:setCloudinaryConfig", {
        cloudName: "other",
        uploadPreset: "other",
        folder: "other",
      }),
    ).rejects.toThrow(/managed by GitHub Secrets/i)
  })

  it("rejects inline DB fallback in production when unconfigured, and encrypts/uploads via Cloudinary when configured", async () => {
    process.env.NODE_ENV = "production"
    delete process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
    delete process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
    delete process.env.CLOUDINARY_CLOUD_NAME
    delete process.env.CLOUDINARY_UPLOAD_PRESET

    resetBackendModules()
    await bootBackend({ native: new Database(":memory:") as any })
    const cloudinaryFileService = require("../../backend/apps/electron/services/cloudinaryFileService")

    const sampleBytes = new TextEncoder().encode("tyremate-pdf-or-image-bytes")
    await expect(cloudinaryFileService.encryptAndStoreBytes(sampleBytes, ".pdf")).rejects.toThrow(
      /Cloudinary is not configured for production/i,
    )

    // Now configure production env and verify encrypted upload + decrypt round trip
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "prod-cloud"
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET = "prod-preset"
    const appSettingsService = require("../../backend/packages/services/appSettingsService")
    appSettingsService.resetCache()

    let uploadedCiphertext: Uint8Array | null = null
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST" && url.includes("/raw/upload")) {
        const form = init?.body as FormData
        const file = form.get("file") as Blob
        uploadedCiphertext = new Uint8Array(await file.arrayBuffer())
        expect(form.get("upload_preset")).toBe("prod-preset")
        return new Response(
          JSON.stringify({ secure_url: "https://res.cloudinary.com/prod-cloud/raw/upload/v1/doc.pdf.enc" }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        )
      }
      return new Response(uploadedCiphertext as unknown as BodyInit, { status: 200 })
    })
    vi.stubGlobal("fetch", fetchMock)

    const stored = await cloudinaryFileService.encryptAndStoreBytes(sampleBytes, ".pdf", { tags: "tyremate,receipt" })
    expect(stored.pathOrUrl).toBe("https://res.cloudinary.com/prod-cloud/raw/upload/v1/doc.pdf.enc")
    expect(uploadedCiphertext).not.toBeNull()
    expect(Buffer.from(uploadedCiphertext!).toString("utf8")).not.toContain("tyremate-pdf-or-image-bytes")

    const decrypted = await cloudinaryFileService.decryptStoredBytes({
      storedPath: stored.pathOrUrl,
      ivBase64: stored.ivBase64,
      tagBase64: stored.tagBase64,
      wrappedKeyBase64: stored.wrappedKeyBase64,
    })
    expect(decrypted.mime).toBe("application/pdf")
    expect(Buffer.from(decrypted.plaintext).toString("utf8")).toBe("tyremate-pdf-or-image-bytes")
  })
})
