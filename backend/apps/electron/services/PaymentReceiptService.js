/**
 * Web edition of the payment receipt store.
 *
 * Desktop: receipts were AES-256-GCM encrypted and written to the user-data
 * folder, with the master key protected by the OS keychain.
 *
 * Web: receipts are encrypted in the browser with the same envelope scheme
 * (per-file data key wrapped by a master key) and the ciphertext is uploaded to
 * Cloudinary as a raw asset via an unsigned upload preset. The master key lives
 * in the AppSettings table, so any browser connected to the same database can
 * decrypt, while the files on the CDN are useless on their own.
 *
 * The metadata shape stored on payment rows is unchanged:
 *   ReceiptPath        -> Cloudinary secure_url (or "inline:<base64>" fallback)
 *   ReceiptEncIV       -> base64 IV of the file ciphertext
 *   ReceiptEncAuthTag  -> base64 GCM tag of the file ciphertext
 *   ReceiptEncKey      -> base64 (masterIv | keyTag | wrappedDataKey)
 */
const { getFile, getHost } = require("../../../platform/runtime")
const {
  extname,
  toBase64,
  encryptAndStoreBytes,
  decryptStoredBytes,
} = require("./cloudinaryFileService")

const MAX_IMAGE_BYTES = 5 * 1024 * 1024 // 5 MB
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"])

function resolveFile(sourcePath) {
  const file = getFile(sourcePath)
  if (!file) {
    throw new Error("The selected file is no longer available. Please choose it again.")
  }
  return file
}

function assertValidFile(file) {
  const ext = extname(file.name)
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type "${ext}". Allowed: ${[...ALLOWED_EXTENSIONS].join(", ")}`)
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("File is too large (max 5 MB)")
  }
  return ext
}

/**
 * Encrypts a chosen receipt file and stores it on Cloudinary.
 * Returns the metadata to persist on the CashPayments / BankTransferPayments row.
 */
async function saveReceiptFromPath(sourcePath) {
  const file = resolveFile(sourcePath)
  const ext = assertValidFile(file)
  const plaintext = new Uint8Array(await file.arrayBuffer())

  const stored = await encryptAndStoreBytes(plaintext, ext, { tags: "tyremate,receipt" })

  return {
    ReceiptPath: stored.pathOrUrl,
    ReceiptEncIV: stored.ivBase64,
    ReceiptEncAuthTag: stored.tagBase64,
    ReceiptEncKey: stored.wrappedKeyBase64,
    OriginalFileName: file.name,
  }
}

/**
 * Validates the metadata and decrypts a stored receipt back to its plaintext.
 */
async function decryptReceipt(receiptMeta) {
  if (!receiptMeta || !receiptMeta.ReceiptPath || !receiptMeta.ReceiptEncIV ||
      !receiptMeta.ReceiptEncAuthTag || !receiptMeta.ReceiptEncKey) {
    throw new Error("Receipt metadata is incomplete")
  }

  return decryptStoredBytes({
    storedPath: receiptMeta.ReceiptPath,
    ivBase64: receiptMeta.ReceiptEncIV,
    tagBase64: receiptMeta.ReceiptEncAuthTag,
    wrappedKeyBase64: receiptMeta.ReceiptEncKey,
  })
}

/** Decrypts a stored receipt and returns it as a data URL for display. */
async function readReceipt(receiptMeta) {
  const { plaintext, mime } = await decryptReceipt(receiptMeta)
  return `data:${mime};base64,${toBase64(plaintext)}`
}

/** Decrypts a stored receipt and opens it in a new browser tab. */
async function openReceipt(receiptMeta) {
  const { plaintext, mime } = await decryptReceipt(receiptMeta)
  await getHost().requestMain("openBlob", { bytes: plaintext, mime, name: receiptMeta.OriginalFileName || "receipt" })
  return { success: true, filePath: receiptMeta.OriginalFileName || "receipt" }
}

/**
 * Cloudinary deletions need the API secret, which must never ship to a static
 * site. Encrypted blobs left behind are unreadable without the master key and
 * are tagged "tyremate,receipt" for periodic clean-up from the Cloudinary
 * console. Inline receipts disappear with their row.
 */
function deleteReceipt() {}

module.exports = {
  saveReceiptFromPath,
  readReceipt,
  openReceipt,
  deleteReceipt,
  deleteReceiptByPath: deleteReceipt,
}
