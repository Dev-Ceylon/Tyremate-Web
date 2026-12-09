import type {
  ApAgingQueryParams,
  ApAgingReportResult,
  ExportApAgingParams,
} from "../models/apAgingReport"
import type { ReportExportResult, SaveCsvResult } from "../../sales-reports/models/salesReport"

export const apAgingReportClient = {
  getApAging(params?: ApAgingQueryParams): Promise<ApAgingReportResult> {
    return window.api.reports.getApAging(params)
  },

  exportApAgingToCsv(params?: ExportApAgingParams): Promise<ReportExportResult> {
    return window.api.reports.exportApAgingToCsv(params)
  },

  saveApAgingCsv(params?: ExportApAgingParams): Promise<SaveCsvResult> {
    return window.api.reports.saveApAgingCsv(params)
  },
}
