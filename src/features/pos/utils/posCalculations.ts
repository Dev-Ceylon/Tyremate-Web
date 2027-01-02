import type { PosCartItem, PosCheckoutResult, PosReceiptTemplate, PosTenderInput } from "../models/pos"

export function roundPosMoney(value: number): number {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100
}

export function computeLineTotal(item: Pick<PosCartItem, "quantity" | "unitPrice" | "discountPercent">): number {
  const gross = Number(item.quantity || 0) * Number(item.unitPrice || 0)
  const discount = Math.max(0, Math.min(100, Number(item.discountPercent || 0)))
  return roundPosMoney(gross * (1 - discount / 100))
}

export function computeCartTotals(items: PosCartItem[], orderDiscountPercent = 0) {
  const subtotal = roundPosMoney(items.reduce((sum, item) => sum + computeLineTotal(item), 0))
  const safeOrderDiscount = Math.max(0, Math.min(100, Number(orderDiscountPercent || 0)))
  const orderDiscountAmount = roundPosMoney(subtotal * (safeOrderDiscount / 100))
  const netTotal = roundPosMoney(Math.max(0, subtotal - orderDiscountAmount))
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)
  return { subtotal, orderDiscountAmount, netTotal, itemCount }
}

export function computeSplitTenderSummary(netTotal: number, tenders: PosTenderInput[]) {
  let remaining = roundPosMoney(netTotal)
  let totalTendered = 0
  let changeDue = 0

  for (const t of tenders) {
    const amt = roundPosMoney(Math.max(0, Number(t.amountTendered || 0)))
    totalTendered = roundPosMoney(totalTendered + amt)
    if (t.paymentTypeCode === "csh" && amt > remaining) {
      changeDue = roundPosMoney(changeDue + (amt - remaining))
      remaining = 0
    } else {
      remaining = roundPosMoney(Math.max(0, remaining - amt))
    }
  }

  return {
    totalTendered: roundPosMoney(totalTendered),
    remainingDue: remaining,
    changeDue,
    canComplete: tenders.length > 0 && remaining <= 0.01 && totalTendered > 0,
  }
}

export function escapeReceiptHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

const TENDER_LABELS: Record<string, string> = {
  csh: "Cash",
  card: "Card",
  btr: "Bank Transfer",
  wlt: "Wallet",
  chq: "Cheque",
}

export function buildThermalReceiptHtml(result: PosCheckoutResult, templateOverride?: PosReceiptTemplate): string {
  const tpl = templateOverride || result.template
  const widthMm = Number(tpl.PaperWidthMm) === 58 ? 58 : 80
  const items = result.so.items || []
  const rowsHtml = items
    .map((item) => {
      const name = escapeReceiptHtml(item.ProductName || item.ProductCode || `#${item.ProductId}`)
      const qty = Number(item.Quantity || 0)
      const price = Number(item.UnitPrice || 0).toFixed(2)
      const lineTotal = Number(item.LineTotal || 0).toFixed(2)
      return `<tr>
        <td><div class="item-name">${name}</div><div class="item-meta">${qty} x ${price}</div></td>
        <td class="num">${lineTotal}</td>
      </tr>`
    })
    .join("")

  const tendersHtml = (result.tenders || [])
    .map((t) => {
      const label = escapeReceiptHtml(TENDER_LABELS[t.PaymentTypeCode] || t.PaymentTypeCode)
      const amt = Number(t.AmountTendered || t.Amount || 0).toFixed(2)
      return `<div class="kv"><span>${label}</span><span>${amt}</span></div>`
    })
    .join("")

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeReceiptHtml(result.so.SoNumber)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      width: ${widthMm - 4}mm;
      margin: 0 auto;
      font-family: "Courier New", monospace;
      font-size: ${widthMm === 58 ? "11px" : "12px"};
      color: #111;
      line-height: 1.35;
    }
    .center { text-align: center; }
    .title { font-size: 15px; font-weight: 700; margin-bottom: 2px; }
    .muted { color: #444; font-size: 10px; }
    .divider { border-top: 1px dashed #333; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 2px 0; vertical-align: top; }
    .num { text-align: right; white-space: nowrap; }
    .item-name { font-weight: 600; }
    .item-meta { font-size: 10px; color: #444; }
    .kv { display: flex; justify-content: space-between; margin: 2px 0; }
    .total { font-size: 14px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="center">
    ${tpl.ShowLogo ? `<div class="title">${escapeReceiptHtml(tpl.HeaderTitle || "TyreMate")}</div>` : ""}
    ${tpl.SubHeader ? `<div class="muted">${escapeReceiptHtml(tpl.SubHeader)}</div>` : ""}
  </div>
  <div class="divider"></div>
  <div class="kv"><span>Receipt:</span><span>${escapeReceiptHtml(result.so.SoNumber)}</span></div>
  <div class="kv"><span>Date:</span><span>${escapeReceiptHtml(result.so.Date)}</span></div>
  ${tpl.ShowCustomer && result.so.CustomerName ? `<div class="kv"><span>Customer:</span><span>${escapeReceiptHtml(result.so.CustomerName)}</span></div>` : ""}
  <div class="divider"></div>
  <table>${rowsHtml}</table>
  <div class="divider"></div>
  <div class="kv total"><span>TOTAL</span><span>LKR ${Number(result.netTotal || 0).toFixed(2)}</span></div>
  ${tendersHtml}
  ${result.changeDue > 0 ? `<div class="kv"><span>Change Due</span><span>LKR ${Number(result.changeDue).toFixed(2)}</span></div>` : ""}
  ${tpl.FooterText ? `<div class="divider"></div><div class="center muted">${escapeReceiptHtml(tpl.FooterText)}</div>` : ""}
</body>
</html>`
}
