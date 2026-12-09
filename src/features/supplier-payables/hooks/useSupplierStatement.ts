import { useCallback, useEffect, useState } from "react"
import { useToast } from "../../../shared/ui/toast/ToastProvider"
import { usePrinterStore } from "../../../shared/state/printerStore"
import { supplierPayablesService } from "../services/supplierPayablesService"
import {
  downloadSupplierStatementPdf,
  printSupplierStatement,
} from "../services/supplierStatementPrintService"
import type { SupplierStatementResult } from "../models/supplierStatement"

export type SupplierStatementPreset =
  | "this_month"
  | "last_30"
  | "last_90"
  | "this_year"
  | "all_time"
  | "custom"

function formatLocalDate(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-")
}

function resolvePresetRange(preset: Exclude<SupplierStatementPreset, "custom">) {
  const now = new Date()
  const toDate = formatLocalDate(now)
  if (preset === "this_month") {
    return { fromDate: formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)), toDate }
  }
  if (preset === "last_30") {
    const start = new Date(now)
    start.setDate(start.getDate() - 29)
    return { fromDate: formatLocalDate(start), toDate }
  }
  if (preset === "last_90") {
    const start = new Date(now)
    start.setDate(start.getDate() - 89)
    return { fromDate: formatLocalDate(start), toDate }
  }
  if (preset === "this_year") {
    return { fromDate: `${now.getFullYear()}-01-01`, toDate }
  }
  return { fromDate: "2000-01-01", toDate }
}

export function useSupplierStatement(supplierId: number | null) {
  const { showToast } = useToast()
  const selectedPrinter = usePrinterStore((s) => s.selectedPrinter)

  const initial = resolvePresetRange("this_month")
  const [preset, setPreset] = useState<SupplierStatementPreset>("this_month")
  const [fromDate, setFromDate] = useState<string>(initial.fromDate)
  const [toDate, setToDate] = useState<string>(initial.toDate)

  const [statement, setStatement] = useState<SupplierStatementResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isExportingCsv, setIsExportingCsv] = useState(false)
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false)
  const [isPrinting, setIsPrinting] = useState(false)
  const [isPrinterModalOpen, setPrinterModalOpen] = useState(false)

  const loadStatement = useCallback(async () => {
    if (!supplierId || !Number.isInteger(supplierId) || supplierId <= 0) {
      setError("Invalid supplier ID")
      setStatement(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await supplierPayablesService.getStatement({
        supplierId,
        fromDate,
        toDate,
      })
      setStatement(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supplier statement")
    } finally {
      setLoading(false)
    }
  }, [supplierId, fromDate, toDate])

  useEffect(() => {
    void loadStatement()
  }, [loadStatement])

  const applyPreset = useCallback((next: Exclude<SupplierStatementPreset, "custom">) => {
    const range = resolvePresetRange(next)
    setPreset(next)
    setFromDate(range.fromDate)
    setToDate(range.toDate)
  }, [])

  const updateFromDate = useCallback((value: string) => {
    setPreset("custom")
    setFromDate(value)
  }, [])

  const updateToDate = useCallback((value: string) => {
    setPreset("custom")
    setToDate(value)
  }, [])

  const handleExportCsv = useCallback(async () => {
    if (!supplierId) return
    setIsExportingCsv(true)
    try {
      const res = await supplierPayablesService.saveStatementCsv({
        supplierId,
        fromDate,
        toDate,
      })
      if (res?.success) {
        showToast({
          variant: "success",
          title: "Supplier Statement Exported",
          message: res.filePath ? `Saved ${res.filePath}` : "CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Export Failed",
        message: err instanceof Error ? err.message : "Failed to export supplier statement CSV",
      })
    } finally {
      setIsExportingCsv(false)
    }
  }, [supplierId, fromDate, toDate, showToast])

  const handleDownloadPdf = useCallback(async () => {
    if (!statement) return
    setIsDownloadingPdf(true)
    try {
      const res = await downloadSupplierStatementPdf(statement)
      if (res?.canceled) return
      showToast({
        variant: "success",
        title: "Supplier Statement PDF Ready",
        message: res?.filePath ? `Saved ${res.filePath}` : "PDF generated.",
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "PDF Download Failed",
        message: err instanceof Error ? err.message : "Failed to generate supplier statement PDF",
      })
    } finally {
      setIsDownloadingPdf(false)
    }
  }, [statement, showToast])

  const handlePrint = useCallback(async () => {
    if (!statement) return
    if (!selectedPrinter) {
      setPrinterModalOpen(true)
      return
    }
    setIsPrinting(true)
    try {
      await printSupplierStatement(statement, selectedPrinter)
      showToast({
        variant: "success",
        title: "Supplier Statement Printed",
        message: `Sent to ${selectedPrinter}.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Print Failed",
        message: err instanceof Error ? err.message : "Failed to print supplier statement",
      })
    } finally {
      setIsPrinting(false)
    }
  }, [statement, selectedPrinter, showToast])

  return {
    preset,
    fromDate,
    toDate,
    statement,
    loading,
    error,
    applyPreset,
    updateFromDate,
    updateToDate,
    refresh: loadStatement,
    isExportingCsv,
    handleExportCsv,
    isDownloadingPdf,
    handleDownloadPdf,
    isPrinting,
    handlePrint,
    isPrinterModalOpen,
    closePrinterModal: () => setPrinterModalOpen(false),
  }
}
