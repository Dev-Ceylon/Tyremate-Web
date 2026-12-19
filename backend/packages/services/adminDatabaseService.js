const repo = require("../repositories/adminDatabaseRepository")
const { getMigrationStatus } = require("../database/migrationRunner")
const { MIGRATIONS } = require("../../platform/migrations.generated")
const { getMigrationReport } = require("../../platform/runtime")
const { runMasterDataSeed, runDevMasterDataFeed } = require("../database/masterDataSeeder")
const { runSeed, initializeLookupIds } = require("../database/seed")
const devTempLockService = require("./devTempLockService")

function isSuperAdmin(user) {
  if (!user) return false
  if (
    Array.isArray(user.roles) &&
    user.roles.some((r) => Number(r.roleId) === 0 || r.roleName === "Super Admin")
  ) {
    return true
  }
  if (Array.isArray(user.roleIds) && user.roleIds.some((id) => Number(id) === 0)) {
    return true
  }
  return user.username === "superadmin"
}

function isDevelopmentMode() {
  if (process.env.NODE_ENV === "production") return false
  if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test") return true
  try {
    const { app } = require("electron")
    if (app && typeof app.isPackaged === "boolean") {
      return !app.isPackaged
    }
  } catch {
    // ignore
  }
  return process.env.NODE_ENV !== "production"
}

function isSampleDataAllowed() {
  return isDevelopmentMode() || process.env.NEXT_PUBLIC_ALLOW_SAMPLE_DATA === "true"
}

exports.isSuperAdmin = isSuperAdmin
exports.isDevelopmentMode = isDevelopmentMode
exports.isSampleDataAllowed = isSampleDataAllowed

exports.getSchemaStatus = () => {
  const migrations = getMigrationStatus(repo.getConnection(), MIGRATIONS)
  const tables = repo.getUserTableNames()
  const report = getMigrationReport()
  return {
    migrations,
    pending: migrations.filter((m) => !m.applied).length,
    tables,
    lastRun: { applied: report.applied || [], failed: report.failed || [] },
  }
}

exports.getTableCounts = () => {
  return repo.getTableCounts()
}

exports.seedSampleData = async (options = {}) => {
  if (!isSampleDataAllowed()) {
    throw new Error("Loading sample master data is only allowed in development mode")
  }
  const master = await runMasterDataSeed({ force: true })
  const stock = options.includeStock ? await runDevMasterDataFeed({ force: true }) : null
  return { master, stock }
}

exports.wipeAllData = async (user, options = {}) => {
  if (!isSuperAdmin(user)) {
    throw new Error("Only a Super Admin can wipe all data from the database")
  }

  if (!isDevelopmentMode() && !options.force) {
    throw new Error("Wiping all database data is only allowed in development mode")
  }

  repo.setForeignKeys(false)
  try {
    const preserved = new Set(["schema_migrations", "schema_repeatable_migrations"])
    const allTables = repo.getUserTableNames()
    const tablesToWipe = allTables.filter((name) => !preserved.has(name))

    repo.wipeTables(tablesToWipe)

    await runSeed()
    initializeLookupIds()
    devTempLockService.invalidateCache()

    return {
      success: true,
      tablesWiped: tablesToWipe.length,
      message: "All database data has been completely deleted and initial system records restored.",
    }
  } finally {
    repo.setForeignKeys(true)
  }
}
