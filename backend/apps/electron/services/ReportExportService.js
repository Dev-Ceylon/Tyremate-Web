const { getHost } = require("../../../platform/runtime")
const reportService = require("../../../packages/services/reportService")
const poReportService = require("../../../packages/services/poReportService")
const cashFlowReportService = require("../../../packages/services/cashFlowReportService")
const batteryReportService = require("../../../packages/services/batteryReportService")
const arAgingService = require("../../../packages/services/arAgingService")
const customerStatementService = require("../../../packages/services/customerStatementService")
const stockTransferService = require("../../../packages/services/stockTransferService")
const stockAdjustmentService = require("../../../packages/services/stockAdjustmentService")
const supplierBillService = require("../../../packages/services/supplierBillService")
const supplierPaymentService = require("../../../packages/services/supplierPaymentService")
const apAgingService = require("../../../packages/services/apAgingService")
const supplierStatementService = require("../../../packages/services/supplierStatementService")
const salesRepPerformanceService = require("../../../packages/services/salesRepPerformanceService")

class ReportExportService {
  /**
   * Exports sales report to CSV and prompts the user with the native Windows Save File dialog.
   *
   * @param {object} params Query and export parameters (type, preset, fromDate, toDate, category, searchTerm)
   * @param {Electron.WebContents} [senderWebContents] WebContents of the calling renderer to anchor the modal dialog
   * @returns {Promise<{ success: boolean, canceled?: boolean, filePath?: string, filename?: string }>}
   */
  async saveCsvDialog(params = {}, senderWebContents = null) {
    const result = await reportService.exportSalesReportToCsv(params)
    return this._saveCsv(result, "Export Sales Report to CSV", senderWebContents)
  }

  /**
   * Generates sales report CSV content and filename without prompting a file save dialog.
   *
   * @param {object} params
   * @returns {Promise<{ filename: string, csvContent: string, mimeType: string }>}
   */
  async exportToCsv(params = {}) {
    return reportService.exportSalesReportToCsv(params)
  }

  /**
   * Exports purchase order report to CSV and prompts the user with the native Windows Save File dialog.
   *
   * @param {object} params Query and export parameters (type, preset, fromDate, toDate, statusCode, supplierId, searchTerm)
   * @param {Electron.WebContents} [senderWebContents] WebContents of the calling renderer to anchor the modal dialog
   * @returns {Promise<{ success: boolean, canceled?: boolean, filePath?: string, filename?: string }>}
   */
  async savePoCsvDialog(params = {}, senderWebContents = null) {
    const result = await poReportService.exportPoReportToCsv(params)
    return this._saveCsv(result, "Export Purchase Order Report to CSV", senderWebContents)
  }

  /**
   * Generates PO report CSV content and filename without prompting a file save dialog.
   *
   * @param {object} params
   * @returns {Promise<{ filename: string, csvContent: string, mimeType: string }>}
   */
  async exportPoToCsv(params = {}) {
    return poReportService.exportPoReportToCsv(params)
  }

  /**
   * Exports cash flow report to CSV and prompts the user with the native Windows Save File dialog.
   *
   * @param {object} params Query and export parameters (type, preset, fromDate, toDate, flowType, paymentMethod, searchTerm)
   * @param {Electron.WebContents} [senderWebContents] WebContents of the calling renderer to anchor the modal dialog
   * @returns {Promise<{ success: boolean, canceled?: boolean, filePath?: string, filename?: string }>}
   */
  async saveCashFlowCsvDialog(params = {}, senderWebContents = null) {
    const result = await cashFlowReportService.exportCashFlowToCsv(params)
    return this._saveCsv(result, "Export Cash Flow Report to CSV", senderWebContents)
  }

  /**
   * Generates cash flow report CSV content and filename without prompting a file save dialog.
   *
   * @param {object} params
   * @returns {Promise<{ filename: string, csvContent: string, mimeType: string }>}
   */
  async exportCashFlowToCsv(params = {}) {
    return cashFlowReportService.exportCashFlowToCsv(params)
  }

  /**
   * Exports battery report to CSV and prompts the user with the native Save File dialog.
   *
   * @param {object} params Query and export parameters (exportType, preset, fromDate, toDate, branchId, brand, searchTerm)
   * @param {Electron.WebContents} [senderWebContents] WebContents of the calling renderer to anchor the modal dialog
   * @returns {Promise<{ success: boolean, canceled?: boolean, filePath?: string, filename?: string }>}
   */
  async saveBatteryCsvDialog(params = {}, senderWebContents = null) {
    const result = await batteryReportService.exportBatteryReportToCsv(params)
    return this._saveCsv(result, "Export Battery Report to CSV", senderWebContents)
  }

  /**
   * Generates battery report CSV content and filename without prompting a file save dialog.
   *
   * @param {object} params
   * @returns {Promise<{ filename: string, csvContent: string, mimeType: string }>}
   */
  async exportBatteryToCsv(params = {}) {
    return batteryReportService.exportBatteryReportToCsv(params)
  }

  /**
   * Exports AR Aging report to CSV and triggers download / save dialog.
   */
  async saveArAgingCsvDialog(params = {}, senderWebContents = null) {
    const result = arAgingService.exportArAgingToCsv(params)
    return this._saveCsv(result, "Export AR Aging Report to CSV", senderWebContents)
  }

  /**
   * Generates AR Aging report CSV content and filename.
   */
  async exportArAgingToCsv(params = {}) {
    return arAgingService.exportArAgingToCsv(params)
  }

  /**
   * Exports Customer Account Statement to CSV and triggers download / save dialog.
   */
  async saveCustomerStatementCsvDialog(params = {}, senderWebContents = null) {
    const result = customerStatementService.exportCustomerStatementToCsv(params)
    return this._saveCsv(result, "Export Customer Statement to CSV", senderWebContents)
  }

  /**
   * Generates Customer Account Statement CSV content and filename.
   */
  async exportCustomerStatementToCsv(params = {}) {
    return customerStatementService.exportCustomerStatementToCsv(params)
  }

  /**
   * Exports Stock Transfers to CSV and triggers download / save dialog.
   */
  async saveStockTransfersCsvDialog(filters = {}, senderWebContents = null) {
    const result = stockTransferService.exportTransfersToCsv(filters)
    return this._saveCsv(result, "Export Stock Transfers to CSV", senderWebContents)
  }

  /**
   * Generates Stock Transfers CSV content and filename.
   */
  async exportStockTransfersToCsv(filters = {}) {
    return stockTransferService.exportTransfersToCsv(filters)
  }

  /**
   * Exports Stock Adjustments to CSV and triggers download / save dialog.
   */
  async saveStockAdjustmentsCsvDialog(filters = {}, senderWebContents = null) {
    const result = stockAdjustmentService.exportAdjustmentsToCsv(filters)
    return this._saveCsv(result, "Export Stock Adjustments to CSV", senderWebContents)
  }

  /**
   * Generates Stock Adjustments CSV content and filename.
   */
  async exportStockAdjustmentsToCsv(filters = {}) {
    return stockAdjustmentService.exportAdjustmentsToCsv(filters)
  }

  /**
   * Exports Supplier Bills (AP) to CSV and triggers download / save dialog.
   */
  async saveSupplierBillsCsvDialog(filters = {}, senderWebContents = null) {
    const result = supplierBillService.exportBillsToCsv(filters)
    return this._saveCsv(result, "Export Supplier Bills to CSV", senderWebContents)
  }

  /**
   * Generates Supplier Bills CSV content and filename.
   */
  async exportSupplierBillsToCsv(filters = {}) {
    return supplierBillService.exportBillsToCsv(filters)
  }

  /**
   * Exports Supplier Payments & PDCs to CSV and triggers download / save dialog.
   */
  async saveSupplierPaymentsCsvDialog(filters = {}, senderWebContents = null) {
    const result = supplierPaymentService.exportPaymentsToCsv(filters)
    return this._saveCsv(result, "Export Supplier Payments to CSV", senderWebContents)
  }

  /**
   * Generates Supplier Payments CSV content and filename.
   */
  async exportSupplierPaymentsToCsv(filters = {}) {
    return supplierPaymentService.exportPaymentsToCsv(filters)
  }

  /**
   * Exports AP Aging report to CSV and triggers download / save dialog.
   */
  async saveApAgingCsvDialog(params = {}, senderWebContents = null) {
    const result = apAgingService.exportApAgingToCsv(params)
    return this._saveCsv(result, "Export AP Aging Report to CSV", senderWebContents)
  }

  /**
   * Generates AP Aging report CSV content and filename.
   */
  async exportApAgingToCsv(params = {}) {
    return apAgingService.exportApAgingToCsv(params)
  }

  /**
   * Exports Supplier Account Statement to CSV and triggers download / save dialog.
   */
  async saveSupplierStatementCsvDialog(params = {}, senderWebContents = null) {
    const result = supplierStatementService.exportSupplierStatementToCsv(params)
    return this._saveCsv(result, "Export Supplier Statement to CSV", senderWebContents)
  }

  /**
   * Generates Supplier Account Statement CSV content and filename.
   */
  async exportSupplierStatementToCsv(params = {}) {
    return supplierStatementService.exportSupplierStatementToCsv(params)
  }

  /**
   * Exports Sales Rep Performance Leaderboard to CSV and triggers download / save dialog.
   */
  async saveSalesRepLeaderboardCsvDialog(filters = {}, ctx = {}, senderWebContents = null) {
    const result = salesRepPerformanceService.exportLeaderboardToCsv(filters, ctx)
    return this._saveCsv(result, "Export Sales Rep Performance to CSV", senderWebContents)
  }

  /**
   * Generates Sales Rep Performance Leaderboard CSV content and filename.
   */
  async exportSalesRepLeaderboardToCsv(filters = {}, ctx = {}) {
    return salesRepPerformanceService.exportLeaderboardToCsv(filters, ctx)
  }

  /**
   * Web edition: hands the CSV to the UI thread, which triggers a browser
   * download (the browser decides where the file is saved).
   */
  async _saveCsv(result) {
    // Prepend UTF-8 BOM (\uFEFF) so Excel opens UTF-8 CSVs without character encoding defects
    const bom = "\uFEFF"
    await getHost().requestMain("download", {
      filename: result.filename,
      mimeType: "text/csv;charset=utf-8",
      content: bom + result.csvContent,
    })

    return {
      success: true,
      filePath: result.filename,
      filename: result.filename,
    }
  }
}

module.exports = new ReportExportService()
