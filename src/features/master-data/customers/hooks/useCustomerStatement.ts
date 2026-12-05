import { useCallback, useEffect, useRef, useState } from "react"
import { customerStatementService } from "../services/customerStatementService"
import {
  downloadCustomerStatementPdf,
  printCustomerStatement,
} from "../services/customerStatementPrintService"
import { useToast } from "../../../../shared/ui/toast/ToastProvider"
import { usePrinterStore } from "../../../../shared/state/printerStore"
import type { CustomerStatementResult } from "../models/customerStatement"

export type StatementPreset = "this_month" | "last_30" | "last_90" | "this_year" | "all_time" | "custom"

function formatLocalDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}

export function getPresetDateRange(preset: Exclude<StatementPreset, "custom">): {
  fromDate: string
  toDate: string
} {
  const today = new Date()
  const toDate = formatLocalDate(today)

  if (preset === "this_month") {
    return {
      fromDate: formatLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)),
      toDate,
    }
  }
  if (preset === "last_30") {
    const start = new Date(today)
    start.setDate(start.getDate() - 30)
    return { fromDate: formatLocalDate(start), toDate }
  }
  if (preset === "last_90") {
    const start = new Date(today)
    start.setDate(start.getDate() - 90)
    return { fromDate: formatLocalDate(start), toDate }
  }
  if (preset === "this_year") {
    return {
      fromDate: `${today.getFullYear()}-01-01`,
      toDate,
    }
  }
  return {
    fromDate: "2000-01-01",
    toDate,
  }
}

export function useCustomerStatement(customerId: number | null) {
  const { showToast } = useToast()
  const selectedPrinter = usePrinterStore((s) => s.selectedPrinter)

  const initialRange = getPresetDateRange("last_90")
  const [preset, setPreset] = useState<StatementPreset>("last_90")
  const [fromDate, setFromDate] = useState<string>(initialRange.fromDate)
  const [toDate, setToDate] = useState<string>(initialRange.toDate)

  const [statement, setStatement] = useState<CustomerStatementResult | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false)
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false)
  const [isPrinting, setIsPrinting] = useState<boolean>(false)
  const [isPrinterModalOpen, setPrinterModalOpen] = useState<boolean>(false)

  const seqRef = useRef(0)

  const loadStatement = useCallback(async () => {
    if (!customerId || !Number.isInteger(customerId) || customerId <= 0) {
      setStatement(null)
      setError("Invalid customer ID")
      setLoading(false)
      return
    }

    const seq = ++seqRef.current
    setLoading(true)
    setError(null)
    try {
      const data = await customerStatementService.getStatement({
        customerId,
        fromDate,
        toDate,
      })
      if (seq === seqRef.current) {
        setStatement(data)
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setError(err instanceof Error ? err.message : "Failed to load customer statement")
      }
    } finally {
      if (seq === seqRef.current) {
        setLoading(false)
      }
    }
  }, [customerId, fromDate, toDate])

  useEffect(() => {
    void loadStatement()
  }, [loadStatement])

  const applyPreset = useCallback((nextPreset: Exclude<StatementPreset, "custom">) => {
    const range = getPresetDateRange(nextPreset)
    setPreset(nextPreset)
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
    if (!customerId) return
    setIsExportingCsv(true)
    try {
      const result = await customerStatementService.saveCsv({
        customerId,
        fromDate,
        toDate,
      })
      if (result?.success) {
        showToast({
          variant: "success",
          title: "Statement CSV Exported",
          message: result.filePath ? `Saved ${result.filePath}` : "Statement CSV downloaded.",
        })
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "CSV Export Failed",
        message: err instanceof Error ? err.message : "Failed to export statement CSV",
      })
    } finally {
      setIsExportingCsv(false)
    }
  }, [customerId, fromDate, toDate, showToast])

  const handleDownloadPdf = useCallback(async () => {
    if (!statement) return
    setIsDownloadingPdf(true)
    try {
      const result = await downloadCustomerStatementPdf(statement)
      if (result?.canceled) {
        showToast({
          variant: "info",
          title: "PDF Download Canceled",
          message: "No file was saved.",
        })
        return
      }
      showToast({
        variant: "success",
        title: "Statement PDF Ready",
        message: result?.filePath
          ? `Saved to ${result.filePath}`
          : "Customer statement PDF generated successfully.",
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "PDF Download Failed",
        message: err instanceof Error ? err.message : "Failed to download statement PDF",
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
      await printCustomerStatement(statement, selectedPrinter)
      showToast({
        variant: "success",
        title: "Statement Printed",
        message: `Statement for ${statement.customer.Name} sent to ${selectedPrinter}.`,
      })
    } catch (err) {
      showToast({
        variant: "error",
        title: "Print Failed",
        message: err instanceof Error ? err.message : "Failed to print customer statement",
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
