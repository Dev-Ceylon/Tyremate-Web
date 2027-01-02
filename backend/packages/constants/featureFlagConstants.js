const FEATURE_DEFINITIONS = [
  // Sales & CRM
  {
    key: "inquiries",
    label: "Inquiries",
    group: "Sales & CRM",
    description: "Customer inquiries, stock checks, and inquiry-to-SO conversion",
    routes: ["/inquiries"],
    ipcPrefixes: ["inquiries:", "inquiryPo:", "inquirySo:"],
  },
  {
    key: "pre_sales",
    label: "Pre Sales",
    group: "Sales & CRM",
    description: "Standalone pre-sale quotes, advances, and conversion to SO",
    routes: ["/pre-sales"],
    ipcPrefixes: ["preSales:", "preSaleSo:"],
  },
  {
    key: "sales_orders",
    label: "Sales Orders",
    group: "Sales & CRM",
    description: "Sales order creation, allocations, deliveries, and payments",
    routes: ["/sales-orders"],
    ipcPrefixes: ["so:", "soTyres:", "soCustomer:"],
  },
  {
    key: "pos_register",
    label: "POS Register",
    group: "Sales & CRM",
    description: "Touch/scanner-first counter checkout, barcode labels, held carts, split tenders, and thermal receipts",
    routes: ["/register", "/products/labels"],
    ipcPrefixes: ["pos:"],
  },
  {
    key: "sales_returns",
    label: "Sales Returns",
    group: "Sales & CRM",
    description: "Customer returns and credit note processing",
    routes: ["/sales-returns"],
    ipcPrefixes: ["salesReturns:", "creditNotes:"],
  },
  {
    key: "deviations",
    label: "Policy Deviations",
    group: "Sales & CRM",
    description: "Discount and policy violation review and approvals",
    routes: ["/deviations", "/violations"],
    ipcPrefixes: ["violations:"],
  },
  {
    key: "dag",
    label: "DAG (Retreading)",
    group: "Sales & CRM",
    description: "Tyre retreading/repair jobs, contractor approvals, and DAG gate passes",
    routes: ["/dag", "/gatepass/dag"],
    ipcPrefixes: ["dag:", "dagTyres:", "dagGatePass:"],
  },
  {
    key: "used_tyres",
    label: "Used Tyre Sales",
    group: "Sales & CRM",
    description: "Used tyre inventory and sales tracking",
    routes: ["/used-tyres"],
    ipcPrefixes: [],
  },
  {
    key: "sales_targets",
    label: "Sales Targets & Performance",
    group: "Sales & CRM",
    description: "Sales representative targets, leaderboards, and performance scorecards",
    routes: ["/sales-targets", "/my-targets", "/sales-rep-performance", "/my-performance"],
    ipcPrefixes: ["salesTarget:", "salesRepPerformance:"],
  },

  // Procurement
  {
    key: "purchase_orders",
    label: "Purchase Orders & GRN",
    group: "Procurement",
    description: "Supplier purchase orders, allocations, and goods receipt notes",
    routes: ["/purchase-orders", "/goods-receipts"],
    ipcPrefixes: ["po:", "poTyres:", "goodsReceipt:"],
  },
  {
    key: "supplier_payables",
    label: "Supplier Bills & Payments (AP)",
    group: "Procurement",
    description: "Supplier bills, accounts payable, and PDC/payment settlements",
    routes: ["/supplier-payables"],
    ipcPrefixes: ["supplierPayables:"],
  },

  // Inventory & Operations
  {
    key: "inventory",
    label: "Inventory & Stock Management",
    group: "Inventory & Ops",
    description: "Product storage, stock snapshots, transfers, and adjustments",
    routes: ["/storage-manager", "/stock-snapshot", "/stock-transfers", "/stock-adjustments"],
    ipcPrefixes: ["productStorage:", "stockSnapshots:", "stockTransfers:", "stockAdjustments:"],
  },
  {
    key: "gatepass",
    label: "Gate Pass",
    group: "Inventory & Ops",
    description: "Dispatch gate passes for sales orders and DAG deliveries",
    routes: ["/gatepass"],
    ipcPrefixes: [],
  },
  {
    key: "reminders",
    label: "Reminders",
    group: "Inventory & Ops",
    description: "Pending follow-up reminders, expiry alerts, and recharge schedules",
    routes: ["/reminders"],
    ipcPrefixes: ["reminders:"],
  },
  {
    key: "other_services",
    label: "Other Services & Payments",
    group: "Inventory & Ops",
    description: "Consumable services and miscellaneous service billing",
    routes: ["/other-service", "/other-payment"],
    ipcPrefixes: ["otherService:"],
  },

  // Finance & Reports
  {
    key: "invoices",
    label: "Invoices",
    group: "Finance & Reports",
    description: "Customer invoicing, printing, and invoice history",
    routes: ["/invoices"],
    ipcPrefixes: ["invoices:"],
  },
  {
    key: "opex_capex",
    label: "Opex & Capex",
    group: "Finance & Reports",
    description: "Operating expenses, capital assets, approvals, and depreciation",
    routes: ["/opex"],
    ipcPrefixes: ["expense:"],
  },
  {
    key: "reports",
    label: "Reports",
    group: "Finance & Reports",
    description: "Sales, PO, cash flow, AR aging, and AP aging reports",
    routes: ["/reports"],
    ipcPrefixes: ["reports:"],
  },

  // People & HR
  {
    key: "hr",
    label: "People & HR",
    group: "People & HR",
    description: "Employee directory, attendance, leave approvals, and encrypted HR documents",
    routes: ["/hr"],
    ipcPrefixes: ["hr:"],
  },
]

const FEATURE_KEY_SET = new Set(FEATURE_DEFINITIONS.map((f) => f.key))

const PREFIX_TO_FEATURE = []
for (const def of FEATURE_DEFINITIONS) {
  for (const prefix of def.ipcPrefixes) {
    PREFIX_TO_FEATURE.push({ prefix, key: def.key })
  }
}

function getFeatureKeyForChannel(channel) {
  if (typeof channel !== "string" || !channel) return null
  for (const entry of PREFIX_TO_FEATURE) {
    if (channel.startsWith(entry.prefix)) {
      return entry.key
    }
  }
  return null
}

module.exports = {
  FEATURE_DEFINITIONS,
  FEATURE_KEY_SET,
  getFeatureKeyForChannel,
}
