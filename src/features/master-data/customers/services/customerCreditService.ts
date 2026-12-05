import type {
  CustomerCreditEvaluation,
  CustomerCreditSnapshot,
} from "../models/customerCredit"

export const customerCreditService = {
  getSnapshot(customerId: number, asOfDate?: string): Promise<CustomerCreditSnapshot> {
    return window.api.customerCredit.getSnapshot(customerId, asOfDate)
  },

  evaluateOrder(payload: {
    customerId: number
    orderTotal?: number
    upfrontPayment?: number
    asOfDate?: string
  }): Promise<CustomerCreditEvaluation | null> {
    return window.api.customerCredit.evaluateOrder(payload)
  },
}
