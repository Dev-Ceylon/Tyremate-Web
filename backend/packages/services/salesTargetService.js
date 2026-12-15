const salesTargetRepo = require("../repositories/salesTargetRepository")
const { ForbiddenError, UnauthorizedError } = require("../errors/appErrors")

const PERIOD_TYPES = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
  ANNUALLY: "annually",
}

const ASSIGNABLE_PERIOD_TYPES = {
  MONTHLY: "monthly",
  ANNUALLY: "annually",
}

const CATEGORIES = {
  ALL: "all",
  TYRE: "tyre",
  BATTERY: "battery",
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

/**
 * Calculates the inclusive number of calendar days between two YYYY-MM-DD dates (DST-safe).
 */
function calculatePeriodDays(startDate, endDate) {
  if (!startDate || !endDate) return 1
  const [sy, sm, sd] = String(startDate).split("-").map(Number)
  const [ey, em, ed] = String(endDate).split("-").map(Number)
  const startUtc = Date.UTC(sy, sm - 1, sd)
  const endUtc = Date.UTC(ey, em - 1, ed)
  if (Number.isNaN(startUtc) || Number.isNaN(endUtc) || endUtc < startUtc) return 1
  return Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24)) + 1
}

/**
 * Equally divides a monthly or annual target into daily and weekly quotas
 * based on the total inclusive calendar days in the target period.
 */
function computeDerivedBreakdown(target) {
  const totalDays = calculatePeriodDays(target.StartDate, target.EndDate)
  const targetAmount = Number(target.TargetAmount) || 0
  const targetQty = Number(target.TargetQty) || 0
  const weeklyDays = Math.min(7, totalDays)

  return {
    periodDays: totalDays,
    dailyAmount: round2(targetAmount / totalDays),
    weeklyAmount: round2((targetAmount / totalDays) * weeklyDays),
    dailyQty: targetQty > 0 ? round2(targetQty / totalDays) : 0,
    weeklyQty: targetQty > 0 ? round2((targetQty / totalDays) * weeklyDays) : 0,
  }
}

/**
 * Formats a Date object to YYYY-MM-DD in local time.
 */
function formatLocalDate(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/**
 * Parses YYYY-MM-DD string into a local Date object.
 */
function parseLocalDate(str) {
  if (!str || typeof str !== "string") return new Date()
  const [y, m, d] = str.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/**
 * Resolves standard start and end dates for a period type based on a reference date.
 */
function resolvePeriodDates(periodType, referenceDateStr) {
  const refDate = referenceDateStr ? parseLocalDate(referenceDateStr) : new Date()

  switch (periodType) {
    case PERIOD_TYPES.DAILY: {
      const dateStr = formatLocalDate(refDate)
      return { startDate: dateStr, endDate: dateStr }
    }

    case PERIOD_TYPES.WEEKLY: {
      // Monday to Sunday (standard ISO business week)
      const day = refDate.getDay() // 0 = Sun, 1 = Mon, ..., 6 = Sat
      const diffToMonday = day === 0 ? -6 : 1 - day
      const diffToSunday = day === 0 ? 0 : 7 - day

      const monday = new Date(refDate)
      monday.setDate(refDate.getDate() + diffToMonday)

      const sunday = new Date(refDate)
      sunday.setDate(refDate.getDate() + diffToSunday)

      return {
        startDate: formatLocalDate(monday),
        endDate: formatLocalDate(sunday),
      }
    }

    case PERIOD_TYPES.MONTHLY: {
      const year = refDate.getFullYear()
      const month = refDate.getMonth()
      const firstDay = new Date(year, month, 1)
      const lastDay = new Date(year, month + 1, 0)
      return {
        startDate: formatLocalDate(firstDay),
        endDate: formatLocalDate(lastDay),
      }
    }

    case PERIOD_TYPES.ANNUALLY: {
      const year = refDate.getFullYear()
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
      }
    }

    default:
      throw new Error(`Unsupported period type: ${periodType}`)
  }
}

/**
 * Checks if a user has an administrator or super administrator role.
 * Admins and Super Admins only assign targets and do not receive them.
 */
function isAdministrator(user) {
  if (!user) return false
  const roles = user.roles || []
  const roleIds = user.roleIds || []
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
 * Checks if a user has admin/management permission for sales targets.
 */
function canManageTargets(user) {
  if (!user || !user.permissions) return false
  if (user.permissions.includes("god")) return true
  return user.permissions.includes("targets.manage")
}

/**
 * Checks if a user has permission to view their own sales targets.
 * Excludes administrators, as administrators do not receive targets.
 */
function canViewOwnTargets(user) {
  if (!user || !user.permissions) return false
  if (isAdministrator(user)) return false
  if (user.permissions.includes("targets.view_own")) return true
  return Boolean(user.roles && user.roles.some((r) => Number(r.roleId) === 4 || r.roleName === "SalesRep"))
}

/**
 * Shifts a YYYY-MM-DD date string by `deltaDays` (DST-safe via UTC).
 */
function addDaysToDateStr(dateStr, deltaDays) {
  const [y, m, d] = String(dateStr).split("-").map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays))
  const year = utc.getUTCFullYear()
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0")
  const day = String(utc.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function getActualsCached(cache, repId, startDate, endDate, category = "all") {
  const key = `${repId}|${startDate}|${endDate}|${category}`
  if (cache && cache.actuals.has(key)) {
    return cache.actuals.get(key)
  }
  const result = salesTargetRepo.getActualSalesForRep({ repId, startDate, endDate, category })
  if (cache) {
    cache.actuals.set(key, result)
  }
  return result
}

function getPipelineCached(cache, repId, startDate, endDate, category = "all") {
  const key = `${repId}|${startDate}|${endDate}|${category}`
  if (cache && cache.pipeline && cache.pipeline.has(key)) {
    return cache.pipeline.get(key)
  }
  const result = salesTargetRepo.getPendingInquiryPipelineForRep({ repId, startDate, endDate, category })
  if (cache && cache.pipeline) {
    cache.pipeline.set(key, result)
  }
  return result
}

function createHydrationCache() {
  return {
    actuals: new Map(),
    pipeline: new Map(),
    carryByTargetId: new Map(),
  }
}

/**
 * Computes unachieved revenue & quantity shortfall carried forward from prior ended
 * targets of the same (SalesRepID, PeriodType, Category) chain.
 * If an immediate preceding period has not ended yet (EndDate >= today), carry-forward
 * is 0 so unfinished shortfalls are not prematurely rolled over or double-counted.
 */
function computeAssignedCarryForward(target, today, cache = null) {
  if (!target || target.IsDerived) {
    return { carryForwardAmount: 0, carryForwardQty: 0 }
  }

  const cacheKey = `${target.TargetID}|${today}`
  if (cache && cache.carryByTargetId.has(cacheKey)) {
    return cache.carryByTargetId.get(cacheKey)
  }

  const priorTargets = salesTargetRepo.getPriorTargetsForChain({
    repId: target.SalesRepID,
    periodType: target.PeriodType,
    category: target.Category || "all",
    beforeDate: target.StartDate,
  })

  if (priorTargets.length === 0 || priorTargets.some((prev) => prev.EndDate >= today)) {
    const empty = { carryForwardAmount: 0, carryForwardQty: 0 }
    if (cache) cache.carryByTargetId.set(cacheKey, empty)
    return empty
  }

  let carryAmount = 0
  let carryQty = 0

  for (const prev of priorTargets) {
    const baseAmt = Number(prev.TargetAmount) || 0
    const baseQty = Number(prev.TargetQty) || 0
    const effectiveAmt = round2(baseAmt + carryAmount)
    const effectiveQty = round2(baseQty + carryQty)

    const actuals = getActualsCached(
      cache,
      prev.SalesRepID,
      prev.StartDate,
      prev.EndDate,
      prev.Category || "all"
    )
    const achievedAmt = round2(actuals.actualAmount)
    const achievedQty = Number(actuals.actualQty) || 0

    carryAmount = Math.max(0, round2(effectiveAmt - achievedAmt))
    carryQty = effectiveQty > 0 ? Math.max(0, round2(effectiveQty - achievedQty)) : 0
  }

  const result = { carryForwardAmount: carryAmount, carryForwardQty: carryQty }
  if (cache) cache.carryByTargetId.set(cacheKey, result)
  return result
}

/**
 * Hydrates a target record with live actual sales, carry-forward shortfall, and progress metrics.
 */
function hydrateTargetProgress(target, referenceDate = null, cache = null) {
  if (!target) return null

  const today = referenceDate || formatLocalDate(new Date())
  const isDerived = Boolean(target.IsDerived)

  const baseTargetAmount =
    target.BaseTargetAmount !== undefined ? Number(target.BaseTargetAmount) || 0 : Number(target.TargetAmount) || 0
  const baseTargetQty =
    target.BaseTargetQty !== undefined ? Number(target.BaseTargetQty) || 0 : Number(target.TargetQty) || 0

  let carryForwardAmount = 0
  let carryForwardQty = 0

  if (isDerived) {
    carryForwardAmount = Number(target.CarryForwardAmount) || 0
    carryForwardQty = Number(target.CarryForwardQty) || 0
  } else {
    const carry = computeAssignedCarryForward(target, today, cache)
    carryForwardAmount = carry.carryForwardAmount
    carryForwardQty = carry.carryForwardQty
  }

  const targetAmount = isDerived
    ? round2(Number(target.TargetAmount) || 0)
    : round2(baseTargetAmount + carryForwardAmount)
  const targetQty = isDerived
    ? round2(Number(target.TargetQty) || 0)
    : round2(baseTargetQty + carryForwardQty)

  const actuals = getActualsCached(
    cache,
    target.SalesRepID,
    target.StartDate,
    target.EndDate,
    target.Category || "all"
  )
  const pipeline = getPipelineCached(
    cache,
    target.SalesRepID,
    target.StartDate,
    target.EndDate,
    target.Category || "all"
  )

  const achievedAmount = round2(actuals.actualAmount)
  const achievedQty = Number(actuals.actualQty) || 0

  const pendingInquiryCount = Number(pipeline.pendingInquiryCount) || 0
  const pendingInquiryAmount = round2(pipeline.pendingInquiryAmount)
  const pendingInquiryQty = Number(pipeline.pendingInquiryQty) || 0
  const predictedAmount = round2(achievedAmount + pendingInquiryAmount)
  const predictedQty = achievedQty + pendingInquiryQty
  const predictedPercentage = targetAmount > 0
    ? Math.min(100, Math.round((predictedAmount / targetAmount) * 1000) / 10)
    : 100
  const predictedRemainingAmount = Math.max(0, round2(targetAmount - predictedAmount))

  const remainingAmount = Math.max(0, round2(targetAmount - achievedAmount))
  const remainingQty = Math.max(0, round2(targetQty - achievedQty))

  const amountPercentage = targetAmount > 0
    ? Math.min(100, Math.round((achievedAmount / targetAmount) * 1000) / 10)
    : 100

  const qtyPercentage = targetQty > 0
    ? Math.min(100, Math.round((achievedQty / targetQty) * 1000) / 10)
    : 100

  const isAchieved = (targetAmount <= 0 || achievedAmount >= targetAmount) &&
                     (targetQty <= 0 || achievedQty >= targetQty)

  let status = "in_progress"
  if (isAchieved) {
    status = "achieved"
  } else if (today > target.EndDate) {
    status = "missed"
  }

  // Calculate days remaining in period
  const endD = parseLocalDate(target.EndDate)
  const todayD = parseLocalDate(today)
  const diffTime = endD.getTime() - todayD.getTime()
  const daysRemaining = Math.max(0, Math.ceil(diffTime / (1000 * 60 * 60 * 24)))

  // Derived breakdown divides the effective target (base + carry-forward) equally across the period
  const breakdown = isDerived
    ? null
    : computeDerivedBreakdown({
        StartDate: target.StartDate,
        EndDate: target.EndDate,
        TargetAmount: targetAmount,
        TargetQty: targetQty,
      })

  return {
    ...target,
    BaseTargetAmount: baseTargetAmount,
    BaseTargetQty: baseTargetQty,
    CarryForwardAmount: carryForwardAmount,
    CarryForwardQty: carryForwardQty,
    TargetAmount: targetAmount,
    TargetQty: targetQty,
    ActualAmount: achievedAmount,
    ActualQty: achievedQty,
    RemainingAmount: remainingAmount,
    RemainingQty: remainingQty,
    OrderCount: actuals.orderCount,
    AmountPercentage: amountPercentage,
    QtyPercentage: qtyPercentage,
    PendingInquiryCount: pendingInquiryCount,
    PendingInquiryAmount: pendingInquiryAmount,
    PendingInquiryQty: pendingInquiryQty,
    PredictedAmount: predictedAmount,
    PredictedQty: predictedQty,
    PredictedPercentage: predictedPercentage,
    PredictedRemainingAmount: predictedRemainingAmount,
    IsAchieved: isAchieved ? 1 : 0,
    Status: status,
    DaysRemaining: daysRemaining,
    PeriodDays: breakdown ? breakdown.periodDays : calculatePeriodDays(target.StartDate, target.EndDate),
    DerivedWeeklyAmount: breakdown ? breakdown.weeklyAmount : undefined,
    DerivedWeeklyQty: breakdown ? breakdown.weeklyQty : undefined,
    DerivedDailyAmount: breakdown ? breakdown.dailyAmount : undefined,
    DerivedDailyQty: breakdown ? breakdown.dailyQty : undefined,
    IsDerived: isDerived,
    DerivedFromTargetID: target.DerivedFromTargetID || null,
    DerivedFromPeriodType: target.DerivedFromPeriodType || null,
  }
}

/**
 * Builds a virtual daily or weekly target equally divided from an active monthly or annual target,
 * carrying forward any unachieved cumulative shortfall from earlier elapsed days/weeks within
 * the source period, and hydrated with live actual sales for today or the current ISO week.
 */
function buildDerivedTarget(sourceTarget, periodType, referenceDate = null, cache = null) {
  if (!sourceTarget) return null
  const breakdown = computeDerivedBreakdown(sourceTarget)
  const { startDate, endDate } = resolvePeriodDates(periodType, referenceDate)
  const isWeekly = periodType === PERIOD_TYPES.WEEKLY

  const baseAmount = isWeekly ? breakdown.weeklyAmount : breakdown.dailyAmount
  const baseQty = isWeekly ? breakdown.weeklyQty : breakdown.dailyQty

  let carryForwardAmount = 0
  let carryForwardQty = 0

  if (startDate > sourceTarget.StartDate) {
    const priorStart = sourceTarget.StartDate
    const rawPriorEnd = addDaysToDateStr(startDate, -1)
    const priorEnd = rawPriorEnd > sourceTarget.EndDate ? sourceTarget.EndDate : rawPriorEnd

    if (priorStart <= priorEnd) {
      const elapsedDays = calculatePeriodDays(priorStart, priorEnd)
      const periodDays = breakdown.periodDays
      const expectedPriorAmount = round2((sourceTarget.TargetAmount / periodDays) * elapsedDays)
      const expectedPriorQty =
        sourceTarget.TargetQty > 0 ? round2((sourceTarget.TargetQty / periodDays) * elapsedDays) : 0

      const priorActuals = getActualsCached(
        cache,
        sourceTarget.SalesRepID,
        priorStart,
        priorEnd,
        sourceTarget.Category || "all"
      )
      const priorActualAmount = round2(priorActuals.actualAmount)
      const priorActualQty = Number(priorActuals.actualQty) || 0

      const rawCarryAmount = Math.max(0, round2(expectedPriorAmount - priorActualAmount))
      const maxCarryAmount = Math.max(0, round2(sourceTarget.TargetAmount - priorActualAmount - baseAmount))
      carryForwardAmount = Math.min(rawCarryAmount, maxCarryAmount)

      if (expectedPriorQty > 0) {
        const rawCarryQty = Math.max(0, round2(expectedPriorQty - priorActualQty))
        const maxCarryQty = Math.max(0, round2(sourceTarget.TargetQty - priorActualQty - baseQty))
        carryForwardQty = Math.min(rawCarryQty, maxCarryQty)
      }
    }
  }

  const effectiveAmount = round2(baseAmount + carryForwardAmount)
  const effectiveQty = round2(baseQty + carryForwardQty)

  return hydrateTargetProgress(
    {
      ...sourceTarget,
      PeriodType: periodType,
      StartDate: startDate,
      EndDate: endDate,
      BaseTargetAmount: baseAmount,
      BaseTargetQty: baseQty,
      CarryForwardAmount: carryForwardAmount,
      CarryForwardQty: carryForwardQty,
      TargetAmount: effectiveAmount,
      TargetQty: effectiveQty,
      IsDerived: true,
      DerivedFromTargetID: sourceTarget.TargetID,
      DerivedFromPeriodType: sourceTarget.PeriodType,
    },
    referenceDate,
    cache
  )
}

/**
 * Retrieves sales targets matching filters, strictly enforcing RBAC data isolation.
 */
exports.getAllTargets = (filterOrCtx = {}, maybeCtx = {}) => {
  let filter = {}
  let ctx = maybeCtx
  if (filterOrCtx && typeof filterOrCtx === "object" && (filterOrCtx.user !== undefined || filterOrCtx.changedBy !== undefined)) {
    ctx = filterOrCtx
    filter = {}
  } else if (filterOrCtx && typeof filterOrCtx === "object") {
    filter = filterOrCtx
  }

  const user = ctx.user
  if (!user) {
    throw new UnauthorizedError("Unauthorized")
  }

  const queryFilter = { ...filter }

  if (!canManageTargets(user)) {
    if (!canViewOwnTargets(user)) {
      throw new ForbiddenError("You do not have permission to view sales targets")
    }
    // Strict isolation: non-admin can ONLY view their own targets
    queryFilter.repId = user.id
  }

  const targets = salesTargetRepo.getAllTargets(queryFilter)
  const cache = createHydrationCache()
  return targets.map((t) => hydrateTargetProgress(t, null, cache))
}

/**
 * Retrieves a single sales target by ID, enforcing ownership check for sales reps.
 */
exports.getTargetById = (id, ctx = {}) => {
  const user = ctx.user
  if (!user) {
    throw new UnauthorizedError("Unauthorized")
  }

  const target = salesTargetRepo.getTargetById(Number(id))
  if (!target) {
    throw new Error("Sales target not found")
  }

  if (!canManageTargets(user)) {
    if (!canViewOwnTargets(user) || Number(target.SalesRepID) !== Number(user.id)) {
      throw new ForbiddenError("You are only authorized to view your own sales targets")
    }
  }

  return hydrateTargetProgress(target)
}

/**
 * Retrieves all active targets for the logged-in representative.
 */
exports.getMyActiveTargets = (referenceDateOrCtx = null, maybeCtx = {}) => {
  let referenceDate = null
  let ctx = maybeCtx
  if (referenceDateOrCtx && typeof referenceDateOrCtx === "object" && (referenceDateOrCtx.user !== undefined || referenceDateOrCtx.changedBy !== undefined)) {
    ctx = referenceDateOrCtx
    referenceDate = null
  } else if (typeof referenceDateOrCtx === "string") {
    referenceDate = referenceDateOrCtx
  }

  const user = ctx.user
  if (!user || !user.id) {
    throw new UnauthorizedError("Unauthorized")
  }

  if (!canViewOwnTargets(user)) {
    throw new ForbiddenError("You do not have permission to view sales targets")
  }

  const repId = Number(user.id)
  const cache = createHydrationCache()
  const activeTargets = salesTargetRepo.getActiveTargetsForRep(repId, referenceDate)
  const hydrated = activeTargets.map((t) => hydrateTargetProgress(t, referenceDate, cache))

  const monthly = hydrated.find((t) => t.PeriodType === PERIOD_TYPES.MONTHLY && t.Category === "all") ||
                  hydrated.find((t) => t.PeriodType === PERIOD_TYPES.MONTHLY) || null

  const annually = hydrated.find((t) => t.PeriodType === PERIOD_TYPES.ANNUALLY && t.Category === "all") ||
                   hydrated.find((t) => t.PeriodType === PERIOD_TYPES.ANNUALLY) || null

  // Equally divide the active monthly target (preferred) or annual target into daily and weekly quotas,
  // carrying forward any unachieved cumulative shortfall from prior elapsed days/weeks.
  const derivationSource = monthly || annually
  const daily = derivationSource
    ? buildDerivedTarget(derivationSource, PERIOD_TYPES.DAILY, referenceDate, cache)
    : null
  const weekly = derivationSource
    ? buildDerivedTarget(derivationSource, PERIOD_TYPES.WEEKLY, referenceDate, cache)
    : null

  return {
    daily,
    weekly,
    monthly,
    annually,
    allActive: hydrated,
  }
}

/**
 * Creates a new sales target (Admin / Manager only).
 */
exports.createTarget = (payload = {}, ctx = {}) => {
  const user = ctx.user
  if (!canManageTargets(user)) {
    throw new ForbiddenError("You do not have permission to create sales targets (targets.manage)")
  }

  const repId = Number(payload.SalesRepID)
  if (!Number.isInteger(repId) || repId <= 0) {
    throw new Error("A valid Sales Representative must be selected")
  }

  if (!salesTargetRepo.isEligibleSalesRep(repId)) {
    throw new Error("Cannot assign target: The selected user is not an eligible sales representative (administrators do not receive targets)")
  }

  const periodType = (payload.PeriodType || "").toLowerCase()
  if (!Object.values(ASSIGNABLE_PERIOD_TYPES).includes(periodType)) {
    throw new Error(
      "Only 'monthly' and 'annually' targets can be assigned. Weekly and daily targets are automatically divided equally."
    )
  }

  let startDate = payload.StartDate
  let endDate = payload.EndDate

  // If start/end dates are not explicitly passed, automatically resolve them based on the period type
  if (!startDate || !endDate) {
    const resolved = resolvePeriodDates(periodType, payload.ReferenceDate)
    startDate = startDate || resolved.startDate
    endDate = endDate || resolved.endDate
  }

  if (startDate > endDate) {
    throw new Error("StartDate cannot be after EndDate")
  }

  const category = (payload.Category || "all").toLowerCase()
  if (!Object.values(CATEGORIES).includes(category)) {
    throw new Error(`Category must be one of: ${Object.values(CATEGORIES).join(", ")}`)
  }

  const targetAmount = Number(payload.TargetAmount) || 0
  const targetQty = Number(payload.TargetQty) || 0

  if (targetAmount < 0 || targetQty < 0) {
    throw new Error("Target amount and quantity must be non-negative numbers")
  }

  if (targetAmount === 0 && targetQty === 0) {
    throw new Error("At least a target revenue amount or target quantity must be specified")
  }

  // Prevent duplicate target for the same rep, period, and start date
  const duplicate = salesTargetRepo.findDuplicateTarget(repId, periodType, startDate, category)
  if (duplicate) {
    throw new Error(`A ${periodType} target for this representative (${category}) already exists starting on ${startDate}`)
  }

  const created = salesTargetRepo.createTarget({
    SalesRepID: repId,
    PeriodType: periodType,
    StartDate: startDate,
    EndDate: endDate,
    TargetAmount: targetAmount,
    TargetQty: targetQty,
    Category: category,
    Notes: payload.Notes || null,
    CreatedBy: user ? user.id : null,
  })

  return hydrateTargetProgress(created)
}

/**
 * Updates an existing sales target (Admin / Manager only).
 */
exports.updateTarget = (id, payload = {}, ctx = {}) => {
  const user = ctx.user
  if (!canManageTargets(user)) {
    throw new ForbiddenError("You do not have permission to update sales targets (targets.manage)")
  }

  const targetId = Number(id)
  const existing = salesTargetRepo.getTargetById(targetId)
  if (!existing) {
    throw new Error("Sales target not found")
  }

  const startDate = payload.StartDate !== undefined ? payload.StartDate : existing.StartDate
  const endDate = payload.EndDate !== undefined ? payload.EndDate : existing.EndDate

  if (startDate > endDate) {
    throw new Error("StartDate cannot be after EndDate")
  }

  const category = payload.Category !== undefined ? String(payload.Category || "all").toLowerCase() : existing.Category
  if (!Object.values(CATEGORIES).includes(category)) {
    throw new Error(`Category must be one of: ${Object.values(CATEGORIES).join(", ")}`)
  }

  const targetAmount = payload.TargetAmount !== undefined ? Number(payload.TargetAmount) : existing.TargetAmount
  const targetQty = payload.TargetQty !== undefined ? (payload.TargetQty === null ? 0 : Number(payload.TargetQty)) : existing.TargetQty

  if (targetAmount < 0 || targetQty < 0) {
    throw new Error("Target amount and quantity must be non-negative numbers")
  }

  if (targetAmount === 0 && targetQty === 0) {
    throw new Error("At least a target revenue amount or target quantity must be specified")
  }

  const duplicate = salesTargetRepo.findDuplicateTarget(
    existing.SalesRepID,
    existing.PeriodType,
    startDate,
    category,
    targetId
  )
  if (duplicate) {
    throw new Error(`A ${existing.PeriodType} target for this representative (${category}) already exists starting on ${startDate}`)
  }

  const updated = salesTargetRepo.updateTarget(targetId, {
    StartDate: startDate,
    EndDate: endDate,
    Category: category,
    TargetAmount: targetAmount,
    TargetQty: targetQty,
    Notes: payload.Notes !== undefined ? payload.Notes : existing.Notes,
  })

  return hydrateTargetProgress(updated)
}

/**
 * Deletes a sales target (Admin / Manager only).
 */
exports.deleteTarget = (id, ctx = {}) => {
  const user = ctx.user
  if (!canManageTargets(user)) {
    throw new ForbiddenError("You do not have permission to delete sales targets (targets.manage)")
  }

  const targetId = Number(id)
  const result = salesTargetRepo.deleteTarget(targetId)
  if (result.changes === 0) {
    throw new Error("Sales target not found")
  }

  return { success: true }
}

/**
 * Returns eligible sales representatives for target assignment.
 */
exports.getSalesReps = () => {
  return salesTargetRepo.getEligibleSalesReps()
}

exports.resolvePeriodDates = resolvePeriodDates
exports.calculatePeriodDays = calculatePeriodDays
exports.computeDerivedBreakdown = computeDerivedBreakdown
exports.PERIOD_TYPES = PERIOD_TYPES
exports.ASSIGNABLE_PERIOD_TYPES = ASSIGNABLE_PERIOD_TYPES
exports.CATEGORIES = CATEGORIES
