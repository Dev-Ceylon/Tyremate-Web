// Built-in ProductTypeM seed definitions consumed by bootstrap seeding.

const PRODUCT_TYPE_CODES = {
  TYRE: "TYRE",
  BATTERY: "BATTERY",
}

const TYRE_ATTRIBUTE_SCHEMA = [
  { key: "size", label: "Size", type: "text", required: true, searchable: true },
  { key: "pattern", label: "Pattern", type: "text", required: false, searchable: true },
  { key: "llSr", label: "LL/SR", type: "text", required: false, searchable: false },
  { key: "pr", label: "PR", type: "text", required: false, searchable: false },
  { key: "sideWall", label: "Side Wall", type: "text", required: false, searchable: false },
  { key: "dot", label: "DOT", type: "text", required: false, searchable: false },
  { key: "dagCost", label: "DAG Cost", type: "number", required: false, searchable: false },
  { key: "priceValidityFrom", label: "Price Validity From", type: "date", required: false, searchable: false },
  { key: "priceValidityTo", label: "Price Validity To", type: "date", required: false, searchable: false },
]

const BATTERY_ATTRIBUTE_SCHEMA = [
  { key: "series", label: "Series", type: "text", required: false, searchable: true },
  { key: "voltage", label: "Voltage", type: "text", required: true, searchable: true },
  { key: "capacity", label: "Capacity", type: "text", required: true, searchable: true },
  { key: "technology", label: "Technology", type: "text", required: false, searchable: false },
  { key: "application", label: "Application", type: "text", required: false, searchable: true },
  { key: "batchCode", label: "Batch Code", type: "text", required: false, searchable: false },
  { key: "priceValidityFrom", label: "Price Validity From", type: "date", required: false, searchable: false },
  { key: "priceValidityTo", label: "Price Validity To", type: "date", required: false, searchable: false },
]

const PRODUCT_TYPE_SEED_DATA = [
  {
    code: PRODUCT_TYPE_CODES.TYRE,
    name: "Tyre",
    description: "Built-in tyre product type with size, pattern, DOT, expiry, and DAG retreading support.",
    isSystem: 1,
    trackStock: 1,
    trackBatch: 1,
    trackExpiry: 1,
    trackWarranty: 0,
    trackRecharge: 0,
    supportsDag: 1,
    allowDiscount: 1,
    defaultUnit: "Nos",
    attributeSchema: TYRE_ATTRIBUTE_SCHEMA,
  },
  {
    code: PRODUCT_TYPE_CODES.BATTERY,
    name: "Battery",
    description: "Built-in battery product type with voltage, capacity, warranty, and recharge tracking.",
    isSystem: 1,
    trackStock: 1,
    trackBatch: 1,
    trackExpiry: 1,
    trackWarranty: 1,
    trackRecharge: 1,
    supportsDag: 0,
    allowDiscount: 1,
    defaultUnit: "Nos",
    attributeSchema: BATTERY_ATTRIBUTE_SCHEMA,
  },
]

module.exports = {
  PRODUCT_TYPE_CODES,
  TYRE_ATTRIBUTE_SCHEMA,
  BATTERY_ATTRIBUTE_SCHEMA,
  PRODUCT_TYPE_SEED_DATA,
}
