import type {
  ArAgingQueryParams,
  ArAgingReportResult,
  ExportArAgingParams,
} from "../models/arAgingReport"

export const arAgingReportClient = {
  getArAging(params?: ArAgingQueryParams): Promise<ArAgingReportResult> {
    return window.api.reports.getArAging(params)
  },

  exportToCsv(params?: ExportArAgingParams) {
    return window.api.reports.exportArAgingToCsv(params)
  },

  saveCsv(params?: ExportArAgingParams) {
    return window.api.reports.saveArAgingCsv(params)
  },
}
