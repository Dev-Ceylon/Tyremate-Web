import { expect, test } from "./fixtures"

/**
 * Installable app (PWA): Android/desktop Chrome offer "Install app" only when
 * the manifest, icons and service worker are valid; iPhone uses the
 * apple-* tags and the touch icon for "Add to Home Screen".
 */
test.describe("installable app (PWA)", () => {
  test("meets Chrome's install criteria and has home-screen icons", async ({ page, context }) => {
    await page.goto("login/")
    await page.locator("h1").waitFor()
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    expect(scope).toMatch(/\/tyremate-web\/$/)

    const cdp = await context.newCDPSession(page)
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors")
    expect(installabilityErrors).toEqual([])

    const manifest = await (await page.request.get("manifest.webmanifest")).json()
    expect(manifest).toMatchObject({ name: "TyreMate ERP", short_name: "TyreMate", display: "standalone", start_url: "./" })
    for (const icon of manifest.icons as { src: string }[]) {
      expect((await page.request.get(icon.src)).ok(), icon.src).toBe(true)
    }

    // iPhone / iPad "Add to Home Screen".
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes")
    const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href")
    expect((await page.request.get(touchIcon!)).ok()).toBe(true)
  })

  test("shows a friendly page when opened without a connection", async ({ page, context }) => {
    await page.goto("login/")
    await page.evaluate(async () => navigator.serviceWorker.ready)
    await page.reload() // the page is now controlled by the service worker
    await context.setOffline(true)
    await page.goto("invoices/").catch(() => {})
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible()
    await context.setOffline(false)
    await page.getByRole("button", { name: "Try again" }).click()
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeHidden()
  })
})
