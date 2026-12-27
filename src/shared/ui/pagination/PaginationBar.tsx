import { useCallback, type ChangeEvent } from "react"

type PaginationBarProps = {
  itemCount: number
  totalCount: number
  page: number
  limit: number
  totalPages: number
  itemLabel?: string
  pageSizes?: number[]
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100]

export function PaginationBar({
  itemCount,
  totalCount,
  page,
  limit,
  totalPages,
  itemLabel = "entries",
  pageSizes = DEFAULT_PAGE_SIZES,
  onPageChange,
  onLimitChange,
}: PaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages)

  const handleLimitChange = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      onLimitChange(Number(e.target.value))
      onPageChange(1)
    },
    [onLimitChange, onPageChange],
  )

  const handlePrevious = useCallback(() => {
    onPageChange(Math.max(1, page - 1))
  }, [onPageChange, page])

  const handleNext = useCallback(() => {
    onPageChange(Math.min(safeTotalPages, page + 1))
  }, [onPageChange, page, safeTotalPages])

  return (
    <div className="report-pagination-bar">
      <div className="pagination-info">
        <span>
          Showing <strong>{itemCount}</strong> of <strong>{totalCount}</strong> {itemLabel}
        </span>
        <select
          className="page-size-select"
          aria-label="Rows per page"
          value={limit}
          onChange={handleLimitChange}
        >
          {pageSizes.map((size) => (
            <option key={size} value={size}>
              {size} / page
            </option>
          ))}
        </select>
      </div>
      <div className="pagination-actions">
        <span className="page-indicator">
          Page {page} of {safeTotalPages}
        </span>
        <button
          type="button"
          className="secondary-action pagination-btn"
          disabled={page <= 1}
          onClick={handlePrevious}
        >
          Previous
        </button>
        <button
          type="button"
          className="secondary-action pagination-btn"
          disabled={page >= safeTotalPages}
          onClick={handleNext}
        >
          Next
        </button>
      </div>
    </div>
  )
}
