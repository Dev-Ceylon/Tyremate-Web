import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const ROOT = path.resolve(__dirname, "../..")
const SCAN_DIRS = ["app", "src", "web", "backend", "scripts"]
const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|css|sql|html)$/

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "out") continue
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) collectFiles(fullPath, out)
    else if (SOURCE_EXT.test(entry.name)) out.push(fullPath)
  }
  return out
}

describe("source file UTF-8 encoding", () => {
  it("all source files in app/, src/, web/, backend/, and scripts/ are valid UTF-8", () => {
    const decoder = new TextDecoder("utf-8", { fatal: true })
    const invalid: string[] = []

    for (const relDir of SCAN_DIRS) {
      for (const file of collectFiles(path.join(ROOT, relDir))) {
        try {
          decoder.decode(fs.readFileSync(file))
        } catch {
          invalid.push(path.relative(ROOT, file))
        }
      }
    }

    expect(invalid).toEqual([])
  })
})
