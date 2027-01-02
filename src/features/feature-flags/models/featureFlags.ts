export type FeatureKey =
  | "inquiries"
  | "pre_sales"
  | "sales_orders"
  | "sales_returns"
  | "deviations"
  | "dag"
  | "used_tyres"
  | "sales_targets"
  | "purchase_orders"
  | "supplier_payables"
  | "inventory"
  | "gatepass"
  | "reminders"
  | "other_services"
  | "invoices"
  | "opex_capex"
  | "reports"
  | "hr"
  | "pos_register"

export interface FeatureDefinition {
  key: FeatureKey
  label: string
  group: string
  description: string
  routes: string[]
  ipcPrefixes: string[]
}

export interface FeatureFlagsState {
  definitions: FeatureDefinition[]
  flags: Record<string, boolean>
  updatedAt: string | null
}
