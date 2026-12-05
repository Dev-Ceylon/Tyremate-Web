import type {
  CustomerStatementQueryParams,
  CustomerStatementResult,
} from "../models/customerStatement"

export const customerStatementService = {
  getStatement(params: CustomerStatementQueryParams): Promise<CustomerStatementResult> {
    return window.api.customerCredit.getStatement(params)
  },

  exportCsv(params: CustomerStatementQueryParams) {
    return window.api.customerCredit.exportStatementCsv(params)
  },

  saveCsv(params: CustomerStatementQueryParams) {
    return window.api.customerCredit.saveStatementCsv(params)
  },
}
