export type PerformanceCategory = "all" | "tyre" | "battery"
export type PerformanceInterval = "day" | "week" | "month"
export type PerformanceVerdict =
  | "exceeding"
  | "on_track"
  | "needs_attention"
  | "behind"
  | "no_activity"

export type CalendarHeatLevel = "quota_met" | "sales" | "inquiries" | "none" | "future"

export interface PerformanceDateRange {
  fromDate: string
  toDate: string
}

export interface SalesRepPerformanceFilter {
  fromDate?: string
  toDate?: string
  category?: PerformanceCategory
}

export interface SalesRepScorecardFilter extends SalesRepPerformanceFilter {
  interval?: PerformanceInterval
}

export interface SalesRepCalendarOptions {
  year?: number
  month?: number
  category?: PerformanceCategory
}

export interface SalesRepDayActivityOptions {
  date: string
  category?: PerformanceCategory
}

export interface PerformanceScorePillar {
  key: "quota" | "conversion" | "collection" | "discipline"
  label: string
  weight: number
  score: number | null
}

export interface PerformanceScoreBreakdown {
  score: number
  verdict: PerformanceVerdict
  verdictLabel: string
  attainmentPct: number
  conversionRate: number
  collectionRate: number
  disciplineScore: number
  pillars: PerformanceScorePillar[]
}

export interface SalesRepLeaderboardRow {
  repId: number
  username: string
  displayName: string
  isActive: boolean
  score: number
  verdict: PerformanceVerdict
  verdictLabel: string
  approvedRevenue: number
  targetAmount: number
  attainmentPct: number
  pendingInquiryAmount: number
  pendingInquiryCount: number
  predictedRevenue: number
  predictedAttainmentPct: number
  approvedOrders: number
  completedOrders: number
  unitsSold: number
  avgOrderValue: number
  totalInquiries: number
  convertedInquiries: number
  conversionRate: number
  settledCollections: number
  outstandingReceivables: number
  collectionRate: number
  avgDiscountPct: number
  totalDiscount: number
  discountViolations: number
  totalViolations: number
  completedDeliveries: number
  pendingDeliveries: number
}

export interface SalesRepLeaderboardTopPerformer {
  repId: number
  displayName: string
  approvedRevenue: number
  attainmentPct: number
  score: number
}

export interface SalesRepLeaderboardSummary {
  activeRepCount: number
  teamRevenue: number
  teamTarget: number
  teamAttainmentPct: number
  teamPipeline: number
  teamOrders: number
  teamInquiries: number
  teamConverted: number
  teamConversionRate: number
  teamCollectionRate: number
  topPerformer: SalesRepLeaderboardTopPerformer | null
}

export interface SalesRepLeaderboardResult {
  dateRange: PerformanceDateRange
  category: PerformanceCategory
  summary: SalesRepLeaderboardSummary
  reps: SalesRepLeaderboardRow[]
}

export interface SalesRepProfileSummary {
  repId: number
  username: string
  displayName: string
  isActive: boolean
}

export interface SalesRepScorecardKpis {
  approvedRevenue: number
  previousRevenue: number
  revenueGrowthPct: number
  targetAmount: number
  attainmentPct: number
  pendingInquiryAmount: number
  pendingInquiryCount: number
  predictedRevenue: number
  predictedAttainmentPct: number
  approvedOrders: number
  completedOrders: number
  draftOrders: number
  unitsSold: number
  avgOrderValue: number
  totalInquiries: number
  convertedInquiries: number
  completedInquiries: number
  conversionRate: number
  settledCollections: number
  outstandingReceivables: number
  pendingChequeAmount: number
  collectionRate: number
  grossRevenue: number
  totalDiscount: number
  avgDiscountPct: number
  totalViolations: number
  discountViolations: number
  pendingViolations: number
  avgDiscountExcess: number
  totalDeliveries: number
  completedDeliveries: number
  pendingDeliveries: number
  deliveredUnits: number
}

export interface SalesRepCategorySplit {
  tyreRevenue: number
  batteryRevenue: number
  tyreUnits: number
  batteryUnits: number
}

export interface SalesRepPaymentSplit {
  cash: number
  bankTransfer: number
  chequeCleared: number
  chequePending: number
}

export interface SalesRepTimeSeriesPoint {
  periodKey: string
  actualRevenue: number
  tyreRevenue: number
  batteryRevenue: number
  pendingInquiryAmount: number
  targetPace: number
  orderCount: number
  inquiryCount: number
  unitsSold: number
}

export interface SalesRepHistoricalQuota {
  targetId: number
  periodType: "monthly" | "annually" | string
  category: PerformanceCategory | string
  startDate: string
  endDate: string
  targetAmount: number
  actualAmount: number
  amountPercentage: number
  status: string
  isAchieved: boolean
}

export interface SalesRepScorecardResult {
  rep: SalesRepProfileSummary
  dateRange: PerformanceDateRange
  previousDateRange: PerformanceDateRange
  category: PerformanceCategory
  interval: PerformanceInterval
  scoring: PerformanceScoreBreakdown
  kpis: SalesRepScorecardKpis
  categorySplit: SalesRepCategorySplit
  paymentSplit: SalesRepPaymentSplit
  timeSeries: SalesRepTimeSeriesPoint[]
  historicalQuotas: SalesRepHistoricalQuota[]
}

export interface SalesRepCalendarDay {
  date: string
  dayOfMonth: number
  dayOfWeek: number
  heatLevel: CalendarHeatLevel
  dailyTarget: number
  approvedRevenue: number
  orderCount: number
  unitsSold: number
  inquiryCount: number
  pendingInquiryAmount: number
  completedDeliveries: number
}

export interface SalesRepCalendarBestDay {
  date: string
  approvedRevenue: number
  orderCount: number
}

export interface SalesRepCalendarSummary {
  activeSellingDays: number
  quotaMetDays: number
  bestDay: SalesRepCalendarBestDay | null
  currentStreak: number
  longestStreak: number
}

export interface SalesRepCalendarResult {
  repId: number
  year: number
  month: number
  category: PerformanceCategory
  fromDate: string
  toDate: string
  summary: SalesRepCalendarSummary
  days: SalesRepCalendarDay[]
}

export interface SalesRepDayOrder {
  SoID: number
  Date: string
  Category: string
  IsAdminApproved: number
  IsCompleted: number
  IsPaymentCompleted: number
  CustomerName: string
  NetTotal: number
  Units: number
  SettledAmount: number
}

export interface SalesRepDayInquiry {
  InquiryID: number
  Date: string
  Category: string
  ConvertedSOID: number | null
  IsCompleted: number
  CustomerName: string
  EstimatedTotal: number
  Units: number
}

export interface SalesRepDayDelivery {
  DeliveryID: number
  SoID: number
  DeliveryDate: string | null
  CompletedAt: string | null
  GatePassNo: string | null
  IsCompleted: number
  CustomerName: string
  Units: number
  Amount: number
}

export interface SalesRepDayActivityResult {
  repId: number
  date: string
  category: PerformanceCategory
  orders: SalesRepDayOrder[]
  inquiries: SalesRepDayInquiry[]
  deliveries: SalesRepDayDelivery[]
}

export interface SalesRepTopCustomer {
  CustomerID: number | null
  CustomerName: string
  CustomerCode: string | null
  IsWalkin: number
  orderCount: number
  unitsSold: number
  revenue: number
  settledAmount: number
  outstandingAmount: number
}

export interface SalesRepRecentOrder {
  SoID: number
  Date: string
  Category: string
  IsAdminApproved: number
  IsCompleted: number
  IsPaymentCompleted: number
  CustomerName: string
  CustomerCode: string | null
  NetTotal: number
  TotalDiscount: number
  SettledAmount: number
  Units: number
}

export interface SalesRepRecentInquiry {
  InquiryID: number
  Date: string
  Category: string
  ConvertedSOID: number | null
  IsCompleted: number
  CustomerName: string
  EstimatedTotal: number
  Units: number
  Notes: string | null
}

export interface SalesRepPolicyDeviation {
  Id: number
  SoID: number | null
  InquiryID: number | null
  ViolationTypeCode: string
  Qty: number | null
  Price: number | null
  MaxDiscountAllowed: number | null
  AppliedDiscount: number | null
  DiscountExcess: number | null
  IsApproved: number
  ApproveNote: string | null
  ApprovedBy: string | null
  CreatedDateTime: string | null
}

export interface SalesRepDrilldownResult {
  repId: number
  dateRange: PerformanceDateRange
  category: PerformanceCategory
  topCustomers: SalesRepTopCustomer[]
  recentOrders: SalesRepRecentOrder[]
  recentInquiries: SalesRepRecentInquiry[]
  policyDeviations: SalesRepPolicyDeviation[]
}
