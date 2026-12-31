#!/usr/bin/env node
/**
 * Post-build step for Next.js static export (`out/`).
 * Computes SHA-256 hashes of all inline <script> blocks in each generated HTML
 * file and replaces `'unsafe-inline'` in that page's <meta> CSP `script-src`
 * directive with explicit `'sha256-...'` hashes.
 */
import { createHash } from "node:crypto"
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

const OUT_DIR = process.argv[2] || "out"
const SCRIPT_TAG_RE = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi
const META_CSP_RE = /(<meta\b[^>]*\bhttp-equiv=["']Content-Security-Policy["'][^>]*\bcontent=)(?:"([^"]+)"|'([^']+)')([^>]*>)/i

function walkHtmlFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkHtmlFiles(full, out)
    } else if (entry.endsWith(".html")) {
      out.push(full)
    }
  }
  return out
}

function collectInlineScriptHashes(html) {
  const hashes = new Set()
  SCRIPT_TAG_RE.lastIndex = 0
  let match
  while ((match = SCRIPT_TAG_RE.exec(html)) !== null) {
    const attrs = match[1] || ""
    const body = match[2] || ""
    if (/\bsrc\s*=/i.test(attrs)) continue
    const typeMatch = attrs.match(/\btype\s*=\s*["']([^"']+)["']/i)
    if (typeMatch) {
      const mime = typeMatch[1].trim().toLowerCase()
      if (mime !== "text/javascript" && mime !== "application/javascript" && mime !== "module") {
        continue
      }
    }
    if (!body) continue
    const digest = createHash("sha256").update(body, "utf8").digest("base64")
    hashes.add(`'sha256-${digest}'`)
  }
  return [...hashes]
}

export function injectCspHashesInHtml(html) {
  const hashes = collectInlineScriptHashes(html)
  if (!META_CSP_RE.test(html)) return html
  return html.replace(META_CSP_RE, (_full, prefix, dblCsp, sglCsp, suffix) => {
    const quote = dblCsp !== undefined ? '"' : "'"
    const rawCsp = dblCsp ?? sglCsp ?? ""
    const csp = rawCsp
      .replace(/&#x27;|&#39;|&apos;/gi, "'")
      .replace(/&amp;/gi, "&")
    const hashTokens = hashes.length > 0 ? ` ${hashes.join(" ")}` : ""
    const updatedCsp = csp.replace(
      /script-src\s+[^;]+/,
      `script-src 'self' 'wasm-unsafe-eval'${hashTokens}`,
    )
    return `${prefix}${quote}${updatedCsp}${quote}${suffix}`
  })
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isMain) {
  const files = walkHtmlFiles(OUT_DIR)
  let updated = 0
  for (const file of files) {
    const orig = readFileSync(file, "utf8")
    const next = injectCspHashesInHtml(orig)
    if (next !== orig) {
      writeFileSync(file, next, "utf8")
      updated += 1
    }
  }
  console.log(`inject-csp-hashes: updated ${updated}/${files.length} HTML files in ${OUT_DIR}`)
}
