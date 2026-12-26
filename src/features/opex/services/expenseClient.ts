import type {
  CreateExpensePayload,
  ExpenseCategoryRecord,
  ExpenseFilterParams,
  ExpensePagedResult,
  ExpenseRecord,
  ExpenseSummary,
  ExpenseType,
  MarkExpensePaidPayload,
} from "../models/expense"

export const expenseClient = {
  listCategories(options?: { expenseType?: "ALL" | ExpenseType; activeOnly?: boolean }): Promise<ExpenseCategoryRecord[]> {
    return window.api.expenses.listCategories(options)
  },
  createCategory(payload: {
    code: string
    name: string
    expenseType: ExpenseType
    description?: string | null
  }): Promise<ExpenseCategoryRecord> {
    return window.api.expenses.createCategory(payload)
  },
  updateCategory(id: number, payload: { name: string; description?: string | null }): Promise<ExpenseCategoryRecord> {
    return window.api.expenses.updateCategory(id, payload)
  },
  toggleCategory(id: number, isActive: boolean): Promise<ExpenseCategoryRecord> {
    return window.api.expenses.toggleCategory(id, isActive)
  },
  getPaged(filters?: ExpenseFilterParams): Promise<ExpensePagedResult> {
    return window.api.expenses.getPaged(filters)
  },
  getById(id: number): Promise<ExpenseRecord> {
    return window.api.expenses.getById(id)
  },
  getSummary(filters?: ExpenseFilterParams): Promise<ExpenseSummary> {
    return window.api.expenses.getSummary(filters)
  },
  create(payload: CreateExpensePayload): Promise<ExpenseRecord> {
    return window.api.expenses.create(payload)
  },
  update(id: number, payload: CreateExpensePayload): Promise<ExpenseRecord> {
    return window.api.expenses.update(id, payload)
  },
  approve(id: number): Promise<ExpenseRecord> {
    return window.api.expenses.approve(id)
  },
  reject(id: number): Promise<ExpenseRecord> {
    return window.api.expenses.reject(id)
  },
  markPaid(id: number, payload?: MarkExpensePaidPayload): Promise<ExpenseRecord> {
    return window.api.expenses.markPaid(id, payload)
  },
  voidExpense(id: number): Promise<ExpenseRecord> {
    return window.api.expenses.voidExpense(id)
  },
  deleteExpense(id: number): Promise<{ success: true }> {
    return window.api.expenses.deleteExpense(id)
  },
  exportCsv(filters?: ExpenseFilterParams): Promise<{ filename: string; csvContent: string; mimeType: string }> {
    return window.api.expenses.exportCsv(filters)
  },
  printVoucher(id: number): Promise<{ success: boolean }> {
    return window.api.expenses.printVoucher(id)
  },
}
