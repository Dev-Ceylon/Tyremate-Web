import type { SalesOrderPaymentPayload } from "../../sales-order/models/payment"
import type {
  InquiryPagedParams,
  InquiryPayload,
  InquiryPaymentPayload,
  InquiryReminderPayload,
} from "../models/inquiry"
import { inquiryClient } from "./inquiryClient"

export const inquiryService = {
  getInquiries() {
    return inquiryClient.getAll()
  },

  getInquiriesPaged(params?: InquiryPagedParams) {
    return inquiryClient.getPaged(params)
  },

  getInquiryById(inquiryId: number) {
    return inquiryClient.getById(inquiryId)
  },

  createInquiry(data: InquiryPayload) {
    return inquiryClient.create(data)
  },

  updateInquiry(inquiryId: number, data: InquiryPayload) {
    return inquiryClient.update(inquiryId, data)
  },

  deleteInquiry(inquiryId: number) {
    return inquiryClient.remove(inquiryId)
  },

  updateInquiryStatus(inquiryId: number, status: number) {
    return inquiryClient.updateStatus(inquiryId, status)
  },

  completeDelivery(inquiryId: number, deliveryId: number) {
    return inquiryClient.completeDelivery(inquiryId, deliveryId)
  },

  makePayment(inquiryId: number, payment: InquiryPaymentPayload) {
    return inquiryClient.makePayment(inquiryId, payment)
  },

  makeDeliveryPayment(inquiryId: number, deliveryId: number, payment: SalesOrderPaymentPayload) {
    return inquiryClient.makeDeliveryPayment(inquiryId, deliveryId, payment)
  },

  completeChequePayment(inquiryId: number, paymentId: number) {
    return inquiryClient.completeChequePayment(inquiryId, paymentId)
  },

  addReminder(inquiryId: number, data: InquiryReminderPayload) {
    return inquiryClient.addReminder(inquiryId, data)
  },

  updateReminder(reminderId: number, data: InquiryReminderPayload) {
    return inquiryClient.updateReminder(reminderId, data)
  },

  markReminderDone(reminderId: number, isDone: boolean) {
    return inquiryClient.markReminderDone(reminderId, isDone)
  },

  deleteReminder(reminderId: number) {
    return inquiryClient.removeReminder(reminderId)
  },
}