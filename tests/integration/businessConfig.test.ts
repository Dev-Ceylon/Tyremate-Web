import { describe, expect, it } from "vitest"
import Database from "better-sqlite3"
import path from "node:path"
import { bootBackend, createSqlJsDriver, resetBackendModules } from "../helpers/backend"

const ALL_TEMPLATES = [
  "customer-statement.html",
  "dag-payment-receipt.html",
  "dag-payment-summary-receipt.html",
  "invoice-details.html",
  "other-service-details.html",
  "po-details.html",
  "so-details.html",
  "so-payment-receipt.html",
  "so-payment-summary-receipt.html",
  "so-warehouse-dispatch.html",
  "stock-transfer-note.html",
  "supplier-statement.html",
  "test-print.html",
]

describe.each([
  { name: "sql.js", getTarget: () => createSqlJsDriver() },
  { name: "better-sqlite3", getTarget: () => Promise.resolve({ native: new Database(":memory:") as any }) },
])("Company / Business Configuration ($name)", ({ getTarget }) => {
  it("enforces Admin/Super Admin RBAC, validates fields, injects into all 13 templates with HTML escaping, and updates CSV report headers", async () => {
    resetBackendModules()
    const backend = await bootBackend(await getTarget())
    await backend.login() // admin

    // 1. Initially unconfigured
    const initial = await backend.invoke("admin:getBusinessConfig")
    expect(initial.configured).toBe(false)
    expect(initial.businessName).toBe("")

    // Templates fall back to TyreMate when unconfigured
    const templateService = require(path.resolve(__dirname, "../../backend/apps/electron/services/PrintTemplateService"))
    const fallbackInvoice = templateService.render("invoice-details.html", {
      invoiceNumber: "INV-001",
      printedAt: "2026-12-25",
      invoiceDate: "2026-12-25",
      dueDate: "2027-01-25",
      lines: [],
    })
    expect(fallbackInvoice).toContain("<h1>TyreMate</h1>")

    // 2. Non-admin roles (SalesRep, Manager, Cashier) cannot modify business config
    await backend.invoke("admin:createUser", {
      username: "mgr_user",
      password: "Password123!",
      displayName: "Manager User",
      roleIds: [2],
    })
    await backend.invoke("admin:createUser", {
      username: "rep_user",
      password: "Password123!",
      displayName: "Rep User",
      roleIds: [4],
    })

    for (const username of ["mgr_user", "rep_user"]) {
      await backend.login(username, "Password123!")
      await expect(
        backend.invoke("admin:setBusinessConfig", {
          businessName: "Unauthorized Co",
          address: "123 Street",
          phone: "0112223333",
        }),
      ).rejects.toThrow(/permission/i)
    }

    // 3. Admin can validate & save business config
    await backend.login()
    await expect(
      backend.invoke("admin:setBusinessConfig", {
        businessName: "",
        address: "No 10, Kandy Rd",
        phone: "0812223344",
      }),
    ).rejects.toThrow(/Business name is required/i)

    await expect(
      backend.invoke("admin:setBusinessConfig", {
        businessName: "TyreHouse & Sons",
        address: "No 10, Kandy Rd",
        phone: "0812223344",
        email: "not-an-email",
      }),
    ).rejects.toThrow(/valid business email/i)

    const saved = await backend.invoke("admin:setBusinessConfig", {
      businessName: "TyreHouse & Sons <PVT>",
      tagline: "Quality Tyres & Batteries",
      address: "No 10, Peradeniya Road, Kandy",
      phone: "081-222-3344",
      secondaryPhone: "077-555-6677",
      email: "sales@tyrehouse.lk",
      website: "www.tyrehouse.lk",
      registrationNo: "PV-998877",
      vatNo: "VAT-112233",
      tinNo: "TIN-445566",
      footerNote: "All tyres carry manufacturer warranty.",
    })
    expect(saved.configured).toBe(true)
    expect(saved.businessName).toBe("TyreHouse & Sons <PVT>")
    expect(saved.contactLine).toContain("Tel: 081-222-3344 / 077-555-6677")
    expect(saved.taxLine).toContain("Reg No: PV-998877 | VAT: VAT-112233 | TIN: TIN-445566")

    // 4. Every one of the 13 templates renders configured company details & escapes HTML
    for (const tpl of ALL_TEMPLATES) {
      const html = templateService.render(tpl, {
        lines: [],
        items: [],
        entries: [],
        payments: [],
        locations: [],
      })
      expect(html, tpl).toContain("TyreHouse &amp; Sons &lt;PVT&gt;")
      expect(html, tpl).toContain("No 10, Peradeniya Road, Kandy")
      expect(html, tpl).not.toContain("<h1>TyreMate</h1>")
    }

    // 5. CSV report export uses configured business name
    const reportService = require(path.resolve(__dirname, "../../backend/packages/services/reportService"))
    const csv = await reportService.exportSalesReportToCsv({ type: "summary", preset: "month" })
    expect(csv.csvContent).toContain("TYREHOUSE & SONS <PVT> - SALES EXECUTIVE SUMMARY REPORT")
  })
})
