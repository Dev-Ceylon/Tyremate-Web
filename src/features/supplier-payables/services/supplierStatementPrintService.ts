import { printerService } from "../../printer/services/printerService"
import type { SupplierStatementResult } from "../models/supplierStatement"

function formatLkr(amount: number): string {
  return `LKR ${(Number(amount) || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function buildSupplierStatementPrintData(statement: SupplierStatementResult) {
  const { supplier, period, summary, aging, transactions } = statement
  const vatTin = [
    supplier.VatNo ? `VAT: ${supplier.VatNo}` : "",
    supplier.TinNo ? `TIN: ${supplier.TinNo}` : "",
  ]
    .filter(Boolean)
    .join(" / ")

  return {
    printedAt: new Date().toLocaleString(),
    fromDate: period.fromDate,
    toDate: period.toDate,
    supplierCode: supplier.SupplierCode || `SUP-${supplier.SupplierID}`,
    supplierName: supplier.Name,
    supplierPhone: supplier.Phone || "",
    supplierAddress: supplier.Address || "",
    supplierVatNo: vatTin,
    creditLimitLabel:
      supplier.CreditLimit !== null ? formatLkr(supplier.CreditLimit) : "Unlimited",
    creditTermsLabel:
      supplier.CreditTermDays > 0 ? `Net ${supplier.CreditTermDays} days` : "Cash / Due on Bill",
    openingBalance: formatLkr(summary.openingBalance),
    totalBilled: formatLkr(summary.totalBilled),
    totalSettled: formatLkr(summary.totalSettled),
    closingBalance: formatLkr(summary.closingBalance),
    hasPendingCheques: summary.pendingChequeCount > 0,
    pendingChequeCount: String(summary.pendingChequeCount),
    pendingChequeTotal: formatLkr(summary.pendingChequeTotal),
    netBalanceAfterPendingCheques: formatLkr(summary.netBalanceAfterPendingCheques),
    agingCurrent: formatLkr(aging.current),
    aging1To30: formatLkr(aging.days1To30),
    aging31To60: formatLkr(aging.days31To60),
    aging61To90: formatLkr(aging.days61To90),
    aging90Plus: formatLkr(aging.days90Plus),
    agingTotalOpen: formatLkr(aging.totalOpenBills),
    transactions: transactions.map((tx) => ({
      date: tx.Date,
      typeLabel: tx.TypeLabel,
      reference: tx.Reference,
      dueDate: tx.DueDate || "—",
      description: tx.Description,
      billed: tx.Billed > 0.005 ? formatLkr(tx.Billed) : "—",
      settled: tx.Settled > 0.005 ? formatLkr(tx.Settled) : "—",
      runningBalance: formatLkr(tx.RunningBalance),
    })),
  }
}

export async function printSupplierStatement(
  statement: SupplierStatementResult,
  deviceName: string,
) {
  const payload = buildSupplierStatementPrintData(statement)
  await printerService.printTemplate("supplier-statement.html", payload, deviceName)
}

export async function downloadSupplierStatementPdf(statement: SupplierStatementResult) {
  const payload = buildSupplierStatementPrintData(statement)
  const safeCode = (statement.supplier.SupplierCode || `SUP-${statement.supplier.SupplierID}`).replace(
    /[^a-zA-Z0-9_-]/g,
    "_",
  )
  return printerService.downloadTemplatePdf(
    "supplier-statement.html",
    payload,
    `Supplier-Statement-${safeCode}-${statement.period.fromDate}-to-${statement.period.toDate}.pdf`,
  )
}
