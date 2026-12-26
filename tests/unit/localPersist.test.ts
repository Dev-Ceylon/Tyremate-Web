import { describe, expect, it, vi } from "vitest"
import { createCoalescedPersister } from "../../web/worker/localPersist"

describe("createCoalescedPersister", () => {
  it("coalesces overlapping persist calls into a single follow-up run", async () => {
    let releaseFirst!: () => void
    let callCount = 0

    const runPersist = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          callCount += 1
          if (callCount === 1) {
            releaseFirst = resolve
          } else {
            resolve()
          }
        }),
    )

    const persister = createCoalescedPersister(runPersist)

    const p1 = persister.persist()
    const p2 = persister.persist()
    const p3 = persister.persist()
    const p4 = persister.persist()

    expect(runPersist).toHaveBeenCalledTimes(1)

    releaseFirst()
    await Promise.all([p1, p2, p3, p4])
    await persister.waitForIdle()

    // 1 initial run + 1 coalesced follow-up run for p2/p3/p4
    expect(runPersist).toHaveBeenCalledTimes(2)
  })

  it("reports errors via onError and remains usable afterwards", async () => {
    const onError = vi.fn()
    let fail = true
    const persister = createCoalescedPersister(async () => {
      if (fail) throw new Error("disk full")
    }, onError)

    await persister.persist()
    expect(onError).toHaveBeenCalledTimes(1)

    fail = false
    await persister.persist()
    expect(onError).toHaveBeenCalledTimes(1)
  })
})
