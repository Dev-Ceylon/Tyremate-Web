import { api, expect, expectNoAppErrors, login, test } from "./fixtures"

test.describe("sales rep performance analytics (Admin & Super Admin only)", () => {
  test("Admin views leaderboard, exports CSV, inspects individual rep scorecard, calendar, and drill-downs", async ({
    page,
    errors,
  }) => {
    await login(page)
    await api(page, `await window.api.admin.seedSampleData({ includeStock: true })`)

    // Open Sales Rep Performance directly and verify leaderboard renders
    await page.goto("./sales-rep-performance/")
    await expect(page.getByRole("heading", { name: "Sales Rep Performance" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Sales Representative Leaderboard" })).toBeVisible()

    // Verify seeded salesrep appears in the leaderboard and click View to open individual scorecard
    const viewButtons = page.getByRole("button", { name: /^View$/i })
    await expect(viewButtons.first()).toBeVisible()
    await viewButtons.first().click()

    // Individual Scorecard view
    await expect(page.getByText("Individual Performance Scorecard")).toBeVisible()
    await expect(page.getByRole("heading", { name: "4-Pillar Performance Breakdown" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Revenue Trend vs Target Pace" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Monthly Activity & Quota Calendar" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Operational Drill-Down" })).toBeVisible()

    // Click the first non-disabled calendar day to open the single-day activity inspector
    const enabledDay = page.locator(".srp-cal-cell:not(.is-blank):not(:disabled)").first()
    await expect(enabledDay).toBeVisible()
    await enabledDay.click()
    await expect(page.getByRole("heading", { name: /Activity Detail/i })).toBeVisible()

    // Switch through all 4 drill-down tabs
    await page.getByRole("tab", { name: /Recent Orders/i }).click()
    await page.getByRole("tab", { name: /Recent Inquiries/i }).click()
    await page.getByRole("tab", { name: /Policy Deviations/i }).click()
    await page.getByRole("tab", { name: /Top Customers/i }).click()

    // Return to leaderboard
    await page.getByRole("button", { name: /Leaderboard/i }).click()
    await expect(page.getByRole("heading", { name: "Sales Representative Leaderboard" })).toBeVisible()

    // Export CSV works cleanly
    const downloadPromise = page.waitForEvent("download")
    await page.getByRole("button", { name: /Export CSV/i }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/^sales-rep-performance-.*\.csv$/)

    expectNoAppErrors(errors)
  })

  test("restricts Sales Rep Performance strictly to Admin and Super Admin (blocks Manager and SalesRep)", async ({
    page,
    errors,
  }) => {
    await login(page)
    await api(
      page,
      `await window.api.admin.createUser({ username: "mgr.perf", password: "password123", displayName: "Branch Mgr", roleIds: [2] })`
    )

    // Sign out Admin and sign in as Manager
    await page.getByRole("button", { name: "Sign Out" }).first().click()
    await login(page, "mgr.perf", "password123")

    // Direct URL navigation shows Admin Access Required without triggering uncaught errors
    await page.goto("./sales-rep-performance/")
    await expect(page.getByRole("heading", { name: "Admin Access Required" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Sales Representative Leaderboard" })).toHaveCount(0)

    // Sign out Manager and sign in as SalesRep
    await page.getByRole("button", { name: "Sign Out" }).first().click()
    await expect(page.getByRole("heading", { name: "Sign in to TyreMate" })).toBeVisible()
    await page.locator("#username").fill("salesrep")
    await page.locator("#password").fill("1234")
    await page.getByRole("button", { name: "Login" }).click()
    await expect(page.getByRole("heading", { name: "Sign in to TyreMate" })).toHaveCount(0)

    await page.goto("./sales-rep-performance/")
    await expect(page.getByRole("heading", { name: "Admin Access Required" })).toBeVisible()
    expect(errors.pageErrors, "uncaught page errors").toEqual([])
  })
})
