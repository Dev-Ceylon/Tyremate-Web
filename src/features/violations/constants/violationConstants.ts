// Violation Type Constants - Frontend mirror of backend policyViolationConstants
// Centralizes violation type codes and names to avoid hardcoding throughout the codebase

export const VIOLATION_TYPE_CODES = {
  OVER_MAX_DISCOUNT: "ovmx",
  SKIPPED_OLD_STOCK: "fsfo",
  CREDIT_LIMIT_EXCEEDED: "crdl",
  OVERDUE_BALANCE: "ovdu",
  CREDIT_HOLD: "crdh",
} as const;

export type ViolationTypeCode = typeof VIOLATION_TYPE_CODES[keyof typeof VIOLATION_TYPE_CODES];

export const VIOLATION_TYPE_NAMES = {
  [VIOLATION_TYPE_CODES.OVER_MAX_DISCOUNT]: "Exceeds Max Discount",
  [VIOLATION_TYPE_CODES.SKIPPED_OLD_STOCK]: "Newer DOT Sold While Older Stock Available",
  [VIOLATION_TYPE_CODES.CREDIT_LIMIT_EXCEEDED]: "Customer Credit Limit Exceeded",
  [VIOLATION_TYPE_CODES.OVERDUE_BALANCE]: "Customer Has Overdue Invoices",
  [VIOLATION_TYPE_CODES.CREDIT_HOLD]: "Customer Account On Credit Hold",
} as const;

export const VIOLATION_TYPE_LABELS = {
  [VIOLATION_TYPE_CODES.OVER_MAX_DISCOUNT]: "Discount",
  [VIOLATION_TYPE_CODES.SKIPPED_OLD_STOCK]: "FSFO",
  [VIOLATION_TYPE_CODES.CREDIT_LIMIT_EXCEEDED]: "Credit Limit",
  [VIOLATION_TYPE_CODES.OVERDUE_BALANCE]: "Overdue",
  [VIOLATION_TYPE_CODES.CREDIT_HOLD]: "Credit Hold",
} as const;

// Violation Status
export const VIOLATION_STATUS = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
} as const;

export type ViolationStatus = typeof VIOLATION_STATUS[keyof typeof VIOLATION_STATUS];

// Violation Severity (for UI styling)
export const VIOLATION_SEVERITY = {
  [VIOLATION_TYPE_CODES.OVER_MAX_DISCOUNT]: "warning",
  [VIOLATION_TYPE_CODES.SKIPPED_OLD_STOCK]: "error",
  [VIOLATION_TYPE_CODES.CREDIT_LIMIT_EXCEEDED]: "warning",
  [VIOLATION_TYPE_CODES.OVERDUE_BALANCE]: "warning",
  [VIOLATION_TYPE_CODES.CREDIT_HOLD]: "error",
} as const;

export type ViolationSeverity = typeof VIOLATION_SEVERITY[keyof typeof VIOLATION_SEVERITY];

// Violation Status badge tone
export function getStatusBadgeTone(status: number | string): "approved" | "rejected" | "pending" | "arrived" | "completed" {
  const s = String(status);
  if (s === "1" || s === "approved") return "approved";
  if (s === "-1" || s === "rejected") return "rejected";
  return "pending";
}

// Helper functions
export const getViolationTypeName = (code: string): string => {
  return (VIOLATION_TYPE_NAMES as Record<string, string>)[code] ?? code;
};

export const getViolationSeverity = (code: string): "warning" | "error" | "info" => {
  return (VIOLATION_SEVERITY as Record<string, "warning" | "error">)[code] ?? "info";
};

export const getViolationShortLabel = (code: string): string => {
  return (VIOLATION_TYPE_LABELS as Record<string, string>)[code] ?? code;
};

export function isPending(status: string): boolean {
  return status === "pending";
}

export function isApproved(status: string): boolean {
  return status === "approved";
}

export function isRejected(status: string): boolean {
  return status === "rejected";
}