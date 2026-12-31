import { describe, expect, it } from "vitest"
import { mountSanitizedMermaidSvg, renderFallbackCodeBlock } from "../../src/features/help/utils/mermaidSvg"

type FakeNode = {
  tagName: string
  className: string
  textContent: string | null
  children: FakeNode[]
  dataset: Record<string, string>
  removed: boolean
  remove: () => void
  replaceChildren: (...nodes: FakeNode[]) => void
}

function makeFakeElement(tagName: string, textContent: string | null = null): FakeNode {
  const node: FakeNode = {
    tagName,
    className: "",
    textContent,
    children: [],
    dataset: {},
    removed: false,
    remove() {
      node.removed = true
    },
    replaceChildren(...nodes: FakeNode[]) {
      node.children = nodes
    },
  }
  return node
}

function makeFakeDoc() {
  const sheets: unknown[] = []
  return {
    adoptedStyleSheets: sheets,
    createElement: (tag: string) => makeFakeElement(tag),
    importNode: (node: FakeNode) => node,
  } as unknown as Document
}

describe("mermaidSvg safe rendering", () => {
  it("renders <style>, mixed-case variants, and HTML-like text as literal text in fallback mode", () => {
    const payloads = [
      "<style>body{display:none}</style>",
      "<STYLE>body{color:red}</STYLE >",
      "<StYlE type='text/css'>*{display:none}</style\t>",
      "<img src=x onerror=alert(1)><script>alert(2)</script>",
      "Normal diagram text -> A --> B",
    ]

    for (const payload of payloads) {
      const doc = makeFakeDoc()
      const block = makeFakeElement("div") as unknown as HTMLElement
      renderFallbackCodeBlock(block, payload, doc)

      const fakeBlock = block as unknown as FakeNode
      expect(fakeBlock.dataset.rendered).toBe("failed")
      expect(fakeBlock.children).toHaveLength(1)
      expect(fakeBlock.children[0].tagName).toBe("pre")
      expect(fakeBlock.children[0].className).toBe("tm-code")
      expect(fakeBlock.children[0].textContent).toBe(payload)
    }
  })

  it("falls back to literal text when DOMParser returns non-SVG or parsererror HTML-like input", () => {
    const doc = makeFakeDoc()
    const block = makeFakeElement("div") as unknown as HTMLElement

    class FakeParser {
      parseFromString() {
        const root = makeFakeElement("html")
        return {
          documentElement: root,
          querySelector: (sel: string) => (sel === "parsererror" ? makeFakeElement("parsererror") : null),
          querySelectorAll: () => [],
        } as unknown as Document
      }
    }

    const ok = mountSanitizedMermaidSvg(
      block,
      "<Style>body{background:red}</Style >",
      "<Style>body{background:red}</Style >",
      doc,
      FakeParser as unknown as typeof DOMParser,
    )

    expect(ok).toBe(false)
    const fakeBlock = block as unknown as FakeNode
    expect(fakeBlock.children[0].tagName).toBe("pre")
    expect(fakeBlock.children[0].textContent).toBe("<Style>body{background:red}</Style >")
  })

  it("removes <style> and <script>/<foreignObject> nodes via DOMParser without regex filtering", () => {
    const doc = makeFakeDoc()
    const block = makeFakeElement("div") as unknown as HTMLElement
    const styleNode = makeFakeElement("style", "#d { fill: #fff; }")
    const mixedCaseStyle = makeFakeElement("STYLE", ".a { color: red; }")
    const scriptNode = makeFakeElement("script", "alert(1)")
    const svgRoot = makeFakeElement("svg")

    class FakeSvgParser {
      parseFromString() {
        return {
          documentElement: svgRoot,
          querySelector: () => null,
          querySelectorAll: (sel: string) => {
            if (sel === "style") return [styleNode, mixedCaseStyle]
            if (sel.includes("script")) return [scriptNode]
            return []
          },
        } as unknown as Document
      }
    }

    const ok = mountSanitizedMermaidSvg(
      block,
      "<svg></svg>",
      "graph TD; A-->B;",
      doc,
      FakeSvgParser as unknown as typeof DOMParser,
    )

    expect(ok).toBe(true)
    expect(styleNode.removed).toBe(true)
    expect(mixedCaseStyle.removed).toBe(true)
    expect(scriptNode.removed).toBe(true)
    const fakeBlock = block as unknown as FakeNode
    expect(fakeBlock.dataset.rendered).toBe("true")
    expect(fakeBlock.children).toEqual([svgRoot])
  })
})
