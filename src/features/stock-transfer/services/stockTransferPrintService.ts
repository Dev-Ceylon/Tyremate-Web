import { printerService } from "../../printer/services/printerService"
import type { StockTransferLineRecord, StockTransferRecord } from "../models/stockTransfer"

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  IN_TRANSIT: "In Transit",
  RECEIVED: "Received",
  PARTIAL_RECEIVED: "Partial Received",
  CANCELLED: "Cancelled",
}

function formatLkr(amount: number): string {
  return `LKR ${(Number(amount) || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatItemLabel(category: "tyre" | "battery", line: StockTransferLineRecord): string {
  if (category === "battery") {
    const spec = [line.BatteryCapacity, line.BatteryVoltage].filter(Boolean).join(" ")
    return `${line.BatteryBrand || "NA"} ${line.BatteryModel || "NA"}${spec ? ` (${spec})` : ""}`
  }
  return `${line.TyreBrand || "NA"} / ${line.TyreSize || "NA"}${line.TyrePattern ? ` (${line.TyrePattern})` : ""}`
}

function formatLotLabel(category: "tyre" | "battery", line: StockTransferLineRecord): string {
  if (category === "battery") {
    const parts = [
      line.BatchCode ? `Batch: ${line.BatchCode}` : null,
      line.ExpiryDate ? `Exp: ${line.ExpiryDate}` : null,
    ].filter(Boolean)
    return parts.length > 0 ? parts.join(" · ") : "Unbatched"
  }
  return line.DOT ? `DOT ${line.DOT}` : "No DOT"
}

export function buildStockTransferPrintData(transfer: StockTransferRecord) {
  const lines = (transfer.Lines || []).map((line, idx) => ({
    lineNo: String(idx + 1),
    itemLabel: formatItemLabel(transfer.Category, line),
    lotLabel: formatLotLabel(transfer.Category, line),
    requestedQty: String(line.RequestedQty),
    dispatchedQty: String(line.DispatchedQty),
    receivedQty: String(line.ReceivedQty),
    varianceQty: String(line.VarianceQty),
    unitCost: formatLkr(line.UnitCost),
  }))

  return {
    transferNo: transfer.TransferNo,
    transferDate: transfer.TransferDate,
    categoryLabel: transfer.Category === "battery" ? "Batteries" : "Tyres",
    printedAt: new Date().toLocaleString(),
    fromBranchName: transfer.FromBranchName || "",
    fromLocationName: `${transfer.FromLocationCode ? `${transfer.FromLocationCode} - ` : ""}${transfer.FromLocationName || ""}`,
    toBranchName: transfer.ToBranchName || "",
    toLocationName: `${transfer.ToLocationCode ? `${transfer.ToLocationCode} - ` : ""}${transfer.ToLocationName || ""}`,
    statusLabel: STATUS_LABELS[transfer.Status] || transfer.Status,
    vehicleNo: transfer.VehicleNo || "",
    driverName: transfer.DriverName || "",
    createdBy: transfer.CreatedBy || "System",
    dispatchedBy: transfer.DispatchedBy || "",
    dispatchedAt: transfer.DispatchedAt || "",
    receivedBy: transfer.ReceivedBy || "",
    receivedAt: transfer.ReceivedAt || "",
    notes: transfer.Notes || "",
    lineCount: String(lines.length),
    totalRequestedQty: String(transfer.TotalRequestedQty),
    totalDispatchedQty: String(transfer.TotalDispatchedQty),
    totalReceivedQty: String(transfer.TotalReceivedQty),
    totalVarianceQty: String(transfer.TotalVarianceQty),
    totalValue: formatLkr(transfer.TotalValue),
    lines,
  }
}

export async function printStockTransferNote(
  transfer: StockTransferRecord,
  deviceName: string,
) {
  const payload = buildStockTransferPrintData(transfer)
  await printerService.printTemplate("stock-transfer-note.html", payload, deviceName)
}

export async function downloadStockTransferPdf(transfer: StockTransferRecord) {
  const payload = buildStockTransferPrintData(transfer)
  const safeNo = (transfer.TransferNo || `STN-${transfer.ID}`).replace(/[^a-zA-Z0-9_-]/g, "_")
  return printerService.downloadTemplatePdf(
    "stock-transfer-note.html",
    payload,
    `${safeNo}.pdf`,
  )
}
