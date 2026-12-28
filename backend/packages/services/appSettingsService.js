// Web edition: application-wide settings persisted in the AppSettings table.
const db = require("../database/connection")
const repo = require("../repositories/appSettingsRepository")
const {
  DEFAULT_CLOUDINARY_FOLDER,
  getEnvCloudinaryConfig,
  isProductionEnvironment,
} = require("../config/cloudinaryConfig")

let businessConfigCache = null
let cloudinaryConfigCache = null
let receiptMasterKeyCache = null

exports.resetCache = () => {
  businessConfigCache = null
  cloudinaryConfigCache = null
  receiptMasterKeyCache = null
}

const CLOUDINARY_KEYS = {
  cloudName: "cloudinary.cloudName",
  uploadPreset: "cloudinary.uploadPreset",
  folder: "cloudinary.folder",
}

const BUSINESS_KEYS = {
  businessName: "business.name",
  tagline: "business.tagline",
  address: "business.address",
  phone: "business.phone",
  secondaryPhone: "business.secondaryPhone",
  email: "business.email",
  website: "business.website",
  registrationNo: "business.registrationNo",
  vatNo: "business.vatNo",
  tinNo: "business.tinNo",
  footerNote: "business.footerNote",
}

const RECEIPT_MASTER_KEY = "receipts.masterKey"

function trimOrEmpty(value) {
  return typeof value === "string" ? value.trim() : ""
}

function assertMaxLength(value, max, label) {
  if (value.length > max) {
    throw new Error(`${label} must be ${max} characters or fewer`)
  }
}

exports.getBusinessConfig = () => {
  if (businessConfigCache) {
    return { ...businessConfigCache }
  }
  const rows = repo.getMany("business.")
  const map = new Map(rows.map((r) => [r.SettingKey, r]))
  const val = (key) => trimOrEmpty(map.get(key)?.SettingValue ?? "")

  const businessName = val(BUSINESS_KEYS.businessName)
  const tagline = val(BUSINESS_KEYS.tagline)
  const address = val(BUSINESS_KEYS.address)
  const phone = val(BUSINESS_KEYS.phone)
  const secondaryPhone = val(BUSINESS_KEYS.secondaryPhone)
  const email = val(BUSINESS_KEYS.email)
  const website = val(BUSINESS_KEYS.website)
  const registrationNo = val(BUSINESS_KEYS.registrationNo)
  const vatNo = val(BUSINESS_KEYS.vatNo)
  const tinNo = val(BUSINESS_KEYS.tinNo)
  const footerNote = val(BUSINESS_KEYS.footerNote)

  const phones = [phone, secondaryPhone].filter(Boolean).join(" / ")
  const contactLine = [
    phones ? `Tel: ${phones}` : "",
    email ? `Email: ${email}` : "",
    website || "",
  ]
    .filter(Boolean)
    .join(" | ")

  const taxLine = [
    registrationNo ? `Reg No: ${registrationNo}` : "",
    vatNo ? `VAT: ${vatNo}` : "",
    tinNo ? `TIN: ${tinNo}` : "",
  ]
    .filter(Boolean)
    .join(" | ")

  const updatedAt =
    rows
      .map((r) => r.UpdatedAt)
      .filter(Boolean)
      .sort()
      .pop() || null

  const configObj = {
    businessName,
    tagline,
    address,
    phone,
    secondaryPhone,
    email,
    website,
    registrationNo,
    vatNo,
    tinNo,
    footerNote,
    contactLine,
    taxLine,
    configured: Boolean(businessName && address && phone),
    updatedAt,
  }
  businessConfigCache = configObj
  return { ...configObj }
}

exports.setBusinessConfig = (config = {}, ctx = {}) => {
  const businessName = trimOrEmpty(config.businessName)
  const tagline = trimOrEmpty(config.tagline)
  const address = trimOrEmpty(config.address)
  const phone = trimOrEmpty(config.phone)
  const secondaryPhone = trimOrEmpty(config.secondaryPhone)
  const email = trimOrEmpty(config.email)
  const website = trimOrEmpty(config.website)
  const registrationNo = trimOrEmpty(config.registrationNo)
  const vatNo = trimOrEmpty(config.vatNo)
  const tinNo = trimOrEmpty(config.tinNo)
  const footerNote = trimOrEmpty(config.footerNote)

  if (!businessName) throw new Error("Business name is required")
  if (!address) throw new Error("Business address is required")
  if (!phone) throw new Error("Primary phone number is required")
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Please enter a valid business email address")
  }

  assertMaxLength(businessName, 120, "Business name")
  assertMaxLength(tagline, 150, "Tagline")
  assertMaxLength(address, 250, "Business address")
  assertMaxLength(phone, 40, "Primary phone")
  assertMaxLength(secondaryPhone, 40, "Secondary phone")
  assertMaxLength(email, 120, "Email")
  assertMaxLength(website, 150, "Website")
  assertMaxLength(registrationNo, 80, "Registration number")
  assertMaxLength(vatNo, 80, "VAT number")
  assertMaxLength(tinNo, 80, "TIN number")
  assertMaxLength(footerNote, 250, "Footer note")

  const by = ctx && ctx.changedBy ? String(ctx.changedBy) : null
  const saveTx = db.transaction(() => {
    repo.set(BUSINESS_KEYS.businessName, businessName, by)
    repo.set(BUSINESS_KEYS.tagline, tagline, by)
    repo.set(BUSINESS_KEYS.address, address, by)
    repo.set(BUSINESS_KEYS.phone, phone, by)
    repo.set(BUSINESS_KEYS.secondaryPhone, secondaryPhone, by)
    repo.set(BUSINESS_KEYS.email, email, by)
    repo.set(BUSINESS_KEYS.website, website, by)
    repo.set(BUSINESS_KEYS.registrationNo, registrationNo, by)
    repo.set(BUSINESS_KEYS.vatNo, vatNo, by)
    repo.set(BUSINESS_KEYS.tinNo, tinNo, by)
    repo.set(BUSINESS_KEYS.footerNote, footerNote, by)
  })
  saveTx()

  businessConfigCache = null
  return exports.getBusinessConfig()
}

exports.getCloudinaryConfig = () => {
  if (cloudinaryConfigCache) {
    return { ...cloudinaryConfigCache }
  }
  const envCfg = getEnvCloudinaryConfig()
  const isProd = isProductionEnvironment()

  if (isProd && envCfg.configured) {
    const result = {
      cloudName: envCfg.cloudName,
      uploadPreset: envCfg.uploadPreset,
      folder: envCfg.folder,
      configured: true,
      source: "env",
      locked: true,
    }
    cloudinaryConfigCache = result
    return { ...result }
  }

  const dbCloudName = trimOrEmpty(repo.get(CLOUDINARY_KEYS.cloudName))
  const dbUploadPreset = trimOrEmpty(repo.get(CLOUDINARY_KEYS.uploadPreset))
  const dbFolder = trimOrEmpty(repo.get(CLOUDINARY_KEYS.folder))

  let result
  if (dbCloudName && dbUploadPreset) {
    result = {
      cloudName: dbCloudName,
      uploadPreset: dbUploadPreset,
      folder: dbFolder || DEFAULT_CLOUDINARY_FOLDER,
      configured: true,
      source: "database",
      locked: false,
    }
  } else if (envCfg.configured) {
    result = {
      cloudName: envCfg.cloudName,
      uploadPreset: envCfg.uploadPreset,
      folder: dbFolder || envCfg.folder,
      configured: true,
      source: "env",
      locked: false,
    }
  } else {
    result = {
      cloudName: dbCloudName || envCfg.cloudName,
      uploadPreset: dbUploadPreset || envCfg.uploadPreset,
      folder: dbFolder || envCfg.folder || DEFAULT_CLOUDINARY_FOLDER,
      configured: false,
      source: "none",
      locked: false,
    }
  }

  cloudinaryConfigCache = result
  return { ...result }
}

exports.setCloudinaryConfig = (config = {}, ctx = {}) => {
  const envCfg = getEnvCloudinaryConfig()
  if (isProductionEnvironment() && envCfg.configured) {
    throw new Error("Cloudinary settings are managed by GitHub Secrets in production")
  }
  const cloudName = trimOrEmpty(config.cloudName)
  const uploadPreset = trimOrEmpty(config.uploadPreset)
  const folder = trimOrEmpty(config.folder) || DEFAULT_CLOUDINARY_FOLDER
  if (cloudName && !/^[a-z0-9_-]+$/i.test(cloudName)) {
    throw new Error("Cloud name may only contain letters, numbers, '-' and '_'")
  }
  if (uploadPreset && !/^[a-z0-9_-]+$/i.test(uploadPreset)) {
    throw new Error("Upload preset may only contain letters, numbers, '-' and '_'")
  }
  if (!/^[a-z0-9_\-/]+$/i.test(folder)) {
    throw new Error("Folder may only contain letters, numbers, '-', '_' and '/'")
  }
  const by = ctx && ctx.changedBy ? String(ctx.changedBy) : null
  const saveTx = db.transaction(() => {
    repo.set(CLOUDINARY_KEYS.cloudName, cloudName, by)
    repo.set(CLOUDINARY_KEYS.uploadPreset, uploadPreset, by)
    repo.set(CLOUDINARY_KEYS.folder, folder, by)
  })
  saveTx()
  cloudinaryConfigCache = null
  return exports.getCloudinaryConfig()
}

/**
 * Returns the base64 AES-256 master key used to wrap per-receipt data keys,
 * creating it on first use. Lives in the database so all connected browsers
 * can read receipts uploaded by any of them.
 */
exports.getOrCreateReceiptMasterKey = () => {
  if (receiptMasterKeyCache) return receiptMasterKeyCache
  const existing = repo.get(RECEIPT_MASTER_KEY)
  if (existing) {
    receiptMasterKeyCache = existing
    return existing
  }
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  let binary = ""
  bytes.forEach((b) => {
    binary += String.fromCharCode(b)
  })
  repo.insertIfMissing(RECEIPT_MASTER_KEY, btoa(binary))
  receiptMasterKeyCache = repo.get(RECEIPT_MASTER_KEY)
  return receiptMasterKeyCache
}
