const db = require("../database/connection");
const inquiryRepo = require("../repositories/inquiryRepository");
const walkinCustomerRepo = require("../repositories/walkinCustomerRepository");
const inquiryWalkinLinkRepo = require("../repositories/inquiryWalkinLinkRepository");
const reminderRepo = require("../repositories/inquiryReminderRepository");
const inquiryPoService = require("./inquiryPoService");
const inquirySoService = require("./inquirySoService");
const inquirySoRepo = require("../repositories/inquirySoRepository");
const inquiryPaymentRepo = require("../repositories/inquiryPaymentRepository");
const soPaymentRepo = require("../repositories/soPaymentRepository");
const soDeliveryRepo = require("../repositories/soDeliveryRepository");
const invoiceRepo = require("../repositories/invoiceRepository");
const { INVOICE_SOURCE_CODES, getInvoiceSourceIdByCode } = require("../constants/invoiceConstants");
const paymentProcessingService = require("./paymentProcessingService");
const soAuditLogService = require("./soAuditLogService");
const { AUDIT_ACTIONS } = require("../constants/auditActionConstants");
const genericReminderRepo = require("../repositories/reminderRepository");
const customerRepo = require("../repositories/customerRepository");
const tyreRepo = require("../repositories/tyreRepository");
const batteryRepo = require("../repositories/batteryRepository");
const productRepo = require("../repositories/productRepository");
const inquiryItemsRepo = require("../repositories/inquiryItemsRepository");
const soPolicyViolationRepo = require("../repositories/soPolicyViolationRepository");
const notificationService = require("./notificationService");
const { normalizeText } = require("../validation");
const { POLICY_VIOLATION_CODES } = require("../constants/policyViolationConstants");
const {
  getReminderTypeId,
  REMINDER_TYPE_CODES
} = require("../constants/reminderTypeConstants");

const getLinkedSoIds = (inquiry, linkedSOs) => [
  ...new Set(
    [inquiry?.ConvertedSOID, ...(linkedSOs || []).map((s) => s.SoID)]
      .map((soId) => Number(soId))
      .filter((soId) => Number.isInteger(soId) && soId > 0)
  ),
];

const getTargetSoIdForInquiry = (inquiry, linkedSOs, preferredSoId = null) => {
  const linkedSoIds = getLinkedSoIds(inquiry, linkedSOs);
  if (preferredSoId !== undefined && preferredSoId !== null && preferredSoId !== "") {
    const requested = normalizeId(preferredSoId, "SoID");
    if (!linkedSoIds.includes(requested)) {
      throw new Error(`Sales Order #${requested} is not linked to this inquiry`);
    }
    return requested;
  }
  return linkedSoIds.length > 0 ? linkedSoIds[0] : null;
};

const round2 = (value) => Math.round((Number(value) || 0) * 100) / 100;

const calculateLineNetTotal = (items = []) =>
  round2(
    items.reduce(
      (sum, item) =>
        sum + (Number(item.Price) || 0) * (Number(item.Qty) || 0) * (1 - (Number(item.Discount) || 0) / 100),
      0
    )
  );

const resolveResponsibleUser = (ctx) => {
  const { user, changedBy } = ctx ?? {};
  return user?.displayName || user?.username || changedBy || null;
};

/**
 * Detects inquiry lines whose discount exceeds the product's maximum discount
 * offered (DiscountOffered). Mirrors SO policy violation detection: non-blocking,
 * allowing the inquiry through while recording an ovmx policy violation for review.
 */
const resolveUnifiedInquiryLines = (rawItems = []) => {
  const productIds = rawItems
    .map((line) => Number(line.ProductId ?? line.productId))
    .filter((id) => Number.isInteger(id) && id > 0);

  const products = productRepo.getByIds(productIds);
  const productMap = new Map(products.map((p) => [p.Id, p]));

  const resolved = [];
  const violations = new Map();

  rawItems.forEach((raw, index) => {
    const productId = normalizeId(raw.ProductId ?? raw.productId, "ProductId");
    const product = productMap.get(productId);
    if (!product) {
      throw new Error(`Line ${index + 1}: Product #${productId} not found`);
    }
    const quantity = Math.max(1, Math.floor(Number(raw.Quantity ?? raw.Qty ?? 1) || 1));
    const unitPrice = Number(raw.UnitPrice ?? raw.Price ?? product.UnitPrice ?? 0) || 0;
    const discountPercent = Number(raw.DiscountPercent ?? raw.Discount ?? 0) || 0;
    if (discountPercent < 0 || discountPercent > 100) {
      throw new Error(`Line ${index + 1}: DiscountPercent must be between 0 and 100`);
    }
    const lineTotal = round2(unitPrice * quantity * (1 - discountPercent / 100));
    const maxDiscount = Number(product.MaxDiscountPercent ?? 0);

    if (discountPercent > maxDiscount) {
      violations.set(index, {
        maxDiscountAllowed: maxDiscount,
        appliedDiscount: discountPercent,
        discountExcess: round2(discountPercent - maxDiscount),
        productName: `${product.Code} - ${product.Name}`,
      });
    }

    resolved.push({
      ProductId: product.Id,
      ProductTypeId: product.ProductTypeId,
      Quantity: quantity,
      UnitPrice: unitPrice,
      DiscountPercent: discountPercent,
      LineTotal: lineTotal,
      Notes: normalizeText(raw.Notes) || null,
      AttributesSnapshotJson: product.AttributesJson || JSON.stringify(product.Attributes || {}),
      IsAdminApproved: 0,
    });
  });

  return { resolved, violations };
};

const detectInquiryDiscountViolations = (lines, isBattery) => {
  const violations = new Map();
  if (!Array.isArray(lines)) return violations;

  const normalizedIds = lines.map((line) =>
    isBattery
      ? normalizeId(line.BatteryID, "BatteryID")
      : normalizeId(line.TyreID, "TyreID"),
  );

  const products = isBattery
    ? batteryRepo.getBatteriesByIds(normalizedIds)
    : tyreRepo.getTyresByIds(normalizedIds);
  const byId = new Map(products.map((p) => [Number(p.Id), p]));

  lines.forEach((line, index) => {
    const row = index + 1;
    const discount = Number(line.Discount) || 0;
    const productId = normalizedIds[index];
    const product = byId.get(Number(productId));

    if (!product) {
      throw new Error(`${isBattery ? "Battery" : "Tyre"} not found on line ${row}`);
    }

    if (
      product.DiscountOffered !== null &&
      product.DiscountOffered !== undefined &&
      discount > Number(product.DiscountOffered)
    ) {
      const maxAllowed = Number(product.DiscountOffered);
      violations.set(index, {
        MaxDiscountAllowed: maxAllowed,
        AppliedDiscount: discount,
        DiscountExcess: Math.round((discount - maxAllowed) * 10000) / 10000,
      });
    }
  });

  return violations;
};

const recordInquiryDiscountViolation = ({
  inquiryId,
  inquiryItemId,
  isBattery,
  itemId,
  customerId,
  qty,
  price,
  violation,
  ctx,
}) => {
  soPolicyViolationRepo.insertSOPolicyViolation({
    SoID: null,
    SoTyreID: null,
    InquiryID: inquiryId,
    InquiryItemID: inquiryItemId ?? null,
    TyreID: isBattery ? null : itemId,
    BatteryID: isBattery ? itemId : null,
    CustomerID: customerId ?? null,
    ViolationTypeCode: POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT,
    Qty: qty,
    Price: price,
    MaxDiscountAllowed: violation.MaxDiscountAllowed,
    AppliedDiscount: violation.AppliedDiscount,
    DiscountExcess: violation.DiscountExcess,
    ResponsibleUser: resolveResponsibleUser(ctx),
  });
};

const normalizeId = (value, fieldName) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} must be a valid positive integer`);
  }
  return parsed;
};

// Registered and walk-in customers are mutually exclusive, so an absent
// CustomerID is normalised to null rather than rejected.
const normalizeOptionalCustomerId = (value) => {
  if (value === null || value === undefined || value === "") return null;
  return normalizeId(value, "CustomerID");
};

const toWalkinCustomerPayload = (walkinCustomer = {}) => {
  const customerName = normalizeText(walkinCustomer.CustomerName);
  const customerPhone = normalizeText(walkinCustomer.CustomerPhone);
  const customerAddress = normalizeText(walkinCustomer.CustomerAddress);

  if (!customerName) throw new Error("Customer name is required");
  if (!customerPhone) throw new Error("Customer phone is required");
  if (!customerAddress) throw new Error("Customer address is required");

  return {
    CustomerName: customerName,
    CustomerPhone: customerPhone,
    CustomerAddress: customerAddress,
    CustomerEmail: normalizeText(walkinCustomer.CustomerEmail) || null,
    VehicleNumber: normalizeText(walkinCustomer.VehicleNumber) || null,
    TinNo: normalizeText(walkinCustomer.TinNo) || null,
    VatNo: normalizeText(walkinCustomer.VatNo) || null,
  };
};

const toCustomerSummary = (inquiry, walkinCustomer) =>
  walkinCustomer
    ? {
        IsWalkinCustomer: true,
        CustomerName: walkinCustomer.CustomerName,
        CustomerPhone: walkinCustomer.CustomerPhone,
        CustomerAddress: walkinCustomer.CustomerAddress,
        CustomerEmail: walkinCustomer.CustomerEmail,
        VehicleNumber: walkinCustomer.VehicleNumber,
        TinNo: walkinCustomer.TinNo,
        VatNo: walkinCustomer.VatNo,
      }
    : {
        IsWalkinCustomer: false,
        CustomerName: inquiry.CustomerName,
        CustomerCode: inquiry.CustomerCode,
      };

const normalizeDeliveryReadiness = (inquiry) => {
  const orderedQty = Number(inquiry.OrderedQty ?? 0) || 0;
  const deliveryCount = Number(inquiry.DeliveryCount ?? 0) || 0;
  const pendingDeliveryCount = Number(inquiry.PendingDeliveryCount ?? 0) || 0;
  const completedDeliveryCount = Number(inquiry.CompletedDeliveryCount ?? 0) || 0;
  const deliveredQty = Number(inquiry.DeliveredQty ?? 0) || 0;
  const completedDeliveredQty = Number(inquiry.CompletedDeliveredQty ?? 0) || 0;
  const pendingDeliveryQty = Number(inquiry.PendingDeliveryQty ?? 0) || 0;
  const linkedSoCount = Number(inquiry.LinkedSoCount ?? 0) || 0;
  // Ready to Deliver means at least one created delivery awaits sales-rep completion.
  const isReadyToDeliver = pendingDeliveryCount > 0 ? 1 : 0;

  return {
    LinkedSoCount: linkedSoCount,
    OrderedQty: orderedQty,
    DeliveryCount: deliveryCount,
    PendingDeliveryCount: pendingDeliveryCount,
    CompletedDeliveryCount: completedDeliveryCount,
    DeliveredQty: deliveredQty,
    CompletedDeliveredQty: completedDeliveredQty,
    PendingDeliveryQty: pendingDeliveryQty,
    IsReadyToDeliver: isReadyToDeliver,
  };
};

exports.getInquiriesPaged = (params = {}) => {
  const safeParams = params && typeof params === "object" ? params : {};
  const result = inquiryRepo.getInquiriesPaged(safeParams);

  const items = result.items.map((row) => {
    const {
      WalkinID,
      WalkinCustomerName,
      WalkinCustomerPhone,
      WalkinCustomerAddress,
      WalkinCustomerEmail,
      WalkinVehicleNumber,
      WalkinTinNo,
      WalkinVatNo,
      SortCustomerName: _sortCustomerName,
      ...inquiry
    } = row;

    const walkinCustomer = WalkinID
      ? {
          ID: WalkinID,
          CustomerName: WalkinCustomerName,
          CustomerPhone: WalkinCustomerPhone,
          CustomerAddress: WalkinCustomerAddress,
          CustomerEmail: WalkinCustomerEmail,
          VehicleNumber: WalkinVehicleNumber,
          TinNo: WalkinTinNo,
          VatNo: WalkinVatNo,
        }
      : null;

    return {
      ...inquiry,
      ...normalizeDeliveryReadiness(inquiry),
      Category: inquiry.Category || "tyre",
      Customer: toCustomerSummary(inquiry, walkinCustomer),
    };
  });

  return {
    ...result,
    items,
  };
};

exports.getInquiries = () => {
  return inquiryRepo.getAllInquiries().map((inquiry) => ({
    ...inquiry,
    ...normalizeDeliveryReadiness(inquiry),
    Category: inquiry.Category || "tyre",
    Customer: toCustomerSummary(
      inquiry,
      inquiryWalkinLinkRepo.getWalkinCustomerForInquiry(inquiry.InquiryID)
    ),
  }));
};

exports.getInquiryById = (id) => {
  const normalizedId = normalizeId(id, "InquiryID");
  const inquiry = inquiryRepo.getInquiryById(normalizedId);
  if (!inquiry) throw new Error("Inquiry not found");

  const category = (inquiry.Category || "tyre").toLowerCase();
  const isBattery = category === "battery";

  let tyresWithOrders = [];
  let batteriesWithOrders = [];
  const unifiedItems = inquiryItemsRepo.getByInquiryId(normalizedId);

  if (unifiedItems.length === 0) {
    if (isBattery) {
      const batteries = inquiryRepo.getInquiryBatteriesByInquiryId(normalizedId);
      batteriesWithOrders = batteries.map((battery) => {
        const available = Number(battery.AvailableQuantity ?? 0);
        const qty = Number(battery.Qty ?? 0);
        return {
          ...battery,
          AvailableQuantity: available,
          NeedToOrderQty: qty <= available ? 0 : qty - available,
        };
      });
    } else {
      const tyres = inquiryRepo.getInquiryTyresByInquiryId(normalizedId);
      tyresWithOrders = tyres.map((tyre) => {
        const available = Number(tyre.AvailableQuantity ?? 0);
        const qty = Number(tyre.Qty ?? 0);
        return {
          ...tyre,
          AvailableQuantity: available,
          NeedToOrderQty: qty <= available ? 0 : qty - available,
        };
      });
    }
  }

  const walkinCustomer = inquiryWalkinLinkRepo.getWalkinCustomerForInquiry(normalizedId);
  const reminders = reminderRepo.getInquiryRemindersByInquiryId(normalizedId);
  const approvedViolations = soPolicyViolationRepo.getApprovedViolationsByInquiryIds([normalizedId]);
  const linkedSOs = inquirySoService.getLinkedSosByInquiryId(normalizedId);
  const linkedSoIds = [
    ...new Set(
      [inquiry.ConvertedSOID, ...linkedSOs.map((s) => s.SoID)]
        .map((soId) => Number(soId))
        .filter((soId) => Number.isInteger(soId) && soId > 0)
    ),
  ];
  const rawLinkedDeliveries = soDeliveryRepo.getDeliveriesWithLinesBySoIds(linkedSoIds);
  const deliverySourceTypeId = getInvoiceSourceIdByCode(INVOICE_SOURCE_CODES.DELIVERY);
  const linkedDeliveries = rawLinkedDeliveries.map((delivery) => {
    const deliveryAmount = round2(
      (delivery.Lines || []).reduce((sum, line) => sum + (Number(line.Amount) || 0), 0)
    );
    const inv = deliverySourceTypeId
      ? invoiceRepo.getInvoiceBySource(deliverySourceTypeId, delivery.ID)
      : null;

    return {
      ...delivery,
      DeliveryAmount: deliveryAmount,
      Invoice: inv
        ? {
            InvoiceID: inv.InvoiceID,
            InvoiceNumber: inv.InvoiceNumber,
            Status: inv.Status,
            Total: Number(inv.Total ?? 0),
            AmountPaid: Number(inv.AmountPaid ?? 0),
            BalanceDue: Number(inv.BalanceDue ?? 0),
          }
        : null,
    };
  });

  const attachProductDeliveryProgress = (items, idKey) => {
    const completedByProduct = new Map();
    const pendingByProduct = new Map();

    linkedDeliveries.forEach((delivery) => {
      const targetMap = Number(delivery.IsCompleted ?? 1) === 1 ? completedByProduct : pendingByProduct;
      (delivery.Lines || []).forEach((line) => {
        const productId = Number(line[idKey]);
        if (!Number.isInteger(productId) || productId <= 0) return;
        targetMap.set(productId, (targetMap.get(productId) || 0) + (Number(line.Qty) || 0));
      });
    });

    const lastIndexByProduct = new Map();
    items.forEach((item, idx) => {
      lastIndexByProduct.set(Number(item[idKey]), idx);
    });

    return items.map((item, idx) => {
      const productId = Number(item[idKey]);
      const qty = Number(item.Qty ?? 0) || 0;
      const isLastRow = lastIndexByProduct.get(productId) === idx;

      const availableCompleted = completedByProduct.get(productId) || 0;
      const deliveredQty = isLastRow ? availableCompleted : Math.min(qty, availableCompleted);
      completedByProduct.set(productId, Math.max(0, availableCompleted - deliveredQty));

      const availablePending = pendingByProduct.get(productId) || 0;
      const pendingDeliveryQty = isLastRow ? availablePending : Math.min(Math.max(0, qty - deliveredQty), availablePending);
      pendingByProduct.set(productId, Math.max(0, availablePending - pendingDeliveryQty));

      return {
        ...item,
        DeliveredQty: deliveredQty,
        PendingDeliveryQty: pendingDeliveryQty,
      };
    });
  };

  if (isBattery) {
    batteriesWithOrders = attachProductDeliveryProgress(batteriesWithOrders, "BatteryID");
  } else {
    tyresWithOrders = attachProductDeliveryProgress(tyresWithOrders, "TyreID");
  }

  const orderedQty =
    unifiedItems.length > 0
      ? unifiedItems.reduce((sum, item) => sum + (Number(item.Quantity) || 0), 0)
      : (isBattery ? batteriesWithOrders : tyresWithOrders).reduce(
          (sum, item) => sum + (Number(item.Qty) || 0),
          0,
        );
  const linkedSoDeliveryCount = linkedSOs.reduce((sum, s) => sum + (Number(s.DeliveryCount) || 0), 0);
  const linkedSoPendingCount = linkedSOs.reduce((sum, s) => sum + (Number(s.PendingDeliveryCount) || 0), 0);
  const linkedSoCompletedCount = linkedSOs.reduce((sum, s) => sum + (Number(s.CompletedDeliveryCount) || 0), 0);
  const linkedSoDeliveredQty = linkedSOs.reduce((sum, s) => sum + (Number(s.DeliveredQty) || 0), 0);
  const deliveriesPendingCount = linkedDeliveries.filter((d) => Number(d.IsCompleted ?? 1) === 0).length;
  const deliveriesCompletedCount = linkedDeliveries.filter((d) => Number(d.IsCompleted ?? 1) === 1).length;
  const deliveriesTotalQty = linkedDeliveries.reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0);
  const deliveriesCompletedQty = linkedDeliveries
    .filter((d) => Number(d.IsCompleted ?? 1) === 1)
    .reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0);
  const deliveriesPendingQty = linkedDeliveries
    .filter((d) => Number(d.IsCompleted ?? 1) === 0)
    .reduce((sum, d) => sum + (Number(d.TotalQty) || 0), 0);
  const readiness = normalizeDeliveryReadiness({
    ...inquiry,
    LinkedSoCount: Math.max(Number(inquiry.LinkedSoCount ?? 0), linkedSOs.length, linkedSoIds.length),
    OrderedQty: Math.max(Number(inquiry.OrderedQty ?? 0), orderedQty),
    DeliveryCount: Math.max(Number(inquiry.DeliveryCount ?? 0), linkedSoDeliveryCount, linkedDeliveries.length),
    PendingDeliveryCount: Math.max(Number(inquiry.PendingDeliveryCount ?? 0), linkedSoPendingCount, deliveriesPendingCount),
    CompletedDeliveryCount: Math.max(Number(inquiry.CompletedDeliveryCount ?? 0), linkedSoCompletedCount, deliveriesCompletedCount),
    DeliveredQty: Math.max(Number(inquiry.DeliveredQty ?? 0), linkedSoDeliveredQty, deliveriesTotalQty),
    CompletedDeliveredQty: Math.max(Number(inquiry.CompletedDeliveredQty ?? 0), deliveriesCompletedQty),
    PendingDeliveryQty: Math.max(Number(inquiry.PendingDeliveryQty ?? 0), deliveriesPendingQty),
  });

  const targetSoId = getTargetSoIdForInquiry(inquiry, linkedSOs, null);

  // Merge payments across all linked SOs plus any pre-SO InquiryPayments (deduped by PaymentID)
  const mergedLinksByPaymentId = new Map();
  for (const soId of linkedSoIds) {
    const soPayLinks = soPaymentRepo.getSOPaymentsBySoId(soId) || [];
    for (const sp of soPayLinks) {
      const pid = Number(sp.PaymentID);
      if (!pid || mergedLinksByPaymentId.has(pid)) continue;
      mergedLinksByPaymentId.set(pid, { ...sp, SoID: soId, InquiryID: normalizedId });
    }
  }
  const inquiryPayLinks = inquiryPaymentRepo.getInquiryPaymentsByInquiryId(normalizedId) || [];
  for (const ip of inquiryPayLinks) {
    const pid = Number(ip.PaymentID);
    if (!pid || mergedLinksByPaymentId.has(pid)) continue;
    mergedLinksByPaymentId.set(pid, { ...ip, InquiryID: normalizedId });
  }

  const paymentsDetails = paymentProcessingService.hydratePaymentRecords(
    Array.from(mergedLinksByPaymentId.values())
  );
  const settledAmount = round2(
    paymentProcessingService.calculateSettledAmountFromAggregatedPaymentsArray(paymentsDetails)
  );
  const inquiryItemsTotal =
    unifiedItems.length > 0
      ? round2(unifiedItems.reduce((sum, item) => sum + (Number(item.LineTotal) || 0), 0))
      : calculateLineNetTotal(isBattery ? batteriesWithOrders : tyresWithOrders);
  const linkedSoNetTotal = round2(
    linkedSOs.reduce(
      (sum, so) => sum + Math.max(0, (Number(so.TotalSale) || 0) - (Number(so.TotalDiscount) || 0)),
      0
    )
  );
  const payableTotal = linkedSOs.length > 0 ? linkedSoNetTotal : inquiryItemsTotal;
  const remainingAmount = Math.max(0, round2(payableTotal - settledAmount));
  const isPaymentCompleted =
    linkedSOs.length > 0
      ? (linkedSOs.every((so) => Number(so.IsPaymentCompleted) === 1) ? 1 : 0)
      : (payableTotal > 0 && settledAmount >= payableTotal - 0.01 ? 1 : 0);

  return {
    ...inquiry,
    ...readiness,
    Category: category,
    items: unifiedItems,
    tyres: tyresWithOrders,
    batteries: batteriesWithOrders,
    Customer: toCustomerSummary(inquiry, walkinCustomer),
    RequestedDate: reminders.length > 0 ? reminders[0].ReminderDate : null,
    LinkedPOs: inquiryPoService.getLinkedPosByInquiryId(normalizedId),
    LinkedSOs: linkedSOs,
    LinkedDeliveries: linkedDeliveries,
    ApprovedViolations: approvedViolations,
    TargetSoID: targetSoId,
    Payments: paymentsDetails,
    PayableTotal: payableTotal,
    SettledAmount: settledAmount,
    RemainingAmount: remainingAmount,
    IsPaymentCompleted: isPaymentCompleted,
  };
};

exports.getInquiryDetailsByReminderId = (reminderId) => {
  const normalizedReminderId = normalizeId(reminderId, "ReminderID");
  const inquiry = inquiryRepo.getInquiryByReminderId(normalizedReminderId);

  if (!inquiry) throw new Error("Inquiry not found for the given reminder");

  const category = (inquiry.Category || "tyre").toLowerCase();
  const isBattery = category === "battery";

  let tyresWithOrders = [];
  let batteriesWithOrders = [];

  if (isBattery) {
    const batteries = inquiryRepo.getInquiryBatteriesByInquiryId(inquiry.InquiryID);
    batteriesWithOrders = batteries.map((battery) => {
      const available = Number(battery.AvailableQuantity ?? 0);
      const qty = Number(battery.Qty ?? 0);
      return {
        ...battery,
        AvailableQuantity: available,
        NeedToOrderQty: qty <= available ? 0 : qty - available,
      };
    });
  } else {
    const tyres = inquiryRepo.getInquiryTyresByInquiryId(inquiry.InquiryID);
    tyresWithOrders = tyres.map((tyre) => {
      const available = Number(tyre.AvailableQuantity ?? 0);
      const qty = Number(tyre.Qty ?? 0);
      return {
        ...tyre,
        AvailableQuantity: available,
        NeedToOrderQty: qty <= available ? 0 : qty - available,
      };
    });
  }

  const walkinCustomer = inquiryWalkinLinkRepo.getWalkinCustomerForInquiry(inquiry.InquiryID);

  // Walk-in inquiries have no CustomerM row, so contact lookups are skipped.
  const contacts = inquiry.CustomerID
    ? customerRepo.getCustomerContactsByCustomerId(inquiry.CustomerID)
    : [];
  const emails = inquiry.CustomerID
    ? customerRepo.getCustomerEmailsByCustomerId(inquiry.CustomerID)
    : [];

  return {
    ...inquiry,
    Category: category,
    items: unifiedItems,
    tyres: tyresWithOrders,
    batteries: batteriesWithOrders,
    contacts,
    emails,
    Customer: toCustomerSummary(inquiry, walkinCustomer),
  };
};

exports.createInquiry = (payload, ctx = {}) => {
  let inquiryId;
  const customerId = normalizeOptionalCustomerId(payload.CustomerID);
  const walkinData = customerId ? null : toWalkinCustomerPayload(payload.WalkinCustomer);
  const hasUnifiedItems = Array.isArray(payload.items) && payload.items.length > 0;
  const category = hasUnifiedItems
    ? "unified"
    : (
        payload.Category ||
        (Array.isArray(payload.batteries) && payload.batteries.length > 0 ? "battery" : "tyre")
      ).toLowerCase();
  const isBattery = category === "battery";
  const sourceLines = isBattery ? payload.batteries : payload.tyres;
  const unifiedBatch = hasUnifiedItems ? resolveUnifiedInquiryLines(payload.items) : null;
  const discountViolations = hasUnifiedItems
    ? unifiedBatch.violations
    : detectInquiryDiscountViolations(sourceLines, isBattery);

  const createTransaction = db.transaction(() => {
    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const inquiryData = {
      Date: localDate,
      Category: category,
      CustomerID: customerId,
      Notes: payload.Notes || "",
      IsAdminApproved: payload.IsAdminApproved ? 1 : 0,
      ConvertedSOID: null,
      IsCompleted: 0,
      SalesRepID: payload.SalesRepID ? Number(payload.SalesRepID) : (ctx && ctx.user && ctx.user.id ? Number(ctx.user.id) : null),
    };

    inquiryId = inquiryRepo.createInquiry(inquiryData);

    if (walkinData) {
      const wc = walkinCustomerRepo.createWalkinCustomer(walkinData);
      inquiryWalkinLinkRepo.linkInquiryToWalkinCustomer(inquiryId, wc.ID);
    }

    if (payload.ReminderDate) {
      const reminderTypeId = getReminderTypeId('INQUIRY_FOLLOW_UP');
      const genericReminder = genericReminderRepo.createReminder({
        ReminderTypeID: reminderTypeId,
        IsCompleted: 0,
        Date: payload.ReminderDate
      });

      reminderRepo.createInquiryReminder({
        InquiryID: inquiryId,
        ReminderID: genericReminder.ID,
        ReminderDate: payload.ReminderDate,
        ReminderNote: payload.Notes || "Initial Follow-up",
        IsDone: 0
      });
    }

    if (hasUnifiedItems) {
      const insertedIds = inquiryItemsRepo.insertItems(inquiryId, unifiedBatch.resolved);
      unifiedBatch.resolved.forEach((line, index) => {
        const violation = discountViolations.get(index);
        if (violation) {
          soPolicyViolationRepo.insertSOPolicyViolation({
            InquiryID: inquiryId,
            InquiryItemID: insertedIds[index] ?? null,
            ProductId: line.ProductId,
            CustomerID: customerId,
            ViolationTypeCode: POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT,
            Qty: line.Quantity,
            Price: line.UnitPrice,
            MaxDiscountAllowed: violation.maxDiscountAllowed,
            AppliedDiscount: violation.appliedDiscount,
            DiscountExcess: violation.discountExcess,
            Details: `Inquiry discount (${violation.appliedDiscount}%) exceeds max allowed (${violation.maxDiscountAllowed}%) for ${violation.productName}`,
            IsApproved: 0,
            ResponsibleUser: resolveResponsibleUser(ctx),
          });
        }
      });
    } else if (isBattery) {
      if (payload.batteries && Array.isArray(payload.batteries)) {
        payload.batteries.forEach((bat, index) => {
          const batteryId = normalizeId(bat.BatteryID, "BatteryID");
          const price = Number(bat.Price) || 0;
          const discount = Number(bat.Discount) || 0;
          const qty = Number(bat.Qty) || 1;
          const created = inquiryRepo.createInquiryBattery({
            InquiryID: inquiryId,
            BatteryID: batteryId,
            Price: price,
            Discount: discount,
            Qty: qty,
            IsAdminApproved: 0
          });
          const violation = discountViolations.get(index);
          if (violation) {
            recordInquiryDiscountViolation({
              inquiryId,
              inquiryItemId: created?.ID ?? null,
              isBattery: true,
              itemId: batteryId,
              customerId,
              qty,
              price,
              violation,
              ctx,
            });
          }
        });
      }
    } else {
      if (payload.tyres && Array.isArray(payload.tyres)) {
        payload.tyres.forEach((tyre, index) => {
          const tyreId = normalizeId(tyre.TyreID, "TyreID");
          const price = Number(tyre.Price) || 0;
          const discount = Number(tyre.Discount) || 0;
          const qty = Number(tyre.Qty) || 1;
          const created = inquiryRepo.createInquiryTyre({
            InquiryID: inquiryId,
            TyreID: tyreId,
            Price: price,
            Discount: discount,
            Qty: qty,
            IsAdminApproved: 0
          });
          const violation = discountViolations.get(index);
          if (violation) {
            recordInquiryDiscountViolation({
              inquiryId,
              inquiryItemId: created?.lastInsertRowid ?? null,
              isBattery: false,
              itemId: tyreId,
              customerId,
              qty,
              price,
              violation,
              ctx,
            });
          }
        });
      }
    }
  });

  createTransaction();

  notificationService.createNotification({
    code: `${REMINDER_TYPE_CODES.INQUIRY_FOLLOW_UP}${inquiryId}`,
    title: `Inquiry Follow-up ${inquiryId}`,
    description: payload.Notes || `Follow-up created for inquiry ${inquiryId}`,
    navigationPath: `/inquiries/${inquiryId}`
  });

  if (payload.lightweightReturn && hasUnifiedItems) {
    return {
      InquiryID: inquiryId,
      Category: category,
      ItemCount: unifiedBatch.resolved.length,
      TotalAmount: round2(unifiedBatch.resolved.reduce((sum, l) => sum + l.LineTotal, 0)),
      ViolationCount: discountViolations.size,
    };
  }

  return exports.getInquiryById(inquiryId);
};

exports.updateInquiry = (id, payload, ctx = {}) => {
  const normalizedId = normalizeId(id, "InquiryID");
  const existing = inquiryRepo.getInquiryById(normalizedId);
  if (!existing) throw new Error("Inquiry not found");

  // An absent CustomerID means "keep the existing customer" on update, so only
  // an explicitly supplied value switches between registered and walk-in.
  const customerId =
    payload.CustomerID !== undefined
      ? normalizeOptionalCustomerId(payload.CustomerID)
      : existing.CustomerID;
  const isWalkin = customerId === null;
  const walkinData = isWalkin ? toWalkinCustomerPayload(payload.WalkinCustomer) : null;
  const hasUnifiedItems = Array.isArray(payload.items);
  const category = hasUnifiedItems
    ? "unified"
    : (
        payload.Category ||
        existing.Category ||
        (Array.isArray(payload.batteries) && payload.batteries.length > 0 ? "battery" : "tyre")
      ).toLowerCase();
  const isBattery = category === "battery";
  const hasLineUpdates = hasUnifiedItems
    ? true
    : isBattery
      ? Array.isArray(payload.batteries)
      : Array.isArray(payload.tyres);
  const unifiedBatch = hasUnifiedItems ? resolveUnifiedInquiryLines(payload.items) : null;
  const discountViolations = hasUnifiedItems
    ? unifiedBatch.violations
    : hasLineUpdates
      ? detectInquiryDiscountViolations(isBattery ? payload.batteries : payload.tyres, isBattery)
      : new Map();

  const updatedData = {
    Date: payload.Date || existing.Date,
    Category: category,
    CustomerID: customerId,
    Notes: payload.Notes !== undefined ? payload.Notes : existing.Notes,
    IsAdminApproved: payload.IsAdminApproved !== undefined ? (payload.IsAdminApproved ? 1 : 0) : existing.IsAdminApproved,
    ConvertedSOID: payload.ConvertedSOID !== undefined ? payload.ConvertedSOID : existing.ConvertedSOID,
    IsCompleted: payload.IsCompleted !== undefined ? (payload.IsCompleted ? 1 : 0) : (existing.IsCompleted ? 1 : 0),
  };

  const updateTransaction = db.transaction(() => {
    inquiryRepo.updateInquiry(normalizedId, updatedData);

    if (isWalkin) {
      const existingWalkin = inquiryWalkinLinkRepo.getWalkinCustomerForInquiry(normalizedId);
      if (existingWalkin) {
        walkinCustomerRepo.updateWalkinCustomer(existingWalkin.ID, walkinData);
      } else {
        const wc = walkinCustomerRepo.createWalkinCustomer(walkinData);
        inquiryWalkinLinkRepo.linkInquiryToWalkinCustomer(normalizedId, wc.ID);
      }
    } else {
      inquiryWalkinLinkRepo.unlinkInquiryWalkin(normalizedId);
    }

    if (hasLineUpdates) {
      soPolicyViolationRepo.deletePendingInquiryViolations(
        normalizedId,
        POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT
      );
    }

    if (hasUnifiedItems) {
      const insertedIds = inquiryItemsRepo.replaceItems(normalizedId, unifiedBatch.resolved);
      unifiedBatch.resolved.forEach((line, index) => {
        const violation = discountViolations.get(index);
        if (violation) {
          soPolicyViolationRepo.insertSOPolicyViolation({
            InquiryID: normalizedId,
            InquiryItemID: insertedIds[index] ?? null,
            ProductId: line.ProductId,
            CustomerID: customerId,
            ViolationTypeCode: POLICY_VIOLATION_CODES.OVER_MAX_DISCOUNT,
            Qty: line.Quantity,
            Price: line.UnitPrice,
            MaxDiscountAllowed: violation.maxDiscountAllowed,
            AppliedDiscount: violation.appliedDiscount,
            DiscountExcess: violation.discountExcess,
            Details: `Inquiry discount (${violation.appliedDiscount}%) exceeds max allowed (${violation.maxDiscountAllowed}%) for ${violation.productName}`,
            IsApproved: 0,
            ResponsibleUser: resolveResponsibleUser(ctx),
          });
        }
      });
    } else if (isBattery) {
      if (payload.batteries && Array.isArray(payload.batteries)) {
        inquiryRepo.deleteInquiryBatteriesByInquiryId(normalizedId);
        payload.batteries.forEach((bat, index) => {
          const batteryId = normalizeId(bat.BatteryID, "BatteryID");
          const price = Number(bat.Price) || 0;
          const discount = Number(bat.Discount) || 0;
          const qty = Number(bat.Qty) || 1;
          const created = inquiryRepo.createInquiryBattery({
            InquiryID: normalizedId,
            BatteryID: batteryId,
            Price: price,
            Discount: discount,
            Qty: qty,
            IsAdminApproved: updatedData.IsAdminApproved
          });
          const violation = discountViolations.get(index);
          if (violation) {
            recordInquiryDiscountViolation({
              inquiryId: normalizedId,
              inquiryItemId: created?.ID ?? null,
              isBattery: true,
              itemId: batteryId,
              customerId,
              qty,
              price,
              violation,
              ctx,
            });
          }
        });
      }
    } else {
      if (payload.tyres && Array.isArray(payload.tyres)) {
        inquiryRepo.deleteInquiryTyresByInquiryId(normalizedId);
        payload.tyres.forEach((tyre, index) => {
          const tyreId = normalizeId(tyre.TyreID, "TyreID");
          const price = Number(tyre.Price) || 0;
          const discount = Number(tyre.Discount) || 0;
          const qty = Number(tyre.Qty) || 1;
          const created = inquiryRepo.createInquiryTyre({
            InquiryID: normalizedId,
            TyreID: tyreId,
            Price: price,
            Discount: discount,
            Qty: qty,
            IsAdminApproved: updatedData.IsAdminApproved
          });
          const violation = discountViolations.get(index);
          if (violation) {
            recordInquiryDiscountViolation({
              inquiryId: normalizedId,
              inquiryItemId: created?.lastInsertRowid ?? null,
              isBattery: false,
              itemId: tyreId,
              customerId,
              qty,
              price,
              violation,
              ctx,
            });
          }
        });
      }
    }
  });

  updateTransaction();

  return exports.getInquiryById(normalizedId);
};

exports.deleteInquiry = (id) => {
  const normalizedId = normalizeId(id, "InquiryID");

  const deleteTransaction = db.transaction(() => {
    inquiryWalkinLinkRepo.unlinkInquiryWalkin(normalizedId);
    inquiryPaymentRepo.deleteInquiryPaymentsByInquiryId(normalizedId);
    inquiryRepo.deleteInquiryTyresByInquiryId(normalizedId);
    inquiryRepo.deleteInquiryBatteriesByInquiryId(normalizedId);
    reminderRepo.deleteInquiryRemindersByInquiryId(normalizedId);
    const result = inquiryRepo.deleteInquiry(normalizedId);
    if (result.changes === 0) throw new Error("Inquiry not found");
  });

  deleteTransaction();

  return { success: true };
};

exports.updateInquiryStatus = (id, status) => {
  const normalizedId = normalizeId(id, "InquiryID");
  const approvalBit = status ? 1 : 0;

  const statusTransaction = db.transaction(() => {
    inquiryRepo.updateApprovalStatus(normalizedId, approvalBit);

    if (approvalBit) {
      inquiryRepo.approveAllTyresForInquiry(normalizedId);
      inquiryRepo.approveAllBatteriesForInquiry(normalizedId);
    }
  });

  statusTransaction();

  return exports.getInquiryById(normalizedId);
};

exports.addReminder = (inquiryId, payload) => {
  const normalizedInquiryId = normalizeId(inquiryId, "InquiryID");

  const reminderTypeId = getReminderTypeId('INQUIRY_FOLLOW_UP');
  const genericReminder = genericReminderRepo.createReminder({
    ReminderTypeID: reminderTypeId,
    IsCompleted: payload.IsDone ? 1 : 0,
    Date: payload.ReminderDate
  });

  return reminderRepo.createInquiryReminder({
    InquiryID: normalizedInquiryId,
    ReminderID: genericReminder.ID,
    ReminderDate: payload.ReminderDate,
    ReminderNote: payload.ReminderNote,
    IsDone: payload.IsDone ? 1 : 0
  });
};

exports.updateReminder = (reminderId, payload) => {
  const normalizedReminderId = normalizeId(reminderId, "ReminderID");
  const existing = reminderRepo.getInquiryReminderById(normalizedReminderId);
  if (!existing) throw new Error("Reminder not found");

  return reminderRepo.updateInquiryReminder(normalizedReminderId, {
    InquiryID: payload.InquiryID || existing.InquiryID,
    ReminderDate: payload.ReminderDate || existing.ReminderDate,
    ReminderNote: payload.ReminderNote || existing.ReminderNote,
    IsDone: payload.IsDone !== undefined ? (payload.IsDone ? 1 : 0) : existing.IsDone
  });
};

exports.markReminderDone = (reminderId, isDone) => {
  const normalizedReminderId = normalizeId(reminderId, "ReminderID");
  return reminderRepo.markInquiryReminderDone(normalizedReminderId, isDone ? 1 : 0);
};

exports.deleteReminder = (reminderId) => {
  const normalizedReminderId = normalizeId(reminderId, "ReminderID");
  const result = reminderRepo.deleteInquiryReminder(normalizedReminderId);
  if (result.changes === 0) throw new Error("Reminder not found");
  return { success: true };
};

exports.prepareForSOConversion = (id) => {
  const inquiry = exports.getInquiryById(id);

  if (inquiry.IsAdminApproved !== 1) {
    throw new Error("Cannot convert to Sales Order: Inquiry must be Admin Approved first.");
  }

  if (inquiry.ConvertedSOID) {
    throw new Error("This Inquiry has already been converted to a Sales Order.");
  }

  return inquiry;
};

exports.markAsConverted = (id, soId) => {
  const inquiry = inquiryRepo.getInquiryById(id);
  if (!inquiry) throw new Error("Inquiry not found");

  const updatedData = {
    ...inquiry,
    ConvertedSOID: normalizeId(soId, "SoID")
  };
  inquiryRepo.updateInquiry(id, updatedData);
  return { success: true };
};

/**
 * Allows a sales representative to mark a delivery belonging to a Sales Order
 * linked to this inquiry as completed from the Inquiry Details page.
 */
exports.completeDelivery = (inquiryId, deliveryId, ctx) => {
  const normalizedInquiryId = normalizeId(inquiryId, "InquiryID");
  const normalizedDeliveryId = normalizeId(deliveryId, "DeliveryID");

  const completeTransaction = db.transaction(() => {
    const inquiry = inquiryRepo.getInquiryById(normalizedInquiryId);
    if (!inquiry) {
      throw new Error("Inquiry not found");
    }

    const delivery = soDeliveryRepo.getDeliveryById(normalizedDeliveryId);
    if (!delivery) {
      throw new Error("Delivery not found");
    }

    const isDirectConvertedSo = Number(inquiry.ConvertedSOID) === Number(delivery.SoID);
    const hasLinkRow = Boolean(inquirySoRepo.getLink(normalizedInquiryId, delivery.SoID));
    if (!isDirectConvertedSo && !hasLinkRow) {
      throw new Error("Delivery does not belong to a Sales Order linked to this inquiry");
    }

    if (Number(delivery.IsCompleted) === 1) {
      return soDeliveryRepo.getDeliveryWithLinesById(normalizedDeliveryId);
    }

    const actorName = resolveResponsibleUser(ctx);
    const updatedDelivery = soDeliveryRepo.completeDelivery(
      normalizedDeliveryId,
      ctx?.user?.id ?? null,
      actorName
    );

    soAuditLogService.recordSOAction({
      action: AUDIT_ACTIONS.UPDATE,
      soId: delivery.SoID,
      eventData: {
        Action: "INQUIRY_DELIVERY_COMPLETED",
        InquiryID: normalizedInquiryId,
        DeliveryID: normalizedDeliveryId,
        CompletedByName: actorName,
      },
      before: delivery,
      after: updatedDelivery,
      ctx,
    });

    return updatedDelivery;
  });

  const delivery = completeTransaction();
  const soService = require("./soService");
  const autoCompleteResult = soService.tryAutoCompleteLinkedInquirySo(delivery.SoID, ctx);
  return {
    delivery,
    inquiry: exports.getInquiryById(normalizedInquiryId),
    autoCompleted: Boolean(autoCompleteResult?.autoCompleted),
  };
};

/**
 * Records a payment on an inquiry. When the inquiry is already linked to a Sales Order,
 * delegates to `soService.makeAPaymentForSo` so the linked SO displays the payment, settles
 * delivery invoices, releases gate passes, and updates completion status identically.
 * When no SO is linked yet, stores an advance deposit on InquiryPayments that automatically
 * attaches to the linked SO upon conversion or linking.
 */
exports.makeAPaymentForInquiry = (inquiryId, paymentPayload, ctx) => {
  const normalizedInquiryId = normalizeId(inquiryId, "InquiryID");
  const inquiry = inquiryRepo.getInquiryById(normalizedInquiryId);
  if (!inquiry) {
    throw new Error("Inquiry not found");
  }

  const linkedSOs = inquirySoService.getLinkedSosByInquiryId(normalizedInquiryId);
  const targetSoId = getTargetSoIdForInquiry(inquiry, linkedSOs, paymentPayload?.SoID);

  if (targetSoId) {
    const soService = require("./soService");
    const soResult = soService.makeAPaymentForSo(targetSoId, paymentPayload, ctx);
    return {
      ...soResult,
      inquiryId: normalizedInquiryId,
      soId: targetSoId,
      inquiry: exports.getInquiryById(normalizedInquiryId),
    };
  }

  const normalizedPayment = paymentProcessingService.normalizePaymentPayload(paymentPayload);
  if (!normalizedPayment) {
    throw new Error("Payment payload is required.");
  }

  const createAdvanceTransaction = db.transaction(() => {
    paymentProcessingService.createPaymentsForPaymentData(normalizedPayment, (payment) => {
      inquiryPaymentRepo.createInquiryPayment({
        InquiryID: normalizedInquiryId,
        PaymentID: payment.PaymentID,
        IsAdvance: 1,
      });
    });
  });

  createAdvanceTransaction();

  const updatedInquiry = exports.getInquiryById(normalizedInquiryId);
  return {
    success: true,
    inquiryId: normalizedInquiryId,
    soId: null,
    isPaymentCompleted: updatedInquiry.IsPaymentCompleted ?? 0,
    inquiry: updatedInquiry,
  };
};

/**
 * Records a payment specifically against a single delivery belonging to a Sales Order
 * linked to this inquiry (mirroring SO Details per-delivery invoice payment).
 * Generates/reuses the delivery's invoice, links the payment to both InvoicePaymentLink
 * and SOPayments, updates SO payment status, releases gate passes, and auto-completes
 * when all deliveries and payments are settled.
 */
exports.makeDeliveryPaymentForInquiry = (inquiryId, deliveryId, paymentPayload, ctx) => {
  const normalizedInquiryId = normalizeId(inquiryId, "InquiryID");
  const normalizedDeliveryId = normalizeId(deliveryId, "DeliveryID");

  const inquiry = inquiryRepo.getInquiryById(normalizedInquiryId);
  if (!inquiry) {
    throw new Error("Inquiry not found");
  }

  const delivery = soDeliveryRepo.getDeliveryById(normalizedDeliveryId);
  if (!delivery) {
    throw new Error("Delivery not found");
  }

  const isDirectConvertedSo = Number(inquiry.ConvertedSOID) === Number(delivery.SoID);
  const hasLinkRow = Boolean(inquirySoRepo.getLink(normalizedInquiryId, delivery.SoID));
  if (!isDirectConvertedSo && !hasLinkRow) {
    throw new Error("Delivery does not belong to a Sales Order linked to this inquiry");
  }

  const invoiceService = require("./invoiceService");
  const invoiceSettlementService = require("./invoiceSettlementService");

  const deliveryInvoice = invoiceService.generateInvoiceFromDelivery(normalizedDeliveryId, ctx);
  const updatedInvoice = invoiceService.recordPaymentForInvoice(
    deliveryInvoice.InvoiceID,
    { Payment: paymentPayload },
    ctx
  );

  // If the customer paid more than this delivery's balance, propagate excess settled funds
  // across other unpaid invoices on the same SO.
  invoiceSettlementService.syncInvoiceSettlementsForSO(delivery.SoID);

  const updatedInquiry = exports.getInquiryById(normalizedInquiryId);
  return {
    success: true,
    inquiryId: normalizedInquiryId,
    soId: delivery.SoID,
    deliveryId: normalizedDeliveryId,
    invoice: updatedInvoice,
    isPaymentCompleted: updatedInquiry.IsPaymentCompleted ?? 0,
    inquiry: updatedInquiry,
  };
};

/**
 * Marks a pending cheque payment belonging to an inquiry (or its linked Sales Order)
 * as collected and settles associated SO invoices / gate passes when applicable.
 */
exports.completeChequePayment = (inquiryId, paymentId, ctx) => {
  const normalizedInquiryId = normalizeId(inquiryId, "InquiryID");
  const normalizedPaymentId = normalizeId(paymentId, "PaymentID");

  const inquiry = inquiryRepo.getInquiryById(normalizedInquiryId);
  if (!inquiry) {
    throw new Error("Inquiry not found");
  }

  const linkedSOs = inquirySoService.getLinkedSosByInquiryId(normalizedInquiryId);
  const linkedSoIds = getLinkedSoIds(inquiry, linkedSOs);

  const owningSoId = linkedSoIds.find((soId) =>
    (soPaymentRepo.getSOPaymentsBySoId(soId) || []).some(
      (sp) => Number(sp.PaymentID) === normalizedPaymentId
    )
  );

  if (owningSoId) {
    const soService = require("./soService");
    const soResult = soService.completeChequePayment(owningSoId, normalizedPaymentId, ctx);
    return {
      ...soResult,
      inquiryId: normalizedInquiryId,
      soId: owningSoId,
      inquiry: exports.getInquiryById(normalizedInquiryId),
    };
  }

  const hasInquiryPayment = (inquiryPaymentRepo.getInquiryPaymentsByInquiryId(normalizedInquiryId) || []).some(
    (ip) => Number(ip.PaymentID) === normalizedPaymentId
  );
  if (!hasInquiryPayment) {
    throw new Error("Cheque payment not found for this inquiry");
  }

  const completeTransaction = db.transaction(() => {
    paymentProcessingService.markChequePaymentCollected(normalizedPaymentId);
  });

  completeTransaction();

  const updatedInquiry = exports.getInquiryById(normalizedInquiryId);
  return {
    success: true,
    inquiryId: normalizedInquiryId,
    soId: null,
    isPaymentCompleted: updatedInquiry.IsPaymentCompleted ?? 0,
    inquiry: updatedInquiry,
  };
};
