export function renderFallbackCodeBlock(
  block: HTMLElement,
  source: string,
  doc: Document = document,
): void {
  const pre = doc.createElement("pre")
  pre.className = "tm-code"
  pre.textContent = source
  block.replaceChildren(pre)
  block.dataset.rendered = "failed"
}

export function mountSanitizedMermaidSvg(
  block: HTMLElement,
  svg: string,
  source: string,
  doc: Document = document,
  ParserCtor: typeof DOMParser = DOMParser,
): boolean {
  if (typeof ParserCtor !== "function") {
    renderFallbackCodeBlock(block, source, doc)
    return false
  }

  const parsed = new ParserCtor().parseFromString(svg, "image/svg+xml")
  const root = parsed.documentElement
  const hasParseError = Boolean(parsed.querySelector("parsererror"))
  if (!root || hasParseError || root.tagName.toLowerCase() !== "svg") {
    renderFallbackCodeBlock(block, source, doc)
    return false
  }

  const extractedCss: string[] = []
  for (const styleEl of Array.from(parsed.querySelectorAll("style"))) {
    const css = styleEl.textContent ?? ""
    if (css.trim()) extractedCss.push(css)
    styleEl.remove()
  }

  for (const unsafeEl of Array.from(parsed.querySelectorAll("script, foreignObject"))) {
    unsafeEl.remove()
  }

  if (extractedCss.length > 0 && typeof CSSStyleSheet !== "undefined" && "adoptedStyleSheets" in doc) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(extractedCss.join("\n"))
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet]
  }

  const imported = doc.importNode(root, true)
  block.replaceChildren(imported)
  block.dataset.rendered = "true"
  return true
}
