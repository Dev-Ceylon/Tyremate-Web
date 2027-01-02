import { describe, expect, it } from "vitest"
import {
  buildThermalReceiptHtml,
  computeCartTotals,
  computeSplitTenderSummary,
} from "../../src/features/pos/utils/posCalculations"
import { encodeCode128B } from "../../src/features/pos/utils/code128Svg"

describe("POS calculations, Code128 SVG & receipt escaping", () => {
  it("computes line discounts and order-level discounts accurately", () => {
    const totals = computeCartTotals(
      [
        {
          productId: 1,
          code: "P-1",
          barcode: null,
          name: "Item A",
          unit: "Pcs",
          unitPrice: 1000,
          maxDiscountPercent: 20,
          quantity: 2,
          discountPercent: 10, // 1800
          availableQuantity: 5,
        },
        {
          productId: 2,
          code: "P-2",
          barcode: null,
          name: "Item B",
          unit: "Pcs",
          unitPrice: 500,
          maxDiscountPercent: 10,
          quantity: 1,
          discountPercent: 0, // 500
          availableQuantity: 3,
        },
      ],
      10, // 10% off 2300 => 2070
    )

    expect(totals.itemCount).toBe(3)
    expect(totals.subtotal).toBe(2300)
    expect(totals.orderDiscountAmount).toBe(230)
    expect(totals.netTotal).toBe(2070)
  })

  it("computes split tenders and cash change due", () => {
    const partial = computeSplitTenderSummary(5000, [
      { paymentTypeCode: "card", amountTendered: 3000 },
    ])
    expect(partial.remainingDue).toBe(2000)
    expect(partial.canComplete).toBe(false)

    const paid = computeSplitTenderSummary(5000, [
      { paymentTypeCode: "card", amountTendered: 3000 },
      { paymentTypeCode: "csh", amountTendered: 2500 },
    ])
    expect(paid.remainingDue).toBe(0)
    expect(paid.changeDue).toBe(500)
    expect(paid.canComplete).toBe(true)
  })

  it("encodes Code128-B bars for barcode labels", () => {
    const encoded = encodeCode128B("TM00000001")
    expect(encoded.totalWidth).toBeGreaterThan(0)
    expect(encoded.bars.length).toBeGreaterThan(10)
  })

  it("escapes <style>, <script>, and mixed-case HTML tags in thermal receipt HTML", () => {
    const html = buildThermalReceiptHtml({
      so: {
        SoID: 1,
        SoNumber: "SO-1",
        Date: "2027-01-02",
        CustomerName: "<STYLE>body{display:none}</style>",
        items: [
          {
            Id: 1,
            ProductId: 10,
            ProductName: '<script>alert(1)</script>Tyre',
            Quantity: 1,
            UnitPrice: 1000,
            DiscountPercent: 0,
            LineTotal: 1000,
          },
        ],
      },
      tenders: [{ PaymentTypeCode: "csh", Amount: 1000, AmountTendered: 1000, ChangeGiven: 0, Reference: null }],
      changeDue: 0,
      netTotal: 1000,
      template: {
        Id: 1,
        PaperWidthMm: 58,
        HeaderTitle: "<style>h1{color:red}</style>",
        SubHeader: "Sub",
        FooterText: "</style ><script>x</script>",
        ShowLogo: true,
        ShowTaxBreakdown: true,
        ShowBarcode: true,
        ShowCashier: true,
        ShowCustomer: true,
        UpdatedAt: null,
        UpdatedBy: null,
      },
    })

    expect(html).toContain("&lt;STYLE&gt;body{display:none}&lt;/style&gt;")
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;Tyre")
    expect(html).toContain("&lt;style&gt;h1{color:red}&lt;/style&gt;")
    expect(html).toContain("&lt;/style &gt;&lt;script&gt;x&lt;/script&gt;")
  })
})
