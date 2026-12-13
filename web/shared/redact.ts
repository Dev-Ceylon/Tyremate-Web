export interface KnownDatabaseSecrets {
  urls?: Array<string | undefined | null>
  authToken?: string | null
}

export interface RedactOptions {
  /** Also redact arbitrary http(s) URLs (use inside database/worker error paths). */
  stripAllUrls?: boolean
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function extractUrlVariants(rawUrl: string): string[] {
  const trimmed = rawUrl.trim()
  if (!trimmed) return []
  const variants = new Set<string>([trimmed])
  try {
    const normalized = trimmed
      .replace(/^libsql:\/\//i, "https://")
      .replace(/^wss:\/\//i, "https://")
      .replace(/^ws:\/\//i, "http://")
    const parsed = new URL(/^https?:\/\//i.test(normalized) ? normalized : `https://${normalized}`)
    variants.add(parsed.origin)
    if (parsed.host && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      variants.add(parsed.host)
    }
  } catch {
    // ignore malformed URLs
  }
  return [...variants].sort((a, b) => b.length - a.length)
}

/**
 * Strips remote database URLs, hosts, pipeline paths, Bearer credentials, and
 * JWT-shaped auth tokens from strings or Error instances before they reach
 * UI views, state stores, or console logs.
 */
export function redactDatabaseSecrets(
  input: unknown,
  known?: KnownDatabaseSecrets,
  options: RedactOptions = {},
): string {
  let text =
    input instanceof Error
      ? input.message || String(input)
      : input && typeof (input as { message?: unknown }).message === "string"
        ? String((input as { message: unknown }).message)
        : String(input ?? "")

  if (!text) return ""

  // Normalize browser XHR/fetch transport failures that embed request URLs.
  text = text.replace(
    /Failed to execute 'send' on 'XMLHttpRequest':\s*Failed to load ['"]?[^'"]+['"]?\.?/gi,
    "Network request failed",
  )

  // Always redact Bearer tokens and JWT-like tokens.
  text = text.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
  text = text.replace(/\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?\b/g, "[REDACTED_TOKEN]")

  const token = known?.authToken?.trim()
  if (token && token.length >= 4) {
    text = text.replace(new RegExp(escapeRegExp(token), "g"), "[REDACTED_TOKEN]")
  }

  // Always redact token query params.
  text = text.replace(
    /([?&](?:authToken|token|jwt|apiKey|password)=)[^&\s'"`<>)]+/gi,
    "$1[REDACTED]",
  )

  // Redact full URLs (with path/query) BEFORE known host/origin fallback.
  text = text.replace(/\b(?:libsql|wss?):\/\/[^\s'"`<>)]+/gi, "[REDACTED_URL]")
  text = text.replace(/https?:\/\/[^\s'"`<>)]*(?:turso\.io|\/v2\/pipeline)[^\s'"`<>)]*/gi, "[REDACTED_URL]")

  if (options.stripAllUrls) {
    text = text.replace(/https?:\/\/[^\s'"`<>)]+/gi, "[REDACTED_URL]")
  }

  for (const rawUrl of known?.urls ?? []) {
    if (!rawUrl) continue
    for (const variant of extractUrlVariants(rawUrl)) {
      text = text.replace(new RegExp(`${escapeRegExp(variant)}(?:/[^\\s'"\`<>)]*)?`, "gi"), "[REDACTED_URL]")
    }
  }

  return text
}
