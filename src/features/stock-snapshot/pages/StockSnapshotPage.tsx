import { useEffect, useState } from "react"
import { ArrowLeftRight, ClipboardCheck } from "lucide-react"
import { useNavigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { stockTransferService } from "../../stock-transfer/services/stockTransferService"
import { stockAdjustmentService } from "../../stock-adjustment/services/stockAdjustmentService"
import { useStockSnapshots } from "../hooks/useStockSnapshots"
import { StockSnapshotCards } from "../components/StockSnapshotCards"
import { QuickOrderModal, type QuickOrderData } from "../components/QuickOrderModal"
import type { StockSnapshotRecord } from "../models/stockSnapshot"

export default function StockSnapshotPage() {
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState("")
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false)
  const [selectedTyre, setSelectedTyre] = useState<StockSnapshotRecord | null>(null)
  const [inTransitUnits, setInTransitUnits] = useState<number>(0)
  const [inTransitCount, setInTransitCount] = useState<number>(0)
  const [pendingAdjustments, setPendingAdjustments] = useState<number>(0)

  const { stockSnapshots, filteredStockSnapshots, loading, error } = useStockSnapshots(searchQuery)

  useEffect(() => {
    let active = true
    Promise.all([
      stockTransferService.getSummary({ category: "all" }).catch(() => null),
      stockAdjustmentService.getSummary({ category: "all" }).catch(() => null),
    ]).then(([transferStats, adjStats]) => {
      if (!active) return
      if (transferStats) {
        setInTransitUnits(transferStats.inTransitUnits)
        setInTransitCount(transferStats.inTransitCount)
      }
      if (adjStats) {
        setPendingAdjustments(adjStats.pendingCount)
      }
    })
    return () => {
      active = false
    }
  }, [])

  const handleOrderClick = (_tyreId: number, record: StockSnapshotRecord) => {
    setSelectedTyre(record)
    setIsOrderModalOpen(true)
  }

  const handleCloseOrderModal = () => {
    setIsOrderModalOpen(false)
    setSelectedTyre(null)
  }

  const handleCreateOrder = (orderData: QuickOrderData) => {
    navigate("/sales-orders/new", {
      state: {
        selectedTyre,
        orderData,
      },
    })
    handleCloseOrderModal()
  }

  const summary = {
    totalTyres: stockSnapshots.length,
    onHand: stockSnapshots.reduce((sum, s) => sum + s.OnHandQty, 0),
    allocated: stockSnapshots.reduce((sum, s) => sum + s.AllocatedSalesQty, 0),
    available: stockSnapshots.reduce((sum, s) => sum + s.AvailableToSellQty, 0),
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div className="report-header-top">
          <div>
            <p className="eyebrow">Inventory Reports</p>
            <h1>Stock Snapshot</h1>
            <p className="hero-text">
              Real-time overview of tyre inventory, allocations, and net availability.
            </p>
          </div>
          <PermissionGate anyPermission={["inventory.view", "inventory.manage"]}>
            <div className="header-actions customer-stmt-actions">
              <button
                type="button"
                className="secondary-action"
                onClick={() => navigate("/stock-transfers")}
              >
                <ArrowLeftRight size={15} />
                <span>
                  Stock Transfers
                  {inTransitCount > 0 ? ` (${inTransitUnits} in transit)` : ""}
                </span>
              </button>
              <button
                type="button"
                className="secondary-action"
                onClick={() => navigate("/stock-adjustments")}
              >
                <ClipboardCheck size={15} />
                <span>
                  Stock Adjustments
                  {pendingAdjustments > 0 ? ` (${pendingAdjustments} pending)` : ""}
                </span>
              </button>
            </div>
          </PermissionGate>
        </div>
      </section>

      <section className="metrics-grid stock-summary-grid">
        <article className="metric-card panel">
          <span className="metric-label">Total Tyre Types</span>
          <strong>{summary.totalTyres}</strong>
        </article>
        <article className="metric-card panel border-on-hand">
          <span className="metric-label">Total On Hand</span>
          <strong>{summary.onHand}</strong>
        </article>
        <article className="metric-card panel border-allocated">
          <span className="metric-label">Allocated to Sales</span>
          <strong className="text-warning">{summary.allocated}</strong>
        </article>
        <article className="metric-card panel border-available">
          <span className="metric-label">Available to Sell</span>
          <strong className="text-success">{summary.available}</strong>
        </article>
      </section>

      <section className="cards-panel">
        <div className="section-header">
          <div>
            <p className="section-label">Stock Cards</p>
            <h2>Tyre Inventory Cards</h2>
          </div>
          <div className="search-input-wrapper">
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search by size, pattern, ID, supplier..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                className="search-clear-button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>
        </div>
        {searchQuery && (
          <div className="search-results-info">
            <p className="hero-text">
              Found {filteredStockSnapshots.length} of {stockSnapshots.length} tyres
            </p>
          </div>
        )}
        {error ? (
          <div className="error-message">
            <p>{error}</p>
          </div>
        ) : (
          <StockSnapshotCards
            data={filteredStockSnapshots}
            loading={loading}
            onOrderClick={handleOrderClick}
          />
        )}
      </section>

      <QuickOrderModal 
        isOpen={isOrderModalOpen}
        onClose={handleCloseOrderModal}
        tyre={selectedTyre}
        onCreateOrder={handleCreateOrder}
      />
    </main>
  )
}
