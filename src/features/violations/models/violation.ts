export type ViolationTypeCode = "ovmx" | "fsfo" | "crdl" | "ovdu" | "crdh";
export type ViolationStatus = "pending" | "approved" | "rejected";

export interface PolicyViolationDOTRecord {
  Id: number;
  PolicyViolationID: number;
  DOT: string;
  OldestAvailableDOT: string;
  StorageManagerID: number;
  StorageManagerBatchID: number;
  Qty: number;
  CreatedDateTime: string;
}

export interface PolicyViolationRecord {
  Id: number;
  SoID: number | null;
  SoTyreID?: number | null;
  InquiryID?: number | null;
  InquiryItemID?: number | null;
  PreSaleID?: number | null;
  PreSaleItemID?: number | null;
  TyreID: number | null;
  BatteryID?: number | null;
  CustomerID?: number | null;
  CustomerName?: string | null;
  CustomerCode?: string | null;
  ViolationTypeCode: string;
  ViolationTypeName?: string;
  Qty: number;
  Price: number;
  MaxDiscountAllowed?: number | null;
  AppliedDiscount?: number | null;
  DiscountExcess?: number | null;
  Details?: string | null;
  IsApproved: number;
  ApproveNote?: string | null;
  ApprovedBy?: string | null;
  ApprovedDateTime?: string | null;
  ResponsibleUser?: string | null;
  CreatedDateTime: string;
  TyreBrand?: string | null;
  TyreSize?: string | null;
  TyrePattern?: string | null;
  BatteryBrand?: string | null;
  BatteryModel?: string | null;
  BatteryCapacity?: string | null;
  BatteryVoltage?: string | null;
  DOTs?: PolicyViolationDOTRecord[];
}

export interface ViolationListItem {
  Id: number;
  SoID: number | null;
  SoTyreID?: number | null;
  InquiryID?: number | null;
  InquiryItemID?: number | null;
  PreSaleID?: number | null;
  PreSaleItemID?: number | null;
  TyreID: number | null;
  BatteryID?: number | null;
  CustomerID?: number | null;
  CustomerName?: string | null;
  CustomerCode?: string | null;
  ViolationTypeCode: string;
  ViolationTypeName: string;
  Qty: number;
  Price: number;
  MaxDiscountAllowed?: number | null;
  AppliedDiscount?: number | null;
  DiscountExcess?: number | null;
  Details?: string | null;
  IsApproved: number;
  ApproveNote?: string | null;
  ApprovedBy?: string | null;
  ApprovedDateTime?: string | null;
  ResponsibleUser?: string | null;
  CreatedDateTime: string;
  TyreBrand?: string | null;
  TyreSize?: string | null;
  TyrePattern?: string | null;
  BatteryBrand?: string | null;
  BatteryModel?: string | null;
  BatteryCapacity?: string | null;
  BatteryVoltage?: string | null;
  DOTs?: PolicyViolationDOTRecord[];
}

export interface ViolationGroup {
  Id: number;
  SoID: number | null;
  SoTyreID?: number | null;
  InquiryID?: number | null;
  InquiryItemID?: number | null;
  PreSaleID?: number | null;
  PreSaleItemID?: number | null;
  TyreID: number | null;
  BatteryID?: number | null;
  CustomerID?: number | null;
  CustomerName?: string | null;
  CustomerCode?: string | null;
  ViolationTypeCode: string;
  ViolationTypeName: string;
  Qty: number;
  Price: number;
  MaxDiscountAllowed?: number | null;
  AppliedDiscount?: number | null;
  DiscountExcess?: number | null;
  Details?: string | null;
  IsApproved: number;
  ApproveNote?: string | null;
  ApprovedBy?: string | null;
  ApprovedDateTime?: string | null;
  ResponsibleUser?: string | null;
  CreatedDateTime: string;
  TyreBrand?: string | null;
  TyreSize?: string | null;
  TyrePattern?: string | null;
  BatteryBrand?: string | null;
  BatteryModel?: string | null;
  BatteryCapacity?: string | null;
  BatteryVoltage?: string | null;
  DOTs?: PolicyViolationDOTRecord[];
}

export interface ViolationDOTDetail {
  Id: number;
  PolicyViolationID: number;
  DOT: string;
  OldestAvailableDOT: string;
  StorageManagerID: number;
  StorageManagerBatchID: number;
  Qty: number;
  CreatedDateTime: string;
}

export interface CreateViolationPayload {
  SoID?: number | null;
  SoTyreID?: number | null;
  InquiryID?: number | null;
  InquiryItemID?: number | null;
  PreSaleID?: number | null;
  PreSaleItemID?: number | null;
  TyreID?: number | null;
  BatteryID?: number | null;
  CustomerID?: number | null;
  ViolationTypeCode: string;
  Qty: number;
  Price: number;
  MaxDiscountAllowed?: number | null;
  AppliedDiscount?: number | null;
  DiscountExcess?: number | null;
  Details?: string | null;
  DOTs?: Array<{
    DOT: string;
    OldestAvailableDOT: string;
    StorageManagerID: number;
    StorageManagerBatchID: number;
    Qty: number;
  }>;
}

export interface ApproveViolationPayload {
  ApproveNote?: string | null;
}

export interface ViolationFilter {
  SoID?: number;
  ViolationTypeCode?: string;
  IsApproved?: number;
  Status?: string;
  FromDate?: string;
  ToDate?: string;
}