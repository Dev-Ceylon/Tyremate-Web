import { AppModal } from "../../../shared/ui/modal/AppModal"
import { LoadingState } from "../../../shared/ui/progress"
import type { ExpenseType } from "../models/expense"
import { useExpenseCategoriesModal } from "../hooks/useExpenseCategoriesModal"

type ExpenseCategoriesDialogProps = {
  isOpen: boolean
  onClose: () => void
}

export function ExpenseCategoriesDialog({ isOpen, onClose }: ExpenseCategoriesDialogProps) {
  const {
    categories,
    loading,
    saving,
    error,
    expenseType,
    setExpenseType,
    code,
    setCode,
    name,
    setName,
    description,
    setDescription,
    handleCreate,
    handleToggle,
  } = useExpenseCategoriesModal(isOpen)

  return (
    <AppModal isOpen={isOpen} title="OPEX & CAPEX Categories" onClose={onClose}>
      <form onSubmit={handleCreate} className="opex-form">
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <div className="form-grid-3">
          <label className="field-label">
            <span>Type</span>
            <select
              className="text-input"
              value={expenseType}
              onChange={(e) => setExpenseType(e.target.value as ExpenseType)}
            >
              <option value="OPEX">OPEX</option>
              <option value="CAPEX">CAPEX</option>
            </select>
          </label>
          <label className="field-label">
            <span>Code *</span>
            <input
              type="text"
              className="text-input"
              placeholder="e.g. OPX-SEC"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
            />
          </label>
          <label className="field-label">
            <span>Category Name *</span>
            <input
              type="text"
              className="text-input"
              placeholder="e.g. Security Services"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="opex-category-add-row">
          <input
            type="text"
            className="text-input"
            placeholder="Optional description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <button type="submit" className="primary-action" disabled={saving}>
            {saving ? "Adding…" : "Add Category"}
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingState message="Loading categories…" />
      ) : (
        <div className="table-scroll">
          <table className="product-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Type</th>
                <th>Name</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((cat) => (
                <tr key={cat.Id}>
                  <td>{cat.Code}</td>
                  <td>{cat.ExpenseType}</td>
                  <td>{cat.Name}</td>
                  <td>{cat.IsActive === 1 ? "Active" : "Inactive"}</td>
                  <td>
                    <button
                      type="button"
                      className="secondary-action"
                      onClick={() => handleToggle(cat)}
                    >
                      {cat.IsActive === 1 ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppModal>
  )
}
