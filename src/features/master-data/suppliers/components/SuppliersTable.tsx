import { getSupplierTypeBadgeClass, getSupplierTypeName } from "../constants/supplierTypeConstants"
import { formatLKR } from "../../../../shared/utils/formatters"
import type { SupplierRecord } from "../models/supplier"

type SuppliersTableProps = {
  suppliers: SupplierRecord[]
  deletingSupplierId?: number | null
  onStatement?: (supplier: SupplierRecord) => void
  onEdit?: (supplier: SupplierRecord) => void
  onDelete?: (supplier: SupplierRecord) => void
}

export function SuppliersTable({
  suppliers,
  deletingSupplierId = null,
  onStatement,
  onEdit,
  onDelete,
}: SuppliersTableProps) {
  if (suppliers.length === 0) {
    return <p className="table-empty">No suppliers found.</p>
  }

  return (
    <div className="tm-table-scroll">
      <table className="product-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Name</th>
            <th>Type</th>
            <th>Contact</th>
            <th>Terms</th>
            <th className="text-right">Payable</th>
            <th>TIN</th>
            <th>VAT</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {suppliers.map((supplier) => {
            const payable = Number(supplier.OutstandingPayable ?? 0)
            return (
              <tr key={supplier.SupplierID}>
                <td>{supplier.SupplierCode}</td>
                <td>{supplier.Name}</td>
                <td>
                  <span className={getSupplierTypeBadgeClass(supplier.SupplierTypeCode)}>
                    {supplier.ProductTypeName || supplier.SupplierTypeName || getSupplierTypeName(supplier.SupplierTypeCode)}
                  </span>
                </td>
                <td>{supplier.Contact || "-"}</td>
                <td className="customer-stmt-nowrap">Net {supplier.CreditTermDays ?? 30}d</td>
                <td className="text-right customer-stmt-nowrap">
                  <strong className={payable > 0 ? "text-danger" : ""}>
                    {formatLKR(payable)}
                  </strong>
                </td>
                <td>{supplier.TinNo || "-"}</td>
                <td>{supplier.VatNo || "-"}</td>
                <td>
                  <div className="table-actions">
                    {onStatement ? (
                      <button
                        type="button"
                        className="secondary-action table-action"
                        onClick={() => onStatement(supplier)}
                      >
                        Statement
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onEdit?.(supplier)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="secondary-action table-action"
                      onClick={() => onDelete?.(supplier)}
                      disabled={deletingSupplierId === supplier.SupplierID}
                    >
                      {deletingSupplierId === supplier.SupplierID ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
