import { useApAgingReport } from "../hooks/useApAgingReport"
import { ApAgingHeader } from "../components/ApAgingHeader"
import { ApAgingOverviewCards } from "../components/ApAgingOverviewCards"
import { ApAgingDistributionBar } from "../components/ApAgingDistributionBar"
import { ApAgingSupplierTable } from "../components/ApAgingSupplierTable"

export default function ApAgingReportsPage() {
  const {
    asOfDate,
    setAsOfDate,
    search,
    setSearch,
    bucket,
    setBucket,
    category,
    setCategory,
    onlyOverdue,
    setOnlyOverdue,
    sortBy,
    sortOrder,
    handleSort,
    report,
    loading,
    error,
    refresh,
    isExporting,
    exportCsv,
  } = useApAgingReport()

  return (
    <main className="app-shell report-page-shell">
      <ApAgingHeader
        asOfDate={asOfDate}
        onChangeAsOfDate={setAsOfDate}
        onRefresh={() => void refresh()}
        isRefreshing={loading}
        onExport={() => void exportCsv()}
        isExporting={isExporting}
      />

      {error ? (
        <section className="panel report-error-panel">
          <p className="hero-text text-danger">{error}</p>
        </section>
      ) : null}

      {loading && !report ? (
        <section className="panel report-loading-panel">
          <p className="hero-text text-muted">Calculating supplier payables and aging buckets…</p>
        </section>
      ) : report ? (
        <>
          <ApAgingOverviewCards
            summary={report.summary}
            activeBucket={bucket}
            onSelectBucket={setBucket}
          />

          <ApAgingDistributionBar
            summary={report.summary}
            activeBucket={bucket}
            onSelectBucket={setBucket}
          />

          <ApAgingSupplierTable
            suppliers={report.suppliers}
            search={search}
            bucket={bucket}
            category={category}
            onlyOverdue={onlyOverdue}
            sortBy={sortBy}
            sortOrder={sortOrder}
            loading={loading}
            onSearchChange={setSearch}
            onBucketChange={setBucket}
            onCategoryChange={setCategory}
            onOnlyOverdueChange={setOnlyOverdue}
            onSort={handleSort}
          />
        </>
      ) : null}
    </main>
  )
}
