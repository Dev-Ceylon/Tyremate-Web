const salesRepPerformanceRepo = require("../repositories/salesRepPerformanceRepository")
const salesTargetRepo = require("../repositories/salesTargetRepository")
const salesTargetService = require("./salesTargetService")
const { ForbiddenError, UnauthorizedError } = require("../errors/appErrors")

const VALID_CATEGORIES = new Set(["all", "tyre", "battery"])
const VALID_INTERVALS = new Set(["day", "week", "month"])

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

function round1(value) {
  return Math.round((Number(value) || 0) * 10) / 10
}

function formatLocalDate(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function parseUtcDate(dateStr) {
  const [y, m, d] = String(dateStr).split("-").map(Number)
  return Date.UTC(y, m - 1, d)
}

function formatUtcDate(ms) {
  const d = new Date(ms)
  const y = d.getUTCFullYear()
  const m = String(d.getUTCMonth() + 1).padStart(2, "0")
  const day = String(d.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function calculateInclusiveDays(startDate, endDate) {
  const s = parseUtcDate(startDate)
  const e = parseUtcDate(endDate)
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 1
  return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1
}

function validateDateStr(value, fieldName) {
  const str = String(value ?? "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    throw new Error(`${fieldName} must be in YYYY-MM-DD format`)
  }
  return str
}

function normalizeDateRange(filters = {}) {
  const today = formatLocalDate(new Date())
  const now = new Date()
  const defaultFrom = formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1))

  const fromDate = filters.fromDate ? validateDateStr(filters.fromDate, "fromDate") : defaultFrom
  const toDate = filters.toDate ? validateDateStr(filters.toDate, "toDate") : today

  if (fromDate > toDate) {
    throw new Error("fromDate cannot be after toDate")
  }

  return { fromDate, toDate }
}

function normalizeCategory(category) {
  const normalized = String(category || "all").trim().toLowerCase()
  if (!VALID_CATEGORIES.has(normalized)) {
    throw new Error("category must be one of: all, tyre, battery")
  }
  return normalized
}

function normalizeInterval(interval) {
  const normalized = String(interval || "day").trim().toLowerCase()
  if (!VALID_INTERVALS.has(normalized)) {
    throw new Error("interval must be one of: day, week, month")
  }
  return normalized
}

function normalizeRepId(repId) {
  const parsed = Number(repId)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error("repId must be a valid positive integer")
  }
  return parsed
}

function isAdminOrSuperAdminUser(user) {
  if (!user) return false
  const roles = Array.isArray(user.roles) ? user.roles : []
  const roleIds = Array.isArray(user.roleIds) ? user.roleIds : []
  return (
    roles.some(
      (r) =>
        Number(r.roleId) === 0 ||
        Number(r.roleId) === 1 ||
        r.roleName === "Admin" ||
        r.roleName === "Super Admin"
    ) ||
    roleIds.some((id) => Number(id) === 0 || Number(id) === 1) ||
    user.username === "admin" ||
    user.username === "superadmin"
  )
}

/**
 * Strictly restricts Sales Rep Performance Analytics to Admin (roleId 1) and
 * Super Admin (roleId 0). Managers, Cashiers, and SalesReps are denied.
 */
function assertAdminOrSuperAdmin(ctx) {
  const user = ctx?.user
  if (!user) {
    throw new UnauthorizedError("Authentication required")
  }

  if (!isAdminOrSuperAdminUser(user)) {
    throw new ForbiddenError("Only Admin and Super Admin users can view sales representative performance")
  }
}

/**
 * Strictly restricts self-service "My Performance" endpoints to eligible Sales
 * Representatives (targets.view_own) and always derives repId from ctx.user.id.
 * Admins/Super Admins are directed to the team dashboard; Managers/Cashiers are denied.
 */
function assertEligibleSalesRepSelf(ctx) {
  const user = ctx?.user
  if (!user) {
    throw new UnauthorizedError("Authentication required")
  }

  if (isAdminOrSuperAdminUser(user)) {
    throw new ForbiddenError("Administrators should use the team Sales Rep Performance dashboard")
  }

  const permissions = Array.isArray(user.permissions) ? user.permissions : []
  const roles = Array.isArray(user.roles) ? user.roles : []
  const roleIds = Array.isArray(user.roleIds) ? user.roleIds : []
  const isSalesRep =
    roles.some((r) => Number(r.roleId) === 4 || r.roleName === "SalesRep") ||
    roleIds.some((id) => Number(id) === 4)

  const repId = Number(user.id)
  if (
    !isSalesRep ||
    !permissions.includes("targets.view_own") ||
    !Number.isInteger(repId) ||
    repId <= 0 ||
    !salesTargetRepo.isEligibleSalesRep(repId)
  ) {
    throw new ForbiddenError("You do not have permission to view personal sales rep performance")
  }

  return repId
}

/**
 * Computes a transparent 0-100 composite performance score and verdict badge
 * from four weighted operational pillars, dynamically normalizing weights when
 * optional pillars (e.g., target quota or inquiries) are not applicable.
 */
function computePerformanceScore({
  approvedRevenue = 0,
  targetAmount = 0,
  approvedOrders = 0,
  totalInquiries = 0,
  convertedInquiries = 0,
  settledCollections = 0,
  discountViolations = 0,
}) {
  const attainmentPct = targetAmount > 0 ? round1((approvedRevenue / targetAmount) * 100) : null
  const conversionRate = totalInquiries > 0 ? round1((convertedInquiries / totalInquiries) * 100) : null
  const collectionRate = approvedRevenue > 0 ? round1(Math.min(100, (settledCollections / approvedRevenue) * 100)) : null
  const activityCount = approvedOrders + totalInquiries
  const disciplineScore = activityCount > 0 ? Math.max(0, 100 - discountViolations * 15) : null

  const pillars = [
    {
      key: "quota",
      label: "Quota Attainment",
      weight: 45,
      score: attainmentPct !== null ? Math.min(100, Math.max(0, attainmentPct)) : null,
    },
    {
      key: "conversion",
      label: "Inquiry Conversion",
      weight: 25,
      score: conversionRate !== null ? Math.min(100, Math.max(0, conversionRate)) : null,
    },
    {
      key: "collection",
      label: "Collection Health",
      weight: 20,
      score: collectionRate !== null ? Math.min(100, Math.max(0, collectionRate)) : null,
    },
    {
      key: "discipline",
      label: "Discount Discipline",
      weight: 10,
      score: disciplineScore,
    },
  ]

  const activePillars = pillars.filter((p) => p.score !== null)
  const totalWeight = activePillars.reduce((sum, p) => sum + p.weight, 0)
  const score =
    totalWeight > 0
      ? Math.round(
          activePillars.reduce((sum, p) => sum + (p.score * p.weight) / totalWeight, 0)
        )
      : 0

  let verdict = "behind"
  let verdictLabel = "Behind"

  if (approvedRevenue === 0 && totalInquiries === 0 && targetAmount === 0) {
    verdict = "no_activity"
    verdictLabel = "No Activity"
  } else if ((attainmentPct !== null && attainmentPct >= 100) || (score >= 90 && approvedRevenue > 0)) {
    verdict = "exceeding"
    verdictLabel = "Exceeding"
  } else if (score >= 70) {
    verdict = "on_track"
    verdictLabel = "On Track"
  } else if (score >= 45) {
    verdict = "needs_attention"
    verdictLabel = "Needs Attention"
  }

  return {
    score,
    verdict,
    verdictLabel,
    attainmentPct: attainmentPct ?? 0,
    conversionRate: conversionRate ?? 0,
    collectionRate: collectionRate ?? 0,
    disciplineScore: disciplineScore ?? 100,
    pillars,
  }
}

/**
 * Builds a daily target map for [fromDate, toDate] from a rep's overlapping monthly
 * and annual SalesTargets (monthly takes precedence over annual on covered days).
 */
function buildDailyTargetMap(repId, fromDate, toDate, category = "all") {
  const overlapping = salesTargetRepo.getAllTargets({
    repId,
    fromDate,
    toDate,
    category: category === "all" ? undefined : category,
  })

  // Filter to monthly/annual targets (prefer exact category match, fallback to 'all')
  const relevant = overlapping.filter((t) => {
    if (t.PeriodType !== "monthly" && t.PeriodType !== "annually") return false
    if (category === "all") return t.Category === "all" || overlapping.every((x) => x.Category !== "all")
    return t.Category === category || t.Category === "all"
  })

  const dailyMap = new Map()
  const startMs = parseUtcDate(fromDate)
  const endMs = parseUtcDate(toDate)

  for (let ms = startMs; ms <= endMs; ms += 86400000) {
    const dateStr = formatUtcDate(ms)
    const covering = relevant.filter((t) => t.StartDate <= dateStr && t.EndDate >= dateStr)
    if (covering.length === 0) {
      dailyMap.set(dateStr, 0)
      continue
    }

    // Prefer monthly over annually, and exact category over 'all'
    covering.sort((a, b) => {
      const catRank = (t) => (category !== "all" && t.Category === category ? 0 : 1)
      const periodRank = (t) => (t.PeriodType === "monthly" ? 0 : 1)
      return catRank(a) - catRank(b) || periodRank(a) - periodRank(b) || b.TargetID - a.TargetID
    })

    const chosen = covering[0]
    const periodDays = calculateInclusiveDays(chosen.StartDate, chosen.EndDate)
    const dailyQuota = round2((Number(chosen.TargetAmount) || 0) / periodDays)
    dailyMap.set(dateStr, dailyQuota)
  }

  return dailyMap
}

function sumDailyTargetMap(dailyMap) {
  let total = 0
  for (const val of dailyMap.values()) total += val
  return round2(total)
}

function buildPreviousDateRange(fromDate, toDate) {
  const days = calculateInclusiveDays(fromDate, toDate)
  const prevEndMs = parseUtcDate(fromDate) - 86400000
  const prevStartMs = prevEndMs - (days - 1) * 86400000
  return {
    fromDate: formatUtcDate(prevStartMs),
    toDate: formatUtcDate(prevEndMs),
  }
}

function calcGrowthPct(current, previous) {
  const curr = Number(current) || 0
  const prev = Number(previous) || 0
  if (prev <= 0) return curr > 0 ? 100 : 0
  return round1(((curr - prev) / prev) * 100)
}

/**
 * Team leaderboard across all eligible sales reps for [fromDate, toDate].
 */
exports.getLeaderboard = (filters = {}, ctx) => {
  assertAdminOrSuperAdmin(ctx)
  const { fromDate, toDate } = normalizeDateRange(filters)
  const category = normalizeCategory(filters.category)

  const reps = salesTargetRepo.getEligibleSalesReps()
  const rows = reps.map((rep) => {
    const sales = salesRepPerformanceRepo.getRepSalesMetrics({ repId: rep.id, fromDate, toDate, category })
    const inquiries = salesRepPerformanceRepo.getRepInquiryMetrics({ repId: rep.id, fromDate, toDate, category })
    const deliveries = salesRepPerformanceRepo.getRepDeliveryMetrics({ repId: rep.id, fromDate, toDate, category })
    const violations = salesRepPerformanceRepo.getRepViolationMetrics({ repId: rep.id, fromDate, toDate })
    const dailyMap = buildDailyTargetMap(rep.id, fromDate, toDate, category)
    const targetAmount = sumDailyTargetMap(dailyMap)

    const scoring = computePerformanceScore({
      approvedRevenue: sales.approvedRevenue,
      targetAmount,
      approvedOrders: sales.approvedOrders,
      totalInquiries: inquiries.totalInquiries,
      convertedInquiries: inquiries.convertedInquiries,
      settledCollections: sales.settledCollections,
      discountViolations: violations.discountViolations,
    })

    const predictedRevenue = round2(sales.approvedRevenue + inquiries.pendingInquiryAmount)
    const predictedAttainmentPct =
      targetAmount > 0 ? round1((predictedRevenue / targetAmount) * 100) : 0
    const avgOrderValue = sales.approvedOrders > 0 ? round2(sales.approvedRevenue / sales.approvedOrders) : 0
    const avgDiscountPct = sales.grossRevenue > 0 ? round1((sales.totalDiscount / sales.grossRevenue) * 100) : 0

    return {
      repId: rep.id,
      username: rep.username,
      displayName: rep.displayName || rep.username,
      isActive: Number(rep.isActive) === 1,
      score: scoring.score,
      verdict: scoring.verdict,
      verdictLabel: scoring.verdictLabel,
      approvedRevenue: round2(sales.approvedRevenue),
      targetAmount,
      attainmentPct: scoring.attainmentPct,
      pendingInquiryAmount: round2(inquiries.pendingInquiryAmount),
      pendingInquiryCount: inquiries.pendingInquiryCount,
      predictedRevenue,
      predictedAttainmentPct,
      approvedOrders: sales.approvedOrders,
      completedOrders: sales.completedOrders,
      unitsSold: sales.unitsSold,
      avgOrderValue,
      totalInquiries: inquiries.totalInquiries,
      convertedInquiries: inquiries.convertedInquiries,
      conversionRate: scoring.conversionRate,
      settledCollections: round2(sales.settledCollections),
      outstandingReceivables: round2(sales.outstandingReceivables),
      collectionRate: scoring.collectionRate,
      avgDiscountPct,
      totalDiscount: round2(sales.totalDiscount),
      discountViolations: violations.discountViolations,
      totalViolations: violations.totalViolations,
      completedDeliveries: deliveries.completedDeliveries,
      pendingDeliveries: deliveries.pendingDeliveries,
    }
  })

  rows.sort((a, b) => b.approvedRevenue - a.approvedRevenue || b.score - a.score)

  const teamRevenue = round2(rows.reduce((s, r) => s + r.approvedRevenue, 0))
  const teamTarget = round2(rows.reduce((s, r) => s + r.targetAmount, 0))
  const teamPipeline = round2(rows.reduce((s, r) => s + r.pendingInquiryAmount, 0))
  const teamInquiries = rows.reduce((s, r) => s + r.totalInquiries, 0)
  const teamConverted = rows.reduce((s, r) => s + r.convertedInquiries, 0)
  const teamOrders = rows.reduce((s, r) => s + r.approvedOrders, 0)
  const teamSettled = round2(rows.reduce((s, r) => s + r.settledCollections, 0))

  const topPerformer = rows.length > 0 && rows[0].approvedRevenue > 0 ? rows[0] : null

  return {
    dateRange: { fromDate, toDate },
    category,
    summary: {
      activeRepCount: rows.length,
      teamRevenue,
      teamTarget,
      teamAttainmentPct: teamTarget > 0 ? round1((teamRevenue / teamTarget) * 100) : 0,
      teamPipeline,
      teamOrders,
      teamInquiries,
      teamConverted,
      teamConversionRate: teamInquiries > 0 ? round1((teamConverted / teamInquiries) * 100) : 0,
      teamCollectionRate: teamRevenue > 0 ? round1(Math.min(100, (teamSettled / teamRevenue) * 100)) : 0,
      topPerformer: topPerformer
        ? {
            repId: topPerformer.repId,
            displayName: topPerformer.displayName,
            approvedRevenue: topPerformer.approvedRevenue,
            attainmentPct: topPerformer.attainmentPct,
            score: topPerformer.score,
          }
        : null,
    },
    reps: rows,
  }
}

function buildRepScorecardInternal(normalizedRepId, filters = {}, ctx) {
  const rep = salesRepPerformanceRepo.getRepById(normalizedRepId)
  if (!rep) {
    throw new Error("Sales representative not found")
  }

  const { fromDate, toDate } = normalizeDateRange(filters)
  const category = normalizeCategory(filters.category)
  const interval = normalizeInterval(filters.interval)
  const prevRange = buildPreviousDateRange(fromDate, toDate)

  const sales = salesRepPerformanceRepo.getRepSalesMetrics({ repId: normalizedRepId, fromDate, toDate, category })
  const prevSales = salesRepPerformanceRepo.getRepSalesMetrics({
    repId: normalizedRepId,
    fromDate: prevRange.fromDate,
    toDate: prevRange.toDate,
    category,
  })
  const inquiries = salesRepPerformanceRepo.getRepInquiryMetrics({ repId: normalizedRepId, fromDate, toDate, category })
  const deliveries = salesRepPerformanceRepo.getRepDeliveryMetrics({ repId: normalizedRepId, fromDate, toDate, category })
  const violations = salesRepPerformanceRepo.getRepViolationMetrics({ repId: normalizedRepId, fromDate, toDate })

  const dailyMap = buildDailyTargetMap(normalizedRepId, fromDate, toDate, category)
  const targetAmount = sumDailyTargetMap(dailyMap)

  const scoring = computePerformanceScore({
    approvedRevenue: sales.approvedRevenue,
    targetAmount,
    approvedOrders: sales.approvedOrders,
    totalInquiries: inquiries.totalInquiries,
    convertedInquiries: inquiries.convertedInquiries,
    settledCollections: sales.settledCollections,
    discountViolations: violations.discountViolations,
  })

  const predictedRevenue = round2(sales.approvedRevenue + inquiries.pendingInquiryAmount)
  const predictedAttainmentPct =
    targetAmount > 0 ? round1((predictedRevenue / targetAmount) * 100) : 0
  const avgOrderValue = sales.approvedOrders > 0 ? round2(sales.approvedRevenue / sales.approvedOrders) : 0
  const avgDiscountPct = sales.grossRevenue > 0 ? round1((sales.totalDiscount / sales.grossRevenue) * 100) : 0

  // Trend series with target pace overlay per bucket
  const rawSeries = salesRepPerformanceRepo.getRepTimeSeries({
    repId: normalizedRepId,
    fromDate,
    toDate,
    interval,
    category,
  })

  const bucketTargets = new Map()
  for (const [dateStr, dailyQuota] of dailyMap.entries()) {
    let key = dateStr
    if (interval === "month") {
      key = dateStr.slice(0, 7)
    } else if (interval === "week") {
      const utc = new Date(parseUtcDate(dateStr))
      const day = utc.getUTCDay()
      const diff = day === 0 ? -6 : 1 - day
      key = formatUtcDate(parseUtcDate(dateStr) + diff * 86400000)
    }
    bucketTargets.set(key, round2((bucketTargets.get(key) || 0) + dailyQuota))
  }

  const seriesByKey = new Map(rawSeries.map((pt) => [pt.periodKey, pt]))
  const allBucketKeys = Array.from(new Set([...bucketTargets.keys(), ...seriesByKey.keys()])).sort()
  const timeSeries = allBucketKeys.map((periodKey) => {
    const pt = seriesByKey.get(periodKey)
    return {
      periodKey,
      actualRevenue: round2(pt?.actualRevenue || 0),
      tyreRevenue: round2(pt?.tyreRevenue || 0),
      batteryRevenue: round2(pt?.batteryRevenue || 0),
      pendingInquiryAmount: round2(pt?.pendingInquiryAmount || 0),
      targetPace: round2(bucketTargets.get(periodKey) || 0),
      orderCount: pt?.orderCount || 0,
      inquiryCount: pt?.inquiryCount || 0,
      unitsSold: pt?.unitsSold || 0,
    }
  })

  // Historical assigned quotas hydrated with actuals via salesTargetService
  const historicalQuotas = salesTargetService
    .getAllTargets({ repId: normalizedRepId, category: category === "all" ? undefined : category }, ctx)
    .slice(0, 12)
    .map((t) => ({
      targetId: t.TargetID,
      periodType: t.PeriodType,
      category: t.Category,
      startDate: t.StartDate,
      endDate: t.EndDate,
      targetAmount: t.TargetAmount,
      actualAmount: t.ActualAmount,
      amountPercentage: t.AmountPercentage,
      status: t.Status,
      isAchieved: t.IsAchieved === 1,
    }))

  return {
    rep: {
      repId: rep.id,
      username: rep.username,
      displayName: rep.displayName || rep.username,
      isActive: Number(rep.isActive) === 1,
    },
    dateRange: { fromDate, toDate },
    previousDateRange: prevRange,
    category,
    interval,
    scoring,
    kpis: {
      approvedRevenue: round2(sales.approvedRevenue),
      previousRevenue: round2(prevSales.approvedRevenue),
      revenueGrowthPct: calcGrowthPct(sales.approvedRevenue, prevSales.approvedRevenue),
      targetAmount,
      attainmentPct: scoring.attainmentPct,
      pendingInquiryAmount: round2(inquiries.pendingInquiryAmount),
      pendingInquiryCount: inquiries.pendingInquiryCount,
      predictedRevenue,
      predictedAttainmentPct,
      approvedOrders: sales.approvedOrders,
      completedOrders: sales.completedOrders,
      draftOrders: sales.draftOrders,
      unitsSold: sales.unitsSold,
      avgOrderValue,
      totalInquiries: inquiries.totalInquiries,
      convertedInquiries: inquiries.convertedInquiries,
      completedInquiries: inquiries.completedInquiries,
      conversionRate: scoring.conversionRate,
      settledCollections: round2(sales.settledCollections),
      outstandingReceivables: round2(sales.outstandingReceivables),
      pendingChequeAmount: round2(sales.pendingChequeAmount),
      collectionRate: scoring.collectionRate,
      grossRevenue: round2(sales.grossRevenue),
      totalDiscount: round2(sales.totalDiscount),
      avgDiscountPct,
      totalViolations: violations.totalViolations,
      discountViolations: violations.discountViolations,
      pendingViolations: violations.pendingViolations,
      avgDiscountExcess: round1(violations.avgDiscountExcess),
      totalDeliveries: deliveries.totalDeliveries,
      completedDeliveries: deliveries.completedDeliveries,
      pendingDeliveries: deliveries.pendingDeliveries,
      deliveredUnits: deliveries.deliveredUnits,
    },
    categorySplit: {
      tyreRevenue: round2(sales.tyreRevenue),
      batteryRevenue: round2(sales.batteryRevenue),
      tyreUnits: sales.tyreUnits,
      batteryUnits: sales.batteryUnits,
    },
    paymentSplit: {
      cash: round2(sales.cashCollected),
      bankTransfer: round2(sales.bankCollected),
      chequeCleared: round2(sales.chequeCollected),
      chequePending: round2(sales.pendingChequeAmount),
    },
    timeSeries,
    historicalQuotas,
  }
}

/**
 * Full individual sales rep scorecard (Admin & Super Admin only).
 */
exports.getRepScorecard = (repId, filters = {}, ctx) => {
  assertAdminOrSuperAdmin(ctx)
  const normalizedRepId = normalizeRepId(repId)
  return buildRepScorecardInternal(normalizedRepId, filters || {}, ctx)
}

/**
 * Self-service individual scorecard for the logged-in sales representative.
 * Always derives repId from ctx.user.id (ignores any client-supplied repId).
 */
exports.getMyScorecard = (filters = {}, ctx) => {
  const repId = assertEligibleSalesRepSelf(ctx)
  return buildRepScorecardInternal(repId, filters || {}, ctx)
}

function buildRepCalendarInternal(normalizedRepId, options = {}) {
  const rep = salesRepPerformanceRepo.getRepById(normalizedRepId)
  if (!rep) {
    throw new Error("Sales representative not found")
  }

  const now = new Date()
  const year = Number.isInteger(Number(options.year)) && Number(options.year) >= 2000
    ? Number(options.year)
    : now.getFullYear()
  const month = Number.isInteger(Number(options.month)) && Number(options.month) >= 1 && Number(options.month) <= 12
    ? Number(options.month)
    : now.getMonth() + 1
  const category = normalizeCategory(options.category)

  const monthStr = String(month).padStart(2, "0")
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const fromDate = `${year}-${monthStr}-01`
  const toDate = `${year}-${monthStr}-${String(daysInMonth).padStart(2, "0")}`
  const today = formatLocalDate(now)

  const activityByDate = salesRepPerformanceRepo.getRepCalendarDays({
    repId: normalizedRepId,
    fromDate,
    toDate,
    category,
  })
  const dailyTargetMap = buildDailyTargetMap(normalizedRepId, fromDate, toDate, category)

  const days = []
  let activeSellingDays = 0
  let quotaMetDays = 0
  let bestDay = null
  let currentStreak = 0
  let longestStreak = 0
  let runningStreak = 0

  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dateStr = `${year}-${monthStr}-${String(dayNum).padStart(2, "0")}`
    const act = activityByDate.get(dateStr) || {
      orderCount: 0,
      approvedRevenue: 0,
      unitsSold: 0,
      inquiryCount: 0,
      pendingInquiryAmount: 0,
      completedDeliveries: 0,
    }
    const dailyTarget = round2(dailyTargetMap.get(dateStr) || 0)
    const approvedRevenue = round2(act.approvedRevenue)
    const isFuture = dateStr > today

    let heatLevel = "none"
    if (isFuture) {
      heatLevel = "future"
    } else if (approvedRevenue > 0 && dailyTarget > 0 && approvedRevenue >= dailyTarget) {
      heatLevel = "quota_met"
    } else if (approvedRevenue > 0) {
      heatLevel = "sales"
    } else if (act.inquiryCount > 0 || act.completedDeliveries > 0) {
      heatLevel = "inquiries"
    }

    if (!isFuture) {
      if (approvedRevenue > 0) {
        activeSellingDays += 1
        runningStreak += 1
        if (runningStreak > longestStreak) longestStreak = runningStreak
      } else {
        runningStreak = 0
      }

      if (heatLevel === "quota_met") {
        quotaMetDays += 1
      }

      if (approvedRevenue > 0 && (!bestDay || approvedRevenue > bestDay.approvedRevenue)) {
        bestDay = {
          date: dateStr,
          approvedRevenue,
          orderCount: act.orderCount,
        }
      }

      if (dateStr <= today) {
        currentStreak = runningStreak
      }
    }

    days.push({
      date: dateStr,
      dayOfMonth: dayNum,
      dayOfWeek: new Date(Date.UTC(year, month - 1, dayNum)).getUTCDay(),
      heatLevel,
      dailyTarget,
      approvedRevenue,
      orderCount: act.orderCount,
      unitsSold: act.unitsSold,
      inquiryCount: act.inquiryCount,
      pendingInquiryAmount: round2(act.pendingInquiryAmount),
      completedDeliveries: act.completedDeliveries,
    })
  }

  return {
    repId: normalizedRepId,
    year,
    month,
    category,
    fromDate,
    toDate,
    summary: {
      activeSellingDays,
      quotaMetDays,
      bestDay,
      currentStreak,
      longestStreak,
    },
    days,
  }
}

/**
 * Interactive monthly performance calendar heatmap and streak summary (Admin & Super Admin only).
 */
exports.getRepCalendar = (repId, options = {}, ctx) => {
  assertAdminOrSuperAdmin(ctx)
  const normalizedRepId = normalizeRepId(repId)
  return buildRepCalendarInternal(normalizedRepId, options || {})
}

/**
 * Self-service monthly performance calendar for the logged-in sales representative.
 */
exports.getMyCalendar = (options = {}, ctx) => {
  const repId = assertEligibleSalesRepSelf(ctx)
  return buildRepCalendarInternal(repId, options || {})
}

function buildRepDayActivityInternal(normalizedRepId, options = {}) {
  const date = validateDateStr(options.date, "date")
  const category = normalizeCategory(options.category)

  const activity = salesRepPerformanceRepo.getRepDayActivity({
    repId: normalizedRepId,
    date,
    category,
  })

  return {
    repId: normalizedRepId,
    date,
    category,
    ...activity,
  }
}

/**
 * Single-day activity inspector for a clicked calendar cell (Admin & Super Admin only).
 */
exports.getRepDayActivity = (repId, options = {}, ctx) => {
  assertAdminOrSuperAdmin(ctx)
  const normalizedRepId = normalizeRepId(repId)
  return buildRepDayActivityInternal(normalizedRepId, options || {})
}

/**
 * Self-service single-day activity inspector for the logged-in sales representative.
 */
exports.getMyDayActivity = (options = {}, ctx) => {
  const repId = assertEligibleSalesRepSelf(ctx)
  return buildRepDayActivityInternal(repId, options || {})
}

function buildRepDrilldownInternal(normalizedRepId, filters = {}) {
  const rep = salesRepPerformanceRepo.getRepById(normalizedRepId)
  if (!rep) {
    throw new Error("Sales representative not found")
  }

  const { fromDate, toDate } = normalizeDateRange(filters)
  const category = normalizeCategory(filters.category)

  return {
    repId: normalizedRepId,
    dateRange: { fromDate, toDate },
    category,
    topCustomers: salesRepPerformanceRepo.getRepTopCustomers({
      repId: normalizedRepId,
      fromDate,
      toDate,
      category,
    }),
    recentOrders: salesRepPerformanceRepo.getRepRecentOrders({
      repId: normalizedRepId,
      fromDate,
      toDate,
      category,
    }),
    recentInquiries: salesRepPerformanceRepo.getRepRecentInquiries({
      repId: normalizedRepId,
      fromDate,
      toDate,
      category,
    }),
    policyDeviations: salesRepPerformanceRepo.getRepPolicyDeviations({
      repId: normalizedRepId,
      fromDate,
      toDate,
    }),
  }
}

/**
 * Drill-down datasets (Admin & Super Admin only).
 */
exports.getRepDrilldown = (repId, filters = {}, ctx) => {
  assertAdminOrSuperAdmin(ctx)
  const normalizedRepId = normalizeRepId(repId)
  return buildRepDrilldownInternal(normalizedRepId, filters || {})
}

/**
 * Self-service drill-down datasets for the logged-in sales representative.
 */
exports.getMyDrilldown = (filters = {}, ctx) => {
  const repId = assertEligibleSalesRepSelf(ctx)
  return buildRepDrilldownInternal(repId, filters || {})
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return ""
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Generates CSV content and filename for the Sales Rep Performance Leaderboard
 * (strictly Admin & Super Admin only).
 */
exports.exportLeaderboardToCsv = (filters = {}, ctx) => {
  const board = exports.getLeaderboard(filters, ctx)
  const headers = [
    "Rank",
    "Representative",
    "Username",
    "Score",
    "Verdict",
    "Approved Revenue (LKR)",
    "Target Quota (LKR)",
    "Attainment %",
    "Open Inquiry Pipeline (LKR)",
    "Projected Revenue (LKR)",
    "Approved Orders",
    "Units Sold",
    "Avg Order Value (LKR)",
    "Total Inquiries",
    "Converted Inquiries",
    "Conversion %",
    "Settled Collections (LKR)",
    "Outstanding Receivables (LKR)",
    "Collection %",
    "Avg Discount %",
    "Discount Violations",
    "Completed Deliveries",
    "Pending Deliveries",
  ]

  const lines = [headers.map(escapeCsvCell).join(",")]
  board.reps.forEach((rep, idx) => {
    lines.push(
      [
        idx + 1,
        rep.displayName,
        rep.username,
        rep.score,
        rep.verdictLabel,
        rep.approvedRevenue.toFixed(2),
        rep.targetAmount.toFixed(2),
        rep.attainmentPct,
        rep.pendingInquiryAmount.toFixed(2),
        rep.predictedRevenue.toFixed(2),
        rep.approvedOrders,
        rep.unitsSold,
        rep.avgOrderValue.toFixed(2),
        rep.totalInquiries,
        rep.convertedInquiries,
        rep.conversionRate,
        rep.settledCollections.toFixed(2),
        rep.outstandingReceivables.toFixed(2),
        rep.collectionRate,
        rep.avgDiscountPct,
        rep.discountViolations,
        rep.completedDeliveries,
        rep.pendingDeliveries,
      ]
        .map(escapeCsvCell)
        .join(",")
    )
  })

  const scopeSuffix = board.category !== "all" ? `-${board.category}` : ""
  const filename = `sales-rep-performance-${board.dateRange.fromDate}-to-${board.dateRange.toDate}${scopeSuffix}.csv`

  return {
    csvContent: lines.join("\r\n"),
    filename,
    rowCount: board.reps.length,
  }
}

exports.assertAdminOrSuperAdmin = assertAdminOrSuperAdmin
exports.assertEligibleSalesRepSelf = assertEligibleSalesRepSelf
exports.computePerformanceScore = computePerformanceScore
