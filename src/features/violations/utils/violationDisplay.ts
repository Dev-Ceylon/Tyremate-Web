import type { ViolationGroup } from "../models/violation";

export interface ViolationSourceDisplay {
  kind: "inquiry" | "so";
  id: number | null;
  code: string;
  label: string;
  path: string | null;
  openLabel: string;
  shortOpenLabel: string;
}

export interface ViolationItemDisplay {
  kind: "battery" | "tyre" | "order";
  label: string;
  title: string;
  subtitle: string;
  icon: string;
}

export function getViolationSource(
  violation: Pick<ViolationGroup, "SoID" | "InquiryID" | "PreSaleID">
): ViolationSourceDisplay {
  if (violation.PreSaleID && !violation.SoID) {
    return {
      kind: "inquiry",
      id: violation.PreSaleID,
      code: `PS-#${violation.PreSaleID}`,
      label: "Pre Sale",
      path: `/pre-sales/${violation.PreSaleID}`,
      openLabel: `Open Pre Sale #PS-${violation.PreSaleID}`,
      shortOpenLabel: `Open Pre Sale #PS-${violation.PreSaleID}`,
    };
  }

  if (violation.InquiryID && !violation.SoID) {
    return {
      kind: "inquiry",
      id: violation.InquiryID,
      code: `INQ-#${violation.InquiryID}`,
      label: "Inquiry",
      path: `/inquiries/${violation.InquiryID}`,
      openLabel: `Open Inquiry #${violation.InquiryID}`,
      shortOpenLabel: `Open Inquiry #${violation.InquiryID}`,
    };
  }

  if (violation.SoID) {
    return {
      kind: "so",
      id: violation.SoID,
      code: `SO-#${violation.SoID}`,
      label: "Sales Order",
      path: `/sales-orders/${violation.SoID}`,
      openLabel: `Open Sales Order #${violation.SoID}`,
      shortOpenLabel: `Open Order #${violation.SoID}`,
    };
  }

  return {
    kind: "so",
    id: null,
    code: "—",
    label: "Reference",
    path: null,
    openLabel: "",
    shortOpenLabel: "",
  };
}

export function getViolationItem(
  violation: Pick<
    ViolationGroup,
    | "TyreID"
    | "BatteryID"
    | "TyreBrand"
    | "TyreSize"
    | "TyrePattern"
    | "BatteryBrand"
    | "BatteryModel"
    | "BatteryCapacity"
    | "BatteryVoltage"
    | "CustomerName"
    | "CustomerCode"
  >
): ViolationItemDisplay {
  if (violation.BatteryID) {
    const spec = [violation.BatteryCapacity, violation.BatteryVoltage]
      .filter(Boolean)
      .join(" ");
    const subtitle =
      [violation.BatteryBrand, violation.BatteryModel, spec]
        .filter(Boolean)
        .join(" - ") || "Battery Record";

    return {
      kind: "battery",
      label: "Battery",
      title: `Battery #${violation.BatteryID}`,
      subtitle,
      icon: "🔋",
    };
  }

  if (violation.TyreID) {
    const subtitle =
      [violation.TyreBrand, violation.TyreSize, violation.TyrePattern]
        .filter(Boolean)
        .join(" - ") || "Tyre Record";

    return {
      kind: "tyre",
      label: "Tyre",
      title: `Tyre #${violation.TyreID}`,
      subtitle,
      icon: "🛞",
    };
  }

  return {
    kind: "order",
    label: "Account",
    title: violation.CustomerName || "Order-Level",
    subtitle: violation.CustomerCode || "Customer Credit Policy",
    icon: "🧾",
  };
}
