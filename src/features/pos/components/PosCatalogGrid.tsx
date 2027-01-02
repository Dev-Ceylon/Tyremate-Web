import { useCallback } from "react"
import { Camera, Search, Star } from "lucide-react"
import { LoadingState } from "../../../shared/ui/progress"
import { PaginationBar } from "../../../shared/ui/pagination/PaginationBar"
import type { ProductTypeRecord } from "../../products/models/productTypes"
import type { PosCatalogProduct } from "../models/pos"

interface PosCatalogGridProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>
  products: PosCatalogProduct[]
  loading: boolean
  total: number
  page: number
  limit: number
  totalPages: number
  productTypes: ProductTypeRecord[]
  selectedTypeId: number | null
  selectedLocationId: number | null
  cartQtyByProductId: Record<number, number>
  favoritesOnly: boolean
  searchInput: string
  onSearchChange: (value: string) => void
  onBarcodeEnter: (barcode: string) => void
  onTypeSelect: (typeId: number | null) => void
  onToggleFavoritesOnly: () => void
  onOpenCameraScanner: () => void
  onAddProduct: (product: PosCatalogProduct) => void
  onToggleFavorite: (product: PosCatalogProduct) => void
  onPageChange: (page: number) => void
  onLimitChange: (limit: number) => void
}

export function PosCatalogGrid({
  searchInputRef,
  products,
  loading,
  total,
  page,
  limit,
  totalPages,
  productTypes,
  selectedTypeId,
  selectedLocationId,
  cartQtyByProductId,
  favoritesOnly,
  searchInput,
  onSearchChange,
  onBarcodeEnter,
  onTypeSelect,
  onToggleFavoritesOnly,
  onOpenCameraScanner,
  onAddProduct,
  onToggleFavorite,
  onPageChange,
  onLimitChange,
}: PosCatalogGridProps) {
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onSearchChange(e.target.value)
    },
    [onSearchChange],
  )

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && searchInput.trim()) {
        e.preventDefault()
        onBarcodeEnter(searchInput.trim())
        onSearchChange("")
      }
    },
    [searchInput, onBarcodeEnter, onSearchChange],
  )

  const handleSelectAllTypes = useCallback(() => {
    onTypeSelect(null)
  }, [onTypeSelect])

  return (
    <section className="panel panel-strong pos-catalog-panel">
      <div className="pos-search-bar">
        <div className="pos-search-input-wrap">
          <Search size={16} aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="text"
            className="text-input"
            placeholder="Scan barcode or search products… (F2)"
            aria-label="Scan barcode or search products"
            value={searchInput}
            onChange={handleInputChange}
            onKeyDown={handleInputKeyDown}
          />
        </div>
        <button
          type="button"
          className="secondary-action"
          onClick={onOpenCameraScanner}
          title="Scan barcode with camera"
        >
          <Camera size={16} aria-hidden="true" />
          <span>Camera</span>
        </button>
        <button
          type="button"
          className={favoritesOnly ? "primary-action" : "secondary-action"}
          onClick={onToggleFavoritesOnly}
          aria-pressed={favoritesOnly}
        >
          <Star size={16} aria-hidden="true" />
          <span>Favorites</span>
        </button>
      </div>

      <div className="pos-category-pills" role="tablist" aria-label="Filter by product type">
        <button
          type="button"
          className={selectedTypeId === null ? "filter-tab is-active" : "filter-tab"}
          onClick={handleSelectAllTypes}
        >
          All ({total})
        </button>
        {productTypes.map((pt) => (
          <button
            key={pt.Id}
            type="button"
            className={selectedTypeId === pt.Id ? "filter-tab is-active" : "filter-tab"}
            onClick={() => onTypeSelect(pt.Id)}
          >
            {pt.Name}
          </button>
        ))}
      </div>

      {loading ? <LoadingState message="Loading products…" /> : null}
      {!loading && products.length === 0 ? (
        <div className="empty-state">No active products matched your filter.</div>
      ) : null}

      {!loading && products.length > 0 ? (
        <>
          <div className="pos-product-grid">
            {products.map((product) => {
              const inCart = cartQtyByProductId[product.Id] || 0
              const available = Math.max(0, Number(product.AvailableQuantity || 0) - inCart)
              const totalAvailable = Math.max(0, Number(product.TotalAvailableQuantity ?? product.AvailableQuantity ?? 0) - inCart)
              const lowThreshold = Math.max(Number(product.ReorderLevel || 0), 3)
              const stockClass = !product.TrackStock
                ? "pos-stock-badge is-ok"
                : available <= 0
                  ? "pos-stock-badge is-out"
                  : available <= lowThreshold
                    ? "pos-stock-badge is-low"
                    : "pos-stock-badge is-ok"

              return (
                <div key={product.Id} className="pos-product-tile">
                  <button
                    type="button"
                    className={product.IsFavorite ? "pos-fav-btn is-favorite" : "pos-fav-btn"}
                    onClick={() => onToggleFavorite(product)}
                    aria-label={product.IsFavorite ? `Remove ${product.Name} from favorites` : `Mark ${product.Name} as favorite`}
                    title="Toggle favorite"
                  >
                    <Star size={14} fill={product.IsFavorite ? "currentColor" : "none"} />
                  </button>
                  <button
                    type="button"
                    className="pos-tile-main"
                    onClick={() => onAddProduct(product)}
                  >
                    <span className="pos-tile-code">{product.Barcode || product.Code}</span>
                    <strong className="pos-tile-name">{product.Name}</strong>
                    <span className="pos-tile-meta">{product.ProductTypeName}</span>
                    <div className="pos-tile-stock-row">
                      <span className={stockClass}>
                        {product.TrackStock
                          ? available > 0
                            ? `${available} in stock`
                            : "Out of stock"
                          : "Service"}
                      </span>
                      {selectedLocationId !== null && product.TrackStock && totalAvailable > available ? (
                        <span className="pos-stock-other-loc" title="Total across all locations">
                          All: {totalAvailable}
                        </span>
                      ) : null}
                    </div>
                    <span className="pos-tile-price">
                      LKR {Number(product.UnitPrice || 0).toFixed(2)}
                    </span>
                  </button>
                </div>
              )
            })}
          </div>

          <PaginationBar
            itemCount={products.length}
            totalCount={total}
            page={page}
            limit={limit}
            totalPages={totalPages}
            itemLabel="products"
            onPageChange={onPageChange}
            onLimitChange={onLimitChange}
          />
        </>
      ) : null}
    </section>
  )
}
