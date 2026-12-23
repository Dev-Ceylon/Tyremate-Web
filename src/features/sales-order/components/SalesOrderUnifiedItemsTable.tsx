"use client"
import { StatusBadge } from "../../../shared/ui/StatusBadge"
import type { SOItemRecord } from "../models/salesOrder"

interface SalesOrderUnifiedItemsTableProps {
  items: SOItemRecord[]
}

function getSourceTone(source?: string | null): "approved" | "pending" | "arrived" | "neutral" {
  switch ((source || "").toUpperCase()) {
    case "STOCK":
      return "approved"
    case "MIXED":
      return "arrived"
    case "PO":
      return "pending"
    default:
      return "neutral"
  }
}

export function SalesOrderUnifiedItemsTable({ items }: SalesOrderUnifiedItemsTableProps) {
  const totalQty = items.reduce((sum, item) => sum + Number(item.Quantity || 0), 0)
  const totalValue = items.reduce((sum, item) => sum + Number(item.LineTotal || 0), 0)

  return (
    <section className="table-panel panel panel-strong mt-6">
      <div className="table-panel-header">
        <h2>Order Line Items</h2>
        <div className="header-actions">
          <span className="stat-badge">
            {items.length} line{items.length !== 1 ? "s" : ""} · {totalQty} unit{totalQty !== 1 ? "s" : ""}
          </span>
          <span className="stat-badge">
            Rs {totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="product-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Type</th>
              <th>Source</th>
              <th className="text-right">Ordered</th>
              <th className="text-right">Delivered</th>
              <th className="text-right">Remaining</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Disc %</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.Id}>
                <td>
                  <div className="unified-po-product-header">
                    <span className="unified-po-product-code">
                      {item.ProductCode || `#${item.ProductId}`}
                    </span>
                    <span className="unified-po-product-name">{item.ProductName || "-"}</span>
                  </div>
                </td>
                <td>
                  <StatusBadge
                    label={item.ProductTypeName || item.ProductTypeCode || "-"}
                    tone="neutral"
                  />
                </td>
                <td>
                  <StatusBadge
                    label={item.FulfillmentSource || "STOCK"}
                    tone={getSourceTone(item.FulfillmentSource)}
                  />
                </td>
                <td className="text-right unified-po-amount-cell font-bold">{item.Quantity}</td>
                <td className="text-right unified-po-amount-cell">{item.DeliveredQuantity}</td>
                <td className="text-right unified-po-amount-cell">
                  <span className={Number(item.RemainingQuantity || 0) > 0 ? "text-danger font-bold" : ""}>
                    {item.RemainingQuantity}
                  </span>
                </td>
                <td className="text-right unified-po-amount-cell">
                  Rs {Number(item.UnitPrice || 0).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="text-right unified-po-amount-cell">
                  {Number(item.DiscountPercent || 0)}%
                </td>
                <td className="text-right unified-po-amount-cell">
                  <strong>
                    Rs {Number(item.LineTotal || 0).toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
