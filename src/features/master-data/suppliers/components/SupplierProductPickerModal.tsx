import { AppModal } from "../../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../../shared/ui/progress"
import { PaginationBar } from "../../../../shared/ui/pagination/PaginationBar"
import type { SupplierProductAssociation } from "../models/supplier"
import { useSupplierProductPicker } from "../hooks/useSupplierProductPicker"

type SupplierProductPickerModalProps = {
  isOpen: boolean
  productTypeId: number | null
  productTypeName: string
  selectedProducts: SupplierProductAssociation[]
  onSave: (products: SupplierProductAssociation[]) => void
  onClose: () => void
}

export function SupplierProductPickerModal({
  isOpen,
  productTypeId,
  productTypeName,
  selectedProducts,
  onSave,
  onClose,
}: SupplierProductPickerModalProps) {
  const picker = useSupplierProductPicker({
    isOpen,
    productTypeId,
    selectedProducts,
    onSave,
    onClose,
  })

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Assign ${productTypeName} Products`}
    >
      <div className="opex-filter-bar">
        <input
          type="search"
          className="text-input opex-filter-field--search"
          placeholder={`Search ${productTypeName.toLowerCase()} products...`}
          aria-label="Search unified products"
          value={picker.searchInput}
          onChange={(e) => picker.setSearchInput(e.target.value)}
        />
        <span className="table-count">{picker.draftMap.size} selected</span>
      </div>

      {picker.loading ? (
        <LoadingState message="Loading products…" />
      ) : picker.error ? (
        <p className="hero-text error-text">{picker.error}</p>
      ) : picker.items.length === 0 ? (
        <p className="hero-text">No active {productTypeName} products found.</p>
      ) : (
        <>
          <div className="table-scroll">
            <table className="product-table">
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Code</th>
                  <th>Product</th>
                  <th>Cost Price (LKR)</th>
                  <th>Preferred</th>
                </tr>
              </thead>
              <tbody>
                {picker.items.map((product) => {
                  const selected = picker.draftMap.get(product.Id)
                  return (
                    <tr key={product.Id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={Boolean(selected)}
                          aria-label={`Select ${product.Name}`}
                          onChange={() => picker.toggleProduct(product)}
                        />
                      </td>
                      <td>{product.Code}</td>
                      <td>{product.Name}</td>
                      <td>
                        {selected ? (
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            className="text-input"
                            aria-label={`Cost price for ${product.Name}`}
                            value={selected.LastCostPrice}
                            onChange={(e) => picker.updateCostPrice(product.Id, e.target.value)}
                          />
                        ) : (
                          <span>{Number(product.CostPrice || 0).toFixed(2)}</span>
                        )}
                      </td>
                      <td>
                        {selected ? (
                          <input
                            type="checkbox"
                            checked={Boolean(selected.IsPreferred)}
                            aria-label={`Preferred supplier for ${product.Name}`}
                            onChange={() => picker.togglePreferred(product.Id)}
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            itemCount={picker.items.length}
            totalCount={picker.totalCount}
            page={picker.page}
            limit={picker.limit}
            totalPages={picker.totalPages}
            itemLabel="products"
            onPageChange={picker.setPage}
            onLimitChange={picker.setLimit}
          />
        </>
      )}

      <div className="form-actions">
        <button type="button" className="secondary-action" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="primary-action" onClick={picker.handleApply}>
          Apply ({picker.draftMap.size})
        </button>
      </div>
    </AppModal>
  )
}
