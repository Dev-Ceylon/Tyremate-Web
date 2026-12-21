import { beforeEach, describe, expect, it } from "vitest"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

async function seedSOs(backend: any, category: "tyre" | "battery", count: number) {
  const ids: number[] = []
  for (let index = 0; index < count; index += 1) {
    const date = `2026-12-${String(10 + index).padStart(2, "0")}`
    const result = backend.db
      .prepare(
        "INSERT INTO SO (Date, CreatedDateTime, Category, IsCompleted, IsPaymentCompleted, IsAdminApproved) VALUES (?, ?, ?, 0, 0, 1)",
      )
      .run(date, `${date} 12:00:00`, category)
    ids.push(Number(result.lastInsertRowid))
  }
  return ids
}

describe("SO list pagination", () => {
  beforeEach(() => {
    resetBackendModules()
  })

  it("keeps getAll backward compatible while paged results honour category, limit, offset and counts", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    const legacyBefore: any[] = await backend.invoke("so:getAll")
    const baselineTyre = legacyBefore.filter((so) => (so.Category || "tyre") === "tyre").length
    const baselineBattery = legacyBefore.filter((so) => so.Category === "battery").length

    await seedSOs(backend, "tyre", 6)
    await seedSOs(backend, "battery", 3)

    const legacyAfter: any[] = await backend.invoke("so:getAll")
    expect(Array.isArray(legacyAfter)).toBe(true)
    expect(legacyAfter).toHaveLength(legacyBefore.length + 9)

    const page1 = await backend.invoke("so:getPaged", { category: "all", page: 1, limit: 4 })
    expect(page1.items).toHaveLength(4)
    expect(page1.totalCount).toBe(legacyAfter.length)
    expect(page1.categoryCounts).toMatchObject({
      all: legacyAfter.length,
      tyre: baselineTyre + 6,
      battery: baselineBattery + 3,
      unified: 0,
    })
    expect(page1.page).toBe(1)
    expect(page1.limit).toBe(4)
    expect(page1.offset).toBe(0)
    expect(page1.totalPages).toBe(Math.ceil(legacyAfter.length / 4))

    const expectedIds = legacyAfter.map((so) => so.SoID).sort((a, b) => b - a)
    expect(page1.items.map((so: any) => so.SoID)).toEqual(expectedIds.slice(0, 4))

    const page2 = await backend.invoke("so:getPaged", { category: "all", page: 2, limit: 4 })
    expect(page2.items.map((so: any) => so.SoID)).toEqual(expectedIds.slice(4, 8))
    expect(page2.offset).toBe(4)

    const batteryPage = await backend.invoke("so:getPaged", { category: "battery", page: 1, limit: 2 })
    expect(batteryPage.items).toHaveLength(2)
    expect(batteryPage.items.every((so: any) => so.Category === "battery")).toBe(true)
    expect(batteryPage.totalCount).toBe(baselineBattery + 3)
    expect(batteryPage.categoryCounts.battery).toBe(baselineBattery + 3)
  })

  it("allows the previous page to recover after the only row on the last page is deleted", async () => {
    const backend = await bootBackend(await createSqlJsDriver())
    await backend.login()

    await seedSOs(backend, "tyre", 5)
    await seedSOs(backend, "battery", 2)

    const all: any[] = await backend.invoke("so:getAll")
    expect(all.length).toBeGreaterThan(1)

    // Choose a page size that leaves exactly one row on the final page.
    const limit = all.length - 1
    const lastPage = Math.ceil(all.length / limit)
    expect(lastPage).toBe(2)

    const beforeDelete = await backend.invoke("so:getPaged", { page: lastPage, limit })
    expect(beforeDelete.items).toHaveLength(1)

    await backend.invoke("so:delete", beforeDelete.items[0].SoID)

    const lastPageAfterDelete = await backend.invoke("so:getPaged", { page: lastPage, limit })
    expect(lastPageAfterDelete.items).toHaveLength(0)

    const previousPageAfterDelete = await backend.invoke("so:getPaged", { page: lastPage - 1, limit })
    expect(previousPageAfterDelete.items).toHaveLength(limit)
    expect(previousPageAfterDelete.totalCount).toBe(all.length - 1)
  })
})
