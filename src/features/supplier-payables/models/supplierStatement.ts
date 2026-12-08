export type SupplierStatementQueryParams = {
  supplierId: number
  fromDate?: string
  toDate?: string
}

export type SupplierStatementTransaction = {
  Date: string
  SortOrder: number
  SortId: number
  Type: "OPENING_BALANCE" | "BILL" | "PAYMENT" | "DEBIT_NOTE"
  TypeLabel: string
  Reference: string
  BillID: number | null
  PaymentID: number | null
  DueDate: string | null
  Description: string
  Billed: number
  Settled: number
  RunningBalance: number
}

export type SupplierStatementPendingCheque = {
  PaymentID: number
  PaymentNo: string
  PaymentDate: string
  ChequeNumber: string
  ChequeDate: string
  BankName: string
  Amount: number
}

export type SupplierStatementResult = {
  supplier: {
    SupplierID: number
    SupplierCode: string
    Name: string
    TinNo: string
    VatNo: string
    Phone: string
    Email: string
    Address: string
    CreditTermDays: number
    CreditLimit: number | null
    OpeningBalance: number
  }
  period: {
    fromDate: string
    toDate: string
  }
  summary: {
    openingBalance: number
    totalBilled: number
    totalSettled: number
    closingBalance: number
    pendingChequeCount: number
    pendingChequeTotal: number
    netBalanceAfterPendingCheques: number
  }
  aging: {
    asOfDate: string
    current: number
    days1To30: number
    days31To60: number
    days61To90: number
    days90Plus: number
    totalOverdue: number
    totalOpenBills: number
  }
  transactions: SupplierStatementTransaction[]
  pendingCheques: SupplierStatementPendingCheque[]
}
