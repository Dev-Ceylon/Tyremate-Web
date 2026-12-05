import { useArAgingReport } from "../hooks/useArAgingReport"
import { ArAgingHeader } from "../components/ArAgingHeader"
import { ArAgingOverviewCards } from "../components/ArAgingOverviewCards"
import { ArAgingDistributionBar } from "../components/ArAgingDistributionBar"
import { ArAgingCustomerTable } from "../components/ArAgingCustomerTable"

export default function ArAgingReportsPage() {
  const {
    asOfDate,
    setAsOfDate,
    search,
    setSearch,
    bucket,
    setBucket,
    onlyOverdue,
    setOnlyOverdue,
    onlyCreditHold,
    setOnlyCreditHold,
    sortBy,
    sortOrder,
    handleSort,
    report,
    loading,
    error,
    refresh,
    isExporting,
    exportCsv,
  } = useArAgingReport()

  return (
    <main className="app-shell report-page-shell">
      <ArAgingHeader
        asOfDate={asOfDate}
        onChangeAsOfDate={setAsOfDate}
        onRefresh={refresh}
        isRefreshing={loading}
        onExport={exportCsv}
        isExporting={isExporting}
      />

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !report ? (
        <section className="panel report-loading-panel">
          <p className="hero-text text-muted">Calculating customer receivables and aging buckets…</p>
        </section>
      ) : report ? (
        <>
          <ArAgingOverviewCards
            summary={report.summary}
            activeBucket={bucket}
            onSelectBucket={setBucket}
          />

          <ArAgingDistributionBar
            summary={report.summary}
            activeBucket={bucket}
            onSelectBucket={setBucket}
          />

          <ArAgingCustomerTable
            customers={report.customers}
            filteredSummary={report.filteredSummary}
            search={search}
            bucket={bucket}
            onlyOverdue={onlyOverdue}
            onlyCreditHold={onlyCreditHold}
            sortBy={sortBy}
            sortOrder={sortOrder}
            loading={loading}
            onSearchChange={setSearch}
            onBucketChange={setBucket}
            onOnlyOverdueChange={setOnlyOverdue}
            onOnlyCreditHoldChange={setOnlyCreditHold}
            onSort={handleSort}
          />
        </>
      ) : null}
    </main>
  )
}
