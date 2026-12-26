import { describe, expect, it } from "vitest"
import { collectDirtyCellsFromRecords, markCell } from "../../src/shell/web/tableCells"

function makeCell({
  tagName = "TD",
  text = "",
  hasControl = false,
  isConnected = true,
}: {
  tagName?: "TD" | "TH"
  text?: string
  hasControl?: boolean
  isConnected?: boolean
}) {
  const classes = new Set<string>()
  return {
    tagName,
    isConnected,
    textContent: text,
    querySelector: (selector: string) => (hasControl && selector.includes("input") ? {} : null),
    querySelectorAll: () => [],
    closest: () => null,
    classList: {
      contains: (c: string) => classes.has(c),
      remove: (c: string) => classes.delete(c),
      toggle: (c: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c)
          else classes.add(c)
        } else if (force) {
          classes.add(c)
        } else {
          classes.delete(c)
        }
      },
    },
  } as unknown as HTMLTableCellElement
}

describe("tableCells incremental wrapping", () => {
  it("marks short cells with tm-cell-nowrap and leaves long, empty, or control cells unwrapped", () => {
    const shortCell = makeCell({ text: "2026-12-26" })
    const longCell = makeCell({ text: "This description is definitely longer than twenty eight characters" })
    const emptyCell = makeCell({ text: "   " })
    const controlCell = makeCell({ text: "100", hasControl: true })

    markCell(shortCell)
    markCell(longCell)
    markCell(emptyCell)
    markCell(controlCell)

    expect(shortCell.classList.contains("tm-cell-nowrap")).toBe(true)
    expect(longCell.classList.contains("tm-cell-nowrap")).toBe(false)
    expect(emptyCell.classList.contains("tm-cell-nowrap")).toBe(false)
    expect(controlCell.classList.contains("tm-cell-nowrap")).toBe(false)

    // Removing control or shortening text updates class; disconnected cells are skipped
    const disconnected = makeCell({ text: "INV-001", isConnected: false })
    markCell(disconnected)
    expect(disconnected.classList.contains("tm-cell-nowrap")).toBe(false)
  })

  it("collects only affected cells from mutation records and ignores non-table mutations", () => {
    const cellA = makeCell({ text: "Rs. 12,000" })
    const cellB = makeCell({ text: "2026-12-26" })

    const nonTableDiv = {
      tagName: "DIV",
      closest: () => null,
      querySelectorAll: () => [],
    }
    const addedTable = {
      tagName: "TABLE",
      closest: () => null,
      querySelectorAll: () => [cellA],
    }
    const textNodeInCellB = {
      parentElement: {
        closest: (sel: string) => (sel.includes("td") ? cellB : null),
      },
    }

    const emptyResult = collectDirtyCellsFromRecords([
      {
        type: "childList",
        target: nonTableDiv as unknown as Node,
        addedNodes: [nonTableDiv] as unknown as NodeList,
      },
    ])
    expect(emptyResult.size).toBe(0)

    const dirty = collectDirtyCellsFromRecords([
      {
        type: "childList",
        target: nonTableDiv as unknown as Node,
        addedNodes: [addedTable] as unknown as NodeList,
      },
      {
        type: "characterData",
        target: textNodeInCellB as unknown as Node,
        addedNodes: [] as unknown as NodeList,
      },
    ])
    expect(dirty.has(cellA)).toBe(true)
    expect(dirty.has(cellB)).toBe(true)
    expect(dirty.size).toBe(2)
  })
})
