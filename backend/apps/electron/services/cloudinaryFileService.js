/**
 * Reusable client-side AES-256-GCM + Cloudinary encrypted file storage helper.
 *
 * Files (images and PDF documents) are encrypted with a per-file data key
 * wrapped by the database master key before being uploaded to Cloudinary as raw
 * assets using an unsigned upload preset.
 */
const appSettingsService = require("../../../packages/services/appSettingsService")
const { isProductionEnvironment } = require("../../../packages/config/cloudinaryConfig")

const KEY_LENGTH = 32 // AES-256
const IV_LENGTH = 12 // GCM recommended nonce
const TAG_LENGTH = 16
const INLINE_PREFIX = "inline:"

const MIME_BY_EXTENSION = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
}

const subtle = () => globalThis.crypto.subtle

function toBase64(bytes) {
  let binary = ""
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  }
  return btoa(binary)
}

function fromBase64(b64) {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
  return out
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

function randomBytes(n) {
  const bytes = new Uint8Array(n)
  globalThis.crypto.getRandomValues(bytes)
  return bytes
}

function extname(name) {
  const clean = String(name || "").replace(/\.enc$/i, "")
  const idx = clean.lastIndexOf(".")
  return idx === -1 ? "" : clean.slice(idx).toLowerCase()
}

async function importKey(raw) {
  return subtle().importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"])
}

async function gcmEncrypt(keyBytes, iv, plaintext) {
  const key = await importKey(keyBytes)
  const out = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, plaintext))
  return { ciphertext: out.subarray(0, out.length - TAG_LENGTH), tag: out.subarray(out.length - TAG_LENGTH) }
}

async function gcmDecrypt(keyBytes, iv, ciphertext, tag) {
  const key = await importKey(keyBytes)
  const out = await subtle().decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, concat(ciphertext, tag))
  return new Uint8Array(out)
}

function getMasterKey() {
  return fromBase64(appSettingsService.getOrCreateReceiptMasterKey())
}

async function uploadToCloudinary(ciphertext, fileName, config, tags = "tyremate,receipt") {
  const form = new FormData()
  form.append("file", new Blob([ciphertext], { type: "application/octet-stream" }), fileName)
  form.append("upload_preset", config.uploadPreset)
  form.append("folder", config.folder)
  form.append("tags", tags)

  const url = `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/raw/upload`
  let response
  try {
    response = await fetch(url, { method: "POST", body: form })
  } catch (error) {
    throw new Error(`Could not reach Cloudinary: ${error.message || error}`)
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok || !body.secure_url) {
    const reason = (body && body.error && body.error.message) || `HTTP ${response.status}`
    throw new Error(`Cloudinary upload failed: ${reason}`)
  }
  return body
}

/**
 * Encrypts raw bytes and uploads them to Cloudinary (or falls back to inline
 * DB storage in non-production environments when Cloudinary is unconfigured).
 */
async function encryptAndStoreBytes(plaintext, ext, options = {}) {
  const masterKey = getMasterKey()
  const dataKey = randomBytes(KEY_LENGTH)
  const iv = randomBytes(IV_LENGTH)
  const { ciphertext, tag } = await gcmEncrypt(dataKey, iv, plaintext)

  const masterIv = randomBytes(IV_LENGTH)
  const wrapped = await gcmEncrypt(masterKey, masterIv, dataKey)
  const wrappedKey = concat(masterIv, wrapped.tag, wrapped.ciphertext)

  const config = appSettingsService.getCloudinaryConfig()
  const storedName = `${globalThis.crypto.randomUUID()}${ext}.enc`
  const tags = options.tags || "tyremate,document"

  let pathOrUrl
  if (config.configured) {
    const uploaded = await uploadToCloudinary(ciphertext, storedName, config, tags)
    pathOrUrl = uploaded.secure_url
  } else if (isProductionEnvironment() && !options.allowInlineInProduction) {
    throw new Error(
      "Cloudinary is not configured for production file uploads. Configure CLOUDINARY_CLOUD_NAME and CLOUDINARY_UPLOAD_PRESET.",
    )
  } else {
    pathOrUrl = `${INLINE_PREFIX}${ext}:${toBase64(ciphertext)}`
  }

  return {
    pathOrUrl,
    ivBase64: toBase64(iv),
    tagBase64: toBase64(tag),
    wrappedKeyBase64: toBase64(wrappedKey),
  }
}

async function loadCiphertext(storedPath) {
  if (storedPath.startsWith(INLINE_PREFIX)) {
    const rest = storedPath.slice(INLINE_PREFIX.length)
    const sep = rest.indexOf(":")
    return { bytes: fromBase64(rest.slice(sep + 1)), ext: rest.slice(0, sep) }
  }
  if (/^https:\/\//i.test(storedPath)) {
    const response = await fetch(storedPath)
    if (!response.ok) throw new Error(`Could not download the file (HTTP ${response.status})`)
    return { bytes: new Uint8Array(await response.arrayBuffer()), ext: extname(storedPath) }
  }
  throw new Error("This receipt was stored on a desktop installation and is not available in the web app")
}

async function decryptStoredBytes({ storedPath, ivBase64, tagBase64, wrappedKeyBase64 }) {
  const { bytes: ciphertext, ext } = await loadCiphertext(storedPath)
  const masterKey = getMasterKey()

  const wrappedKey = fromBase64(wrappedKeyBase64)
  const masterIv = wrappedKey.subarray(0, IV_LENGTH)
  const keyAuthTag = wrappedKey.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
  const keyCiphertext = wrappedKey.subarray(IV_LENGTH + TAG_LENGTH)

  let plaintext
  try {
    const dataKey = await gcmDecrypt(masterKey, masterIv, keyCiphertext, keyAuthTag)
    plaintext = await gcmDecrypt(
      dataKey,
      fromBase64(ivBase64),
      ciphertext,
      fromBase64(tagBase64),
    )
  } catch {
    throw new Error("Unable to decrypt the receipt (the encryption key does not match)")
  }

  const mime = MIME_BY_EXTENSION[ext] || "application/octet-stream"
  return { plaintext, ext, mime }
}

module.exports = {
  MIME_BY_EXTENSION,
  extname,
  toBase64,
  encryptAndStoreBytes,
  decryptStoredBytes,
}
