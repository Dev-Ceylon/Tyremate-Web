const { getFile, getHost } = require("../../platform/runtime")
const hrDocumentRepo = require("../repositories/hrDocumentRepository")
const hrEmployeeRepo = require("../repositories/hrEmployeeRepository")
const {
  extname,
  toBase64,
  encryptAndStoreBytes,
  decryptStoredBytes,
} = require("../../apps/electron/services/cloudinaryFileService")

const VALID_DOC_TYPES = new Set(["NIC", "APPOINTMENT", "LICENSE", "CERTIFICATE", "MEDICAL", "OTHER"])
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"])
const MAX_DOC_BYTES = 5 * 1024 * 1024 // 5 MB

exports.listByEmployeeId = (employeeId) => {
  const emp = hrEmployeeRepo.getEmployeeById(Number(employeeId))
  if (!emp) throw new Error("Employee not found")
  return hrDocumentRepo.listByEmployeeId(emp.Id)
}

exports.uploadDocument = async (payload = {}, ctx = {}) => {
  const emp = hrEmployeeRepo.getEmployeeById(Number(payload.EmployeeId))
  if (!emp) throw new Error("Employee not found")

  const docType = String(payload.DocType || "OTHER").toUpperCase()
  if (!VALID_DOC_TYPES.has(docType)) {
    throw new Error("Invalid document type")
  }
  const title = String(payload.Title || "").trim()
  if (!title) throw new Error("Document title is required")

  const expiryDate = payload.ExpiryDate ? String(payload.ExpiryDate).trim() : null
  if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
    throw new Error("Expiry date must be in YYYY-MM-DD format")
  }

  const file = getFile(payload.sourcePath)
  if (!file) {
    throw new Error("The selected file is no longer available. Please choose it again.")
  }
  const ext = extname(file.name)
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type "${ext}". Allowed: ${[...ALLOWED_EXTENSIONS].join(", ")}`)
  }
  if (file.size > MAX_DOC_BYTES) {
    throw new Error("File is too large (max 5 MB)")
  }

  const plaintext = new Uint8Array(await file.arrayBuffer())
  const stored = await encryptAndStoreBytes(plaintext, ext, { tags: "tyremate,hr,document" })
  const uploadedBy = ctx?.user?.username || ctx?.changedBy || "system"

  return hrDocumentRepo.createDocument({
    EmployeeId: emp.Id,
    DocType: docType,
    Title: title,
    FilePath: stored.pathOrUrl,
    FileEncIV: stored.ivBase64,
    FileEncAuthTag: stored.tagBase64,
    FileEncKey: stored.wrappedKeyBase64,
    OriginalFileName: file.name,
    ExpiryDate: expiryDate,
    UploadedBy: uploadedBy,
  })
}

exports.readDocument = async (id) => {
  const doc = hrDocumentRepo.getById(Number(id))
  if (!doc) throw new Error("Document not found")
  const { plaintext, mime } = await decryptStoredBytes({
    storedPath: doc.FilePath,
    ivBase64: doc.FileEncIV,
    tagBase64: doc.FileEncAuthTag,
    wrappedKeyBase64: doc.FileEncKey,
  })
  return {
    dataUrl: `data:${mime};base64,${toBase64(plaintext)}`,
    mime,
    originalFileName: doc.OriginalFileName || `${doc.Title}`,
  }
}

exports.openDocument = async (id) => {
  const doc = hrDocumentRepo.getById(Number(id))
  if (!doc) throw new Error("Document not found")
  const { plaintext, mime } = await decryptStoredBytes({
    storedPath: doc.FilePath,
    ivBase64: doc.FileEncIV,
    tagBase64: doc.FileEncAuthTag,
    wrappedKeyBase64: doc.FileEncKey,
  })
  const name = doc.OriginalFileName || doc.Title || "hr-document"
  await getHost().requestMain("openBlob", { bytes: plaintext, mime, name })
  return { success: true, filePath: name }
}

exports.deleteDocument = (id) => {
  const doc = hrDocumentRepo.getById(Number(id))
  if (!doc) throw new Error("Document not found")
  hrDocumentRepo.deleteDocument(doc.Id)
  return { success: true }
}
