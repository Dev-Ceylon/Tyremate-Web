"use client"
import type { InquiryItemRecord } from "../models/inquiry"

interface InquiryUnifiedItemsTableProps {
  items: InquiryItemRecord[]
}

export function InquiryUnifiedItemsTable({ items }: InquiryUnifiedItemsTableProps) {
  const totalQty = items.reduce((sum, item) => sum + Number(item.Quantity || 0), 0)
  const totalValue = items.reduce((sum, item) => sum + Number(item.LineTotal || 0), 0)

  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Unified Line Items</p>
          <h2>{items.length} Product(s) · {totalQty} Unit(s)</h2>
        </div>
        <strong>
          Total: Rs. {totalValue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </strong>
      </div>

      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Product</th>
              <th>Type</th>
              <th className="text-end">Qty</th>
              <th className="text-end">Available</th>
              <th className="text-end">Need To Order</th>
              <th className="text-end">Unit Price</th>
              <th className="text-end">Discount %</th>
              <th className="text-end">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.Id}>
                <td>
                  <strong>{item.ProductCode || `#${item.ProductId}`}</strong>
                </td>
                <td>{item.ProductName || "-"}</td>
                <td>{item.ProductTypeName || item.ProductTypeCode || "-"}</td>
                <td className="text-end">{item.Quantity}</td>
                <td className="text-end">{item.AvailableQuantity ?? 0}</td>
                <td className="text-end">{item.NeedToOrderQty ?? 0}</td>
                <td className="text-end">{Number(item.UnitPrice || 0).toFixed(2)}</td>
                <td className="text-end">{Number(item.DiscountPercent || 0).toFixed(2)}%</td>
                <td className="text-end">{Number(item.LineTotal || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
