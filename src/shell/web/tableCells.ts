/**
 * Keeps short table values (dates, codes, amounts, tyre sizes) on one line.
 * Browsers otherwise break "2026-11-19" at its hyphens or "Rs. 60,000" at the
 * space as soon as a table is a little narrow; long text still wraps.
 * CSS cannot select by text length, so cells are marked with a class.
 */
const MAX_NOWRAP_CHARS = 28

export function markCell(cell: HTMLTableCellElement): void {
  if (!cell.isConnected) return
  if (cell.querySelector("input, select, textarea, table")) {
    if (cell.classList.contains("tm-cell-nowrap")) {
      cell.classList.remove("tm-cell-nowrap")
    }
    return
  }
  const text = (cell.textContent ?? "").replace(/\s+/g, " ").trim()
  const shouldNoWrap = text.length > 0 && text.length <= MAX_NOWRAP_CHARS
  if (cell.classList.contains("tm-cell-nowrap") !== shouldNoWrap) {
    cell.classList.toggle("tm-cell-nowrap", shouldNoWrap)
  }
}

function collectCellsFromElement(el: Element, out: Set<HTMLTableCellElement>): void {
  const tag = el.tagName
  if (tag === "TD" || tag === "TH") {
    out.add(el as HTMLTableCellElement)
  } else {
    const enclosing = el.closest?.("td, th") as HTMLTableCellElement | null
    if (enclosing) out.add(enclosing)
  }
  el.querySelectorAll?.("td, th").forEach((cell) => {
    out.add(cell as HTMLTableCellElement)
  })
}

export function collectDirtyCellsFromRecords(
  records: Pick<MutationRecord, "type" | "target" | "addedNodes">[],
  out: Set<HTMLTableCellElement> = new Set(),
): Set<HTMLTableCellElement> {
  for (const record of records) {
    if (record.type === "characterData") {
      const parent = (record.target as Node & { parentElement?: Element | null }).parentElement
      const cell = parent?.closest?.("td, th") as HTMLTableCellElement | null
      if (cell) out.add(cell)
      continue
    }

    if (record.type === "childList") {
      const target = record.target as Node & { tagName?: string; closest?: (s: string) => Element | null }
      if (target && typeof target.tagName === "string") {
        if (target.tagName === "TD" || target.tagName === "TH") {
          out.add(target as unknown as HTMLTableCellElement)
        } else {
          const enclosing = target.closest?.("td, th") as HTMLTableCellElement | null
          if (enclosing) out.add(enclosing)
        }
      }

      if (record.addedNodes) {
        record.addedNodes.forEach((node) => {
          const el = node as Node & { tagName?: string; parentElement?: Element | null }
          if (typeof el.tagName === "string") {
            collectCellsFromElement(el as unknown as Element, out)
          } else {
            const cell = el.parentElement?.closest?.("td, th") as HTMLTableCellElement | null
            if (cell) out.add(cell)
          }
        })
      }
    }
  }
  return out
}

export function installTableCellWrapping(root: HTMLElement): () => void {
  let frame = 0
  const dirtyCells = new Set<HTMLTableCellElement>()

  const flush = () => {
    frame = 0
    if (dirtyCells.size === 0) return
    const batch = Array.from(dirtyCells)
    dirtyCells.clear()
    for (const cell of batch) {
      markCell(cell)
    }
  }

  const schedule = () => {
    if (frame || dirtyCells.size === 0) return
    frame = requestAnimationFrame(flush)
  }

  root.querySelectorAll<HTMLTableCellElement>("td, th").forEach((cell) => {
    markCell(cell)
  })

  const observer = new MutationObserver((records) => {
    collectDirtyCellsFromRecords(records, dirtyCells)
    schedule()
  })
  observer.observe(root, { childList: true, subtree: true, characterData: true })

  return () => {
    observer.disconnect()
    dirtyCells.clear()
    if (frame) cancelAnimationFrame(frame)
  }
}
