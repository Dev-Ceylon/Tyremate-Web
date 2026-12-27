import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const rootDir = path.resolve(__dirname, "../..")

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), "utf8")
}

describe("Frontend Optimization Guardrails (DEVELOPMENT.md §2.4)", () => {
  it("uses bounded invoice:getBySourceIds in useRecordDeliveryInvoice instead of full-table getAll()", () => {
    const content = readSrc("src/features/sales-order/hooks/useRecordDeliveryInvoice.ts")
    expect(content).toContain("invoiceService.getBySourceIds")
    expect(content).not.toContain("invoiceService.getAll()")
  })

  it("uses bounded searchCustomers in DAG and Direct Invoice forms instead of unbounded getCustomers()", () => {
    const dagForm = readSrc("src/features/dag/hooks/useDagForm.ts")
    const directInvoiceForm = readSrc("src/features/invoice/hooks/useDirectInvoiceForm.ts")

    expect(dagForm).toContain("window.api.customers.searchCustomers")
    expect(dagForm).not.toContain("customerService.getCustomers()")

    expect(directInvoiceForm).toContain("window.api.customers.searchCustomers")
    expect(directInvoiceForm).not.toContain("window.api.customers.getCustomers()")
  })

  it("splits summary fetches from list/search/pagination effects", () => {
    const opex = readSrc("src/features/opex/hooks/useOpexCapexPage.ts")
    const transfers = readSrc("src/features/stock-transfer/hooks/useStockTransfers.ts")
    const adjustments = readSrc("src/features/stock-adjustment/hooks/useStockAdjustments.ts")
    const bills = readSrc("src/features/supplier-payables/hooks/useSupplierBills.ts")

    expect(opex).not.toContain("Promise.all([\n      expenseClient.getPaged(filters),\n      expenseClient.getSummary(")
    expect(transfers).toContain("useDebouncedValue")
    expect(transfers).toContain("loadSummary")
    expect(adjustments).toContain("useDebouncedValue")
    expect(adjustments).toContain("loadSummary")
    expect(bills).toContain("useDebouncedValue")
    expect(bills).toContain("loadSummary")
  })

  it("paginates Invoice, Customers, Suppliers, and Purchase Orders list pages", () => {
    const invoices = readSrc("src/features/invoice/pages/InvoiceListPage.tsx")
    const customers = readSrc("src/features/master-data/customers/pages/CustomersListPage.tsx")
    const suppliers = readSrc("src/features/master-data/suppliers/pages/SuppliersListPage.tsx")
    const pos = readSrc("src/features/purchase-order/pages/PurchaseOrderListPage.tsx")

    for (const src of [invoices, customers, suppliers, pos]) {
      expect(src).toContain("PaginationBar")
    }
  })

  it("lazy-loads heavy modals and gates them on open state in SO and DAG detail pages", () => {
    const soPage = readSrc("src/features/sales-order/pages/SalesOrderDetailsPage.tsx")
    const dagPage = readSrc("src/features/dag/pages/DagDetailsPage.tsx")

    expect(soPage).toContain("lazy(")
    expect(soPage).toContain("Suspense")
    expect(soPage).toContain("anyPrinterModalOpen")

    expect(dagPage).toContain("lazy(")
    expect(dagPage).toContain("Suspense")
  })
})
