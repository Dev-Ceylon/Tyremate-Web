import { useCallback } from "react"
import { useSuppliersListPage } from "../hooks/useSuppliersListPage"
import { SuppliersTable } from "../components/SuppliersTable"
import { LoadingState } from "../../../../shared/ui/progress"
import { PaginationBar } from "../../../../shared/ui/pagination/PaginationBar"
import type { SupplierRecord } from "../models/supplier"

export default function SuppliersListPage() {
  const {
    loading,
    error,
    deletingSupplierId,
    productTypes,
    searchInput,
    setSearchInput,
    typeFilter,
    setTypeFilter,
    filteredCount,
    pagedSuppliers,
    page,
    setPage,
    limit,
    setLimit,
    totalPages,
    refresh,
    handleOpenStatement,
    handleEditSupplier,
    handleDeleteSupplier,
  } = useSuppliersListPage()

  const onTypeFilterChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      setTypeFilter(e.target.value)
    },
    [setTypeFilter],
  )

  const onSearchInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSearchInput(e.target.value)
    },
    [setSearchInput],
  )

  const onDeleteClick = useCallback(
    (supplier: SupplierRecord) => {
      void handleDeleteSupplier(supplier)
    },
    [handleDeleteSupplier],
  )

  return (
    <section className="table-panel panel panel-strong">
      <div className="table-panel-header">
        <div>
          <p className="section-label">Supplier Table</p>
          <h2>Current supplier records</h2>
        </div>
        <div className="header-actions">
          <select
            className="text-input"
            aria-label="Filter suppliers by product type"
            value={typeFilter}
            onChange={onTypeFilterChange}
          >
            <option value="ALL">All Types</option>
            {productTypes.map((pt) => (
              <option key={pt.Id} value={`pt:${pt.Id}`}>
                {pt.Name}
              </option>
            ))}
            <option value="st:cns">Consumables</option>
            <option value="st:gen">General</option>
          </select>
          <input
            type="text"
            className="text-input search-input"
            placeholder="Search suppliers..."
            value={searchInput}
            onChange={onSearchInputChange}
            aria-label="Search suppliers"
          />
          <span className="table-count">{filteredCount} items</span>
          <button className="secondary-action" onClick={refresh} type="button">
            Refresh
          </button>
        </div>
      </div>

      {loading ? <LoadingState message="Loading suppliers…" /> : null}
      {error ? <p className="hero-text">{error}</p> : null}
      {!loading && !error ? (
        <>
          <div className="table-scroll table-scroll-wide">
            <SuppliersTable
              suppliers={pagedSuppliers}
              deletingSupplierId={deletingSupplierId}
              onStatement={handleOpenStatement}
              onEdit={handleEditSupplier}
              onDelete={onDeleteClick}
            />
          </div>
          <PaginationBar
            itemCount={pagedSuppliers.length}
            totalCount={filteredCount}
            page={page}
            limit={limit}
            totalPages={totalPages}
            itemLabel="suppliers"
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        </>
      ) : null}
    </section>
  )
}
