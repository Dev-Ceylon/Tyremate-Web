#!/usr/bin/env node
/**
 * Renders the home-screen icons for the installable app (PWA) from
 * public/logo.svg into public/icons/. Run after changing the logo:
 *   node scripts/generate-pwa-icons.mjs
 * Needs Playwright with Chromium.
 */
import { mkdirSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(import.meta.url)
const { chromium } = require("playwright")

const BACKGROUND = "#0f172a" // the logo's own tile colour
const logo = readFileSync(join(root, "public/logo.svg"), "utf8")
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`

// [file, size, logo scale]. Icons are full-bleed squares: phones apply their
// own rounded mask. "maskable" keeps the logo inside the 80% safe zone.
const ICONS = [
  ["icon-192.png", 192, 1],
  ["icon-512.png", 512, 1],
  ["icon-maskable-512.png", 512, 0.72],
  ["apple-touch-icon.png", 180, 0.86],
]

const outDir = join(root, "public/icons")
mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [file, size, scale] of ICONS) {
    await page.setViewportSize({ width: size, height: size })
    const inner = Math.round(size * scale)
    await page.setContent(
      `<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${BACKGROUND}">` +
        `<img src="${dataUrl}" width="${inner}" height="${inner}" style="display:block"></body></html>`,
    )
    await page.locator("img").evaluate((img) => img.decode())
    await page.screenshot({ path: join(outDir, file), omitBackground: false })
    console.log(`icons/${file} (${size}px)`)
  }
} finally {
  await browser.close()
}
