import type { SalesOrderPaymentPayload } from "../../sales-order/models/payment"
import type {
  PreSalePagedParams,
  PreSalePayload,
  PreSalePaymentPayload,
  PreSaleReminderPayload,
} from "../models/preSale"

export const preSaleService = {
  getPreSales() {
    return window.api.preSales.getPreSales()
  },

  getPreSalesPaged(params?: PreSalePagedParams) {
    return window.api.preSales.getPreSalesPaged(params)
  },

  getPreSaleById(preSaleId: number) {
    return window.api.preSales.getPreSaleById(preSaleId)
  },

  createPreSale(data: PreSalePayload) {
    return window.api.preSales.createPreSale(data)
  },

  updatePreSale(preSaleId: number, data: PreSalePayload) {
    return window.api.preSales.updatePreSale(preSaleId, data)
  },

  deletePreSale(preSaleId: number) {
    return window.api.preSales.deletePreSale(preSaleId)
  },

  updatePreSaleStatus(preSaleId: number, status: number) {
    return window.api.preSales.updatePreSaleStatus(preSaleId, status)
  },

  completeDelivery(preSaleId: number, deliveryId: number) {
    return window.api.preSales.completeDelivery(preSaleId, deliveryId)
  },

  makePayment(preSaleId: number, payment: PreSalePaymentPayload) {
    return window.api.preSales.makePayment(preSaleId, payment)
  },

  makeDeliveryPayment(preSaleId: number, deliveryId: number, payment: SalesOrderPaymentPayload) {
    return window.api.preSales.makeDeliveryPayment(preSaleId, deliveryId, payment)
  },

  completeChequePayment(preSaleId: number, paymentId: number) {
    return window.api.preSales.completeChequePayment(preSaleId, paymentId)
  },

  addReminder(preSaleId: number, data: PreSaleReminderPayload) {
    return window.api.preSales.addReminder(preSaleId, data)
  },

  updateReminder(reminderId: number, data: PreSaleReminderPayload) {
    return window.api.preSales.updateReminder(reminderId, data)
  },

  markReminderDone(reminderId: number, isDone: boolean) {
    return window.api.preSales.markReminderDone(reminderId, isDone)
  },

  deleteReminder(reminderId: number) {
    return window.api.preSales.deleteReminder(reminderId)
  },
}
