/**
 * Centralized Cloudinary environment configuration for static web builds,
 * Web Worker, and Electron runtimes.
 *
 * Never read or expose CLOUDINARY_API_SECRET or CLOUDINARY_URL to browser code:
 * browser/worker uploads use an unsigned upload preset combined with
 * client-side AES-256-GCM encryption.
 */

const DEFAULT_CLOUDINARY_FOLDER = "tyremate/receipts"

function trimOrEmpty(value) {
  return value === undefined || value === null ? "" : String(value).trim()
}

function isProductionEnvironment() {
  return process.env.NODE_ENV === "production"
}

function getEnvCloudinaryConfig() {
  const cloudName = trimOrEmpty(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME,
  )
  const uploadPreset = trimOrEmpty(
    process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || process.env.CLOUDINARY_UPLOAD_PRESET,
  )
  const folder =
    trimOrEmpty(process.env.NEXT_PUBLIC_CLOUDINARY_FOLDER || process.env.CLOUDINARY_FOLDER) ||
    DEFAULT_CLOUDINARY_FOLDER

  return {
    cloudName,
    uploadPreset,
    folder,
    configured: Boolean(cloudName && uploadPreset),
  }
}

module.exports = {
  DEFAULT_CLOUDINARY_FOLDER,
  isProductionEnvironment,
  getEnvCloudinaryConfig,
}
