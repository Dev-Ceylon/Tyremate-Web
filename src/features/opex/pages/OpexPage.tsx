import { useMemo } from "react"
import { Navigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
import { Icons } from "../../../shared/ui/icons/icon"
import { LoadingState } from "../../../shared/ui/progress"
import type { ExpenseStatus } from "../models/expense"
import { useOpexCapexPage } from "../hooks/useOpexCapexPage"
import { ExpenseTable } from "../components/ExpenseTable"
import { ExpenseFormDialog } from "../components/ExpenseFormDialog"
import { ExpenseDetailsDialog } from "../components/ExpenseDetailsDialog"
import { ExpenseCategoriesDialog } from "../components/ExpenseCategoriesDialog"

function formatLkr(value: number): string {
  return `Rs ${Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export default function OpexPage() {
  const { hasPermission } = useAuthorization()
  const canView = hasPermission("expense.view")
  const canApprove = hasPermission("expense.approve")

  const vm = useOpexCapexPage(canView)

  const typeTabs = useMemo(
    () => [
      { key: "ALL", label: "All Entries", badge: vm.summary.totalCount },
      { key: "OPEX", label: "OPEX (Operating)", badge: vm.summary.opexCount },
      { key: "CAPEX", label: "CAPEX (Capital)", badge: vm.summary.capexCount },
    ],
    [vm.summary.totalCount, vm.summary.opexCount, vm.summary.capexCount],
  )

  const categoryOptions = useMemo(
    () =>
      vm.expenseType === "ALL"
        ? vm.categories
        : vm.categories.filter((c) => c.ExpenseType === vm.expenseType),
    [vm.categories, vm.expenseType],
  )

  if (!canView) {
    return <Navigate to="/" replace />
  }

  return (
    <main className="app-shell">
      <section className="page-header panel">
        <div>
          <p className="eyebrow">Finance Workspace</p>
          <h1>Opex &amp; Capex</h1>
          <p className="hero-text">
            Track operating expenses, capital asset acquisitions, approvals, payments, and straight-line depreciation.
          </p>
        </div>
        <div className="header-actions">
          <PermissionGate permission="expense.manage_categories">
            <button type="button" className="secondary-action" onClick={vm.handleOpenCategories}>
              <Icons.Settings size={16} />
              <span>Manage Categories</span>
            </button>
          </PermissionGate>
          <button type="button" className="secondary-action" onClick={vm.handleExportCsv}>
            <Icons.FileText size={16} />
            <span>Export CSV</span>
          </button>
          <PermissionGate permission="expense.create">
            <button type="button" className="primary-action" onClick={vm.handleOpenCreate}>
              <Icons.Plus size={16} />
              <span>Record Expense</span>
            </button>
          </PermissionGate>
        </div>
      </section>

      <section className="catalog-kpi-strip" aria-label="OPEX and CAPEX summary">
        <article className="opex-kpi-card">
          <div className="opex-kpi-top">
            <span className="catalog-kpi-label">Total OPEX</span>
            <span className="opex-kpi-tag">{vm.summary.opexCount} entries</span>
          </div>
          <strong className="opex-kpi-value">{formatLkr(vm.summary.totalOpex)}</strong>
          <span className="secondary-text">Paid total: {formatLkr(vm.summary.paidTotal)}</span>
        </article>

        <article className="opex-kpi-card opex-kpi-card--capex">
          <div className="opex-kpi-top">
            <span className="catalog-kpi-label">Total CAPEX</span>
            <span className="opex-kpi-tag">{vm.summary.capexCount} assets</span>
          </div>
          <strong className="opex-kpi-value">{formatLkr(vm.summary.totalCapex)}</strong>
          <span className="secondary-text">Capitalized acquisitions</span>
        </article>

        <article className="opex-kpi-card opex-kpi-card--pending">
          <div className="opex-kpi-top">
            <span className="catalog-kpi-label">Pending Approval</span>
            <span className="opex-kpi-tag">{vm.summary.pendingCount} awaiting</span>
          </div>
          <strong className="opex-kpi-value">{formatLkr(vm.summary.pendingAmount)}</strong>
          <span className="secondary-text">
            Approved unpaid: {formatLkr(vm.summary.approvedUnpaidAmount)}
          </span>
        </article>

        <article className="opex-kpi-card opex-kpi-card--nbv">
          <div className="opex-kpi-top">
            <span className="catalog-kpi-label">Active CAPEX NBV</span>
            <span className="opex-kpi-tag">Straight-line</span>
          </div>
          <strong className="opex-kpi-value">{formatLkr(vm.summary.activeCapexNetBookValue)}</strong>
          <span className="secondary-text">
            Monthly dep: {formatLkr(vm.summary.monthlyDepreciationTotal)} / mo
          </span>
        </article>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="opex-ledger-header">
          <div>
            <h2>Expense &amp; Asset Ledger</h2>
          </div>
          <FilterTabs tabs={typeTabs} activeKey={vm.expenseType} onChange={vm.handleTabChange} />
        </div>

        <div className="opex-filter-bar">
          <div className="opex-filter-field opex-filter-field--search">
            <span className="filter-field-label">Search</span>
            <div className="opex-search-wrap">
              <Icons.Search size={15} className="opex-search-icon" />
              <input
                type="search"
                className="text-input opex-search-input"
                placeholder="Voucher, title, vendor, asset…"
                aria-label="Search expenses"
                value={vm.searchInput}
                onChange={(e) => vm.setSearchInput(e.target.value)}
              />
            </div>
          </div>

          <label className="opex-filter-field">
            <span className="filter-field-label">Status</span>
            <select
              className="text-input"
              aria-label="Filter by status"
              value={vm.statusFilter}
              onChange={(e) => {
                vm.setStatusFilter(e.target.value as "ALL" | ExpenseStatus)
                vm.setPage(1)
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="PAID">Paid</option>
              <option value="REJECTED">Rejected</option>
              <option value="VOID">Void</option>
            </select>
          </label>

          <label className="opex-filter-field">
            <span className="filter-field-label">Category</span>
            <select
              className="text-input"
              aria-label="Filter by category"
              value={vm.categoryId}
              onChange={(e) => {
                vm.setCategoryId(e.target.value)
                vm.setPage(1)
              }}
            >
              <option value="">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c.Id} value={c.Id}>
                  {c.Name}
                </option>
              ))}
            </select>
          </label>

          <label className="opex-filter-field">
            <span className="filter-field-label">Branch</span>
            <select
              className="text-input"
              aria-label="Filter by branch"
              value={vm.branchId}
              onChange={(e) => {
                vm.setBranchId(e.target.value)
                vm.setPage(1)
              }}
            >
              <option value="">All Branches</option>
              {vm.branches.map((b) => (
                <option key={b.Id} value={b.Id}>
                  {b.BranchName}
                </option>
              ))}
            </select>
          </label>

          <label className="opex-filter-field">
            <span className="filter-field-label">From</span>
            <input
              type="date"
              className="text-input"
              aria-label="From date"
              value={vm.fromDate}
              onChange={(e) => {
                vm.setFromDate(e.target.value)
                vm.setPage(1)
              }}
            />
          </label>

          <label className="opex-filter-field">
            <span className="filter-field-label">To</span>
            <input
              type="date"
              className="text-input"
              aria-label="To date"
              value={vm.toDate}
              onChange={(e) => {
                vm.setToDate(e.target.value)
                vm.setPage(1)
              }}
            />
          </label>

          <button type="button" className="secondary-action" onClick={vm.handleResetFilters}>
            Reset
          </button>
        </div>

        {vm.loading ? (
          <LoadingState message="Loading OPEX & CAPEX ledger…" />
        ) : vm.error ? (
          <p className="hero-text error-text">{vm.error}</p>
        ) : (
          <ExpenseTable
            items={vm.items}
            busyId={vm.busyId}
            page={vm.page}
            limit={vm.limit}
            totalCount={vm.totalCount}
            totalPages={vm.totalPages}
            onPageChange={vm.setPage}
            onLimitChange={vm.setLimit}
            onView={vm.handleOpenView}
            onEdit={vm.handleOpenEdit}
            onApprove={vm.handleApprove}
            onReject={vm.handleReject}
            onMarkPaid={vm.handleMarkPaid}
            onPrint={vm.handlePrintVoucher}
            onDelete={vm.handleDelete}
            onResetFilters={vm.handleResetFilters}
          />
        )}
      </section>

      <ExpenseFormDialog
        isOpen={vm.isFormOpen}
        editingEntry={vm.editingEntry}
        defaultType={vm.expenseType}
        categories={vm.categories}
        branches={vm.branches}
        bankDetails={vm.bankDetails}
        canApprove={canApprove}
        onClose={vm.handleCloseForm}
        onSaved={vm.handleSaved}
      />

      <ExpenseDetailsDialog
        entry={vm.viewingEntry}
        busyId={vm.busyId}
        onClose={vm.handleCloseView}
        onApprove={vm.handleApprove}
        onReject={vm.handleReject}
        onMarkPaid={vm.handleMarkPaid}
        onVoid={vm.handleVoid}
        onPrint={vm.handlePrintVoucher}
      />

      <ExpenseCategoriesDialog
        isOpen={vm.isCategoriesOpen}
        onClose={vm.handleCloseCategories}
      />
    </main>
  )
}
