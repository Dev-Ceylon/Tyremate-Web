import { printerService } from "../../../printer/services/printerService"
import type { CustomerStatementResult } from "../models/customerStatement"

function formatLkr(amount: number): string {
  return `LKR ${(Number(amount) || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function buildCustomerStatementPrintData(statement: CustomerStatementResult) {
  const { customer, period, summary, aging, transactions } = statement
  const vatTin = [customer.VatNo ? `VAT: ${customer.VatNo}` : "", customer.TinNo ? `TIN: ${customer.TinNo}` : ""]
    .filter(Boolean)
    .join(" / ")

  return {
    printedAt: new Date().toLocaleString(),
    fromDate: period.fromDate,
    toDate: period.toDate,
    customerCode: customer.CustomerCode || `CUST-${customer.CustomerID}`,
    customerName: customer.Name,
    customerPhone: customer.Phone || "",
    customerAddress: customer.Address || "",
    customerVatNo: vatTin,
    creditLimitLabel:
      customer.CreditLimit !== null ? formatLkr(customer.CreditLimit) : "Unlimited",
    creditTermsLabel:
      customer.CreditPeriodDays > 0 ? `Net ${customer.CreditPeriodDays} days` : "Cash / Due on Invoice",
    creditHold: customer.CreditHold === 1,
    openingBalance: formatLkr(summary.openingBalance),
    totalDebits: formatLkr(summary.totalDebits),
    totalCredits: formatLkr(summary.totalCredits),
    closingBalance: formatLkr(summary.closingBalance),
    hasStoreCredit: summary.availableStoreCredit > 0.005,
    availableStoreCredit: formatLkr(summary.availableStoreCredit),
    netBalanceAfterStoreCredit: formatLkr(summary.netBalanceAfterStoreCredit),
    agingCurrent: formatLkr(aging.current),
    aging1To30: formatLkr(aging.days1To30),
    aging31To60: formatLkr(aging.days31To60),
    aging61To90: formatLkr(aging.days61To90),
    aging90Plus: formatLkr(aging.days90Plus),
    agingTotalOpen: formatLkr(aging.totalOpenInvoices),
    hasPendingCheques: summary.pendingChequeCount > 0,
    pendingChequeCount: String(summary.pendingChequeCount),
    pendingChequeTotal: formatLkr(summary.pendingChequeTotal),
    transactions: transactions.map((tx) => ({
      date: tx.Date,
      typeLabel: tx.TypeLabel,
      reference: tx.Reference,
      dueDate: tx.DueDate || "—",
      description: tx.Description,
      debit: tx.Debit > 0.005 ? formatLkr(tx.Debit) : "—",
      credit: tx.Credit > 0.005 ? formatLkr(tx.Credit) : "—",
      runningBalance: formatLkr(tx.RunningBalance),
    })),
  }
}

export async function printCustomerStatement(
  statement: CustomerStatementResult,
  deviceName: string,
) {
  const payload = buildCustomerStatementPrintData(statement)
  await printerService.printTemplate("customer-statement.html", payload, deviceName)
}

export async function downloadCustomerStatementPdf(statement: CustomerStatementResult) {
  const payload = buildCustomerStatementPrintData(statement)
  const safeCode = (statement.customer.CustomerCode || `CUST-${statement.customer.CustomerID}`)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
  return printerService.downloadTemplatePdf(
    "customer-statement.html",
    payload,
    `Statement-${safeCode}-${statement.period.fromDate}-to-${statement.period.toDate}.pdf`,
  )
}
