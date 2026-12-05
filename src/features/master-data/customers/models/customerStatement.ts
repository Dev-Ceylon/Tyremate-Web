export type CustomerStatementProfile = {
  CustomerID: number
  CustomerCode: string
  Name: string
  Phone: string
  Email: string
  Address: string
  TinNo: string
  VatNo: string
  CreditLimit: number | null
  CreditPeriodDays: number
  CreditHold: number
  CreditHoldReason: string | null
  AvailableStoreCredit: number
}

export type CustomerStatementTransaction = {
  LineNo: number
  Date: string
  Type: "INVOICE" | "PAYMENT" | "CREDIT_NOTE"
  TypeLabel: string
  Reference: string
  InvoiceID: number | null
  InvoiceNumber: string | null
  DueDate: string | null
  Description: string
  Debit: number
  Credit: number
  RunningBalance: number
}

export type CustomerStatementPendingCheque = {
  PaymentID: number
  InvoiceID: number
  InvoiceNumber: string
  PaymentDate: string
  ChequeNumber: string
  ChequeDate: string
  BankName: string
  Amount: number
}

export type CustomerStatementResult = {
  customer: CustomerStatementProfile
  period: {
    fromDate: string
    toDate: string
  }
  summary: {
    openingBalance: number
    totalDebits: number
    totalCredits: number
    closingBalance: number
    availableStoreCredit: number
    netBalanceAfterStoreCredit: number
    pendingChequeTotal: number
    pendingChequeCount: number
    transactionCount: number
  }
  aging: {
    asOfDate: string
    current: number
    days1To30: number
    days31To60: number
    days61To90: number
    days90Plus: number
    totalOverdue: number
    totalOpenInvoices: number
  }
  transactions: CustomerStatementTransaction[]
  pendingCheques: CustomerStatementPendingCheque[]
}

export type CustomerStatementQueryParams = {
  customerId: number
  fromDate?: string
  toDate?: string
}
