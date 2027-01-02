import { useCallback } from "react"
import { Link } from "@/lib/router"
import { Printer, Sparkles } from "lucide-react"
import { LoadingState } from "../../../shared/ui/progress"
import { PaginationBar } from "../../../shared/ui/pagination/PaginationBar"
import { useBarcodeLabels } from "../hooks/useBarcodeLabels"
import { encodeCode128B } from "../utils/code128Svg"

function Code128Svg({ value }: { value: string }) {
  const { bars, totalWidth } = encodeCode128B(value)
  if (totalWidth === 0) return null
  return (
    <svg
      className="pos-barcode-svg"
      viewBox={`0 0 ${totalWidth} 36`}
      role="img"
      aria-label={`Barcode ${value}`}
      preserveAspectRatio="none"
    >
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={0} width={bar.width} height={36} fill="#111" />
      ))}
    </svg>
  )
}

export default function BarcodeLabelsPage() {
  const {
    products,
    loading,
    searchInput,
    setSearchInput,
    page,
    setPage,
    limit,
    setLimit,
    total,
    totalPages,
    labelCounts,
    setLabelCount,
    generating,
    generateMissingBarcodes,
    labelsToPrint,
    handlePrint,
  } = useBarcodeLabels()

  const onSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setSearchInput(e.target.value),
    [setSearchInput],
  )

  return (
    <main className="app-shell pos-labels-page">
      <section className="panel panel-strong no-print">
        <div className="table-panel-header">
          <div>
            <p className="section-label">Catalog &amp; POS</p>
            <h1>Barcode Label Sheets</h1>
          </div>
          <div className="header-actions">
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search products…"
              aria-label="Search products for labels"
              value={searchInput}
              onChange={onSearchChange}
            />
            <button
              type="button"
              className="secondary-action"
              disabled={generating}
              onClick={generateMissingBarcodes}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>{generating ? "Generating…" : "Generate Missing Barcodes"}</span>
            </button>
            <button
              type="button"
              className="primary-action"
              disabled={labelsToPrint.length === 0}
              onClick={handlePrint}
            >
              <Printer size={15} aria-hidden="true" />
              <span>Print {labelsToPrint.length} Labels</span>
            </button>
            <Link className="secondary-action" to="/register">
              Back to POS
            </Link>
          </div>
        </div>

        {loading ? <LoadingState message="Loading products…" /> : null}
        {!loading ? (
          <>
            <div className="table-scroll">
              <table className="product-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Product</th>
                    <th>Barcode</th>
                    <th>Price (LKR)</th>
                    <th>Label Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.Id}>
                      <td>{p.Code}</td>
                      <td>{p.Name}</td>
                      <td>{p.Barcode || <span className="muted-caption">Uses Code</span>}</td>
                      <td>{Number(p.UnitPrice || 0).toFixed(2)}</td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="text-input pos-mini-input"
                          aria-label={`Label count for ${p.Name}`}
                          value={labelCounts[p.Id] ?? 1}
                          onChange={(e) => setLabelCount(p.Id, Number(e.target.value || 0))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              itemCount={products.length}
              totalCount={total}
              page={page}
              limit={limit}
              totalPages={totalPages}
              itemLabel="products"
              onPageChange={setPage}
              onLimitChange={setLimit}
            />
          </>
        ) : null}
      </section>

      <section className="pos-label-sheet" aria-label="Printable barcode labels">
        {labelsToPrint.map((entry) => (
          <div key={entry.key} className="pos-label-card">
            <strong className="pos-label-name">{entry.product.Name}</strong>
            <Code128Svg value={entry.code} />
            <div className="pos-label-footer">
              <span>{entry.code}</span>
              <strong>LKR {Number(entry.product.UnitPrice || 0).toFixed(2)}</strong>
            </div>
          </div>
        ))}
      </section>
    </main>
  )
}
