import { useCallback, useMemo } from "react"
import { usePosRegister } from "../hooks/usePosRegister"
import { PosRegisterHeader } from "../components/PosRegisterHeader"
import { PosCatalogGrid } from "../components/PosCatalogGrid"
import { PosCartPanel } from "../components/PosCartPanel"
import { PosPaymentModal } from "../components/PosPaymentModal"
import { PosHeldCartsModal } from "../components/PosHeldCartsModal"
import { PosCameraScannerModal } from "../components/PosCameraScannerModal"
import { PosReceiptTemplateModal } from "../components/PosReceiptTemplateModal"
import { PosReceiptPrintModal } from "../components/PosReceiptPrintModal"

export default function PosRegisterPage() {
  const pos = usePosRegister()

  const handleOpenHeld = useCallback(() => pos.setHeldModalOpen(true), [pos])
  const handleCloseHeld = useCallback(() => pos.setHeldModalOpen(false), [pos])
  const handleOpenScanner = useCallback(() => pos.setScannerModalOpen(true), [pos])
  const handleCloseScanner = useCallback(() => pos.setScannerModalOpen(false), [pos])
  const handleOpenPay = useCallback(() => pos.setPaymentModalOpen(true), [pos])
  const handleClosePay = useCallback(() => pos.setPaymentModalOpen(false), [pos])
  const handleOpenReceiptTpl = useCallback(() => pos.setReceiptModalOpen(true), [pos])
  const handleCloseReceiptTpl = useCallback(() => pos.setReceiptModalOpen(false), [pos])
  const handleClosePrintModal = useCallback(() => pos.setLastCheckout(null), [pos])
  const handleToggleFavFilter = useCallback(
    () => pos.setFavoritesOnly((prev) => !prev),
    [pos],
  )

  const activeLocationName = useMemo(() => {
    const found = pos.locations.find((l) => Number(l.Id) === Number(pos.selectedLocationId))
    return found?.LocationName || "All Locations"
  }, [pos.locations, pos.selectedLocationId])

  return (
    <main className="app-shell pos-register-shell">
      <PosRegisterHeader
        activeLocationName={activeLocationName}
        heldCount={pos.heldCarts.length}
        cartItemCount={pos.totals.itemCount}
        cartNetTotal={pos.totals.netTotal}
        onOpenHeld={handleOpenHeld}
        onOpenReceiptTemplate={handleOpenReceiptTpl}
      />

      <div className="pos-register-grid">
        <PosCatalogGrid
          searchInputRef={pos.searchInputRef}
          products={pos.products}
          loading={pos.loading}
          total={pos.total}
          page={pos.page}
          limit={pos.limit}
          totalPages={pos.totalPages}
          productTypes={pos.productTypes}
          selectedTypeId={pos.selectedTypeId}
          selectedLocationId={pos.selectedLocationId}
          cartQtyByProductId={pos.cartQtyByProductId}
          favoritesOnly={pos.favoritesOnly}
          searchInput={pos.searchInput}
          onSearchChange={pos.setSearchInput}
          onBarcodeEnter={pos.handleBarcodeScan}
          onTypeSelect={pos.setSelectedTypeId}
          onToggleFavoritesOnly={handleToggleFavFilter}
          onOpenCameraScanner={handleOpenScanner}
          onAddProduct={pos.addProductToCart}
          onToggleFavorite={pos.toggleFavorite}
          onPageChange={pos.setPage}
          onLimitChange={pos.setLimit}
        />

        <PosCartPanel
          cart={pos.cart}
          orderDiscountPercent={pos.orderDiscountPercent}
          totals={pos.totals}
          locations={pos.locations}
          customers={pos.customers}
          selectedLocationId={pos.selectedLocationId}
          selectedCustomerId={pos.selectedCustomerId}
          onLocationChange={pos.setSelectedLocationId}
          onCustomerChange={pos.setSelectedCustomerId}
          onOrderDiscountChange={pos.setOrderDiscountPercent}
          onUpdateQty={pos.updateCartQuantity}
          onUpdateDiscount={pos.updateCartDiscount}
          onRemoveItem={pos.removeFromCart}
          onClearCart={pos.clearCart}
          onHoldCart={pos.holdCurrentCart}
          onPayClick={handleOpenPay}
        />
      </div>

      <PosPaymentModal
        open={pos.paymentModalOpen}
        netTotal={pos.totals.netTotal}
        submitting={pos.submitting}
        onClose={handleClosePay}
        onSubmit={pos.completeCheckout}
      />

      <PosHeldCartsModal
        open={pos.heldModalOpen}
        heldCarts={pos.heldCarts}
        onClose={handleCloseHeld}
        onResume={pos.resumeHeldCart}
        onDelete={pos.deleteHeldCart}
      />

      <PosCameraScannerModal
        open={pos.scannerModalOpen}
        onClose={handleCloseScanner}
        onDetected={pos.handleBarcodeScan}
      />

      <PosReceiptTemplateModal
        open={pos.receiptModalOpen}
        template={pos.receiptTemplate}
        onClose={handleCloseReceiptTpl}
        onSave={pos.saveReceiptTemplate}
      />

      <PosReceiptPrintModal
        result={pos.lastCheckout}
        onClose={handleClosePrintModal}
      />
    </main>
  )
}
