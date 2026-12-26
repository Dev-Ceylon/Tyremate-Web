import { useMemo } from "react"
import { Navigate } from "@/lib/router"
import PermissionGate from "../../../shared/components/PermissionGate"
import { useAuthorization } from "../../../shared/hooks/auth/useAuthorization"
import { FilterTabs } from "../../../shared/ui/filterTabs/FilterTabs"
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
              Manage Categories
            </button>
          </PermissionGate>
          <button type="button" className="secondary-action" onClick={vm.handleExportCsv}>
            Export CSV
          </button>
          <PermissionGate permission="expense.create">
            <button type="button" className="primary-action" onClick={vm.handleOpenCreate}>
              + Record Expense
            </button>
          </PermissionGate>
        </div>
      </section>

      <section className="catalog-kpi-strip">
        <article className="panel panel-strong opex-kpi-card">
          <span className="section-label">Total OPEX</span>
          <strong>{formatLkr(vm.summary.totalOpex)}</strong>
          <span className="secondary-text">{vm.summary.opexCount} operating entries</span>
        </article>
        <article className="panel panel-strong opex-kpi-card">
          <span className="section-label">Total CAPEX</span>
          <strong>{formatLkr(vm.summary.totalCapex)}</strong>
          <span className="secondary-text">{vm.summary.capexCount} capital acquisitions</span>
        </article>
        <article className="panel panel-strong opex-kpi-card">
          <span className="section-label">Pending Approval</span>
          <strong>{formatLkr(vm.summary.pendingAmount)}</strong>
          <span className="secondary-text">{vm.summary.pendingCount} awaiting approval</span>
        </article>
        <article className="panel panel-strong opex-kpi-card">
          <span className="section-label">Active CAPEX NBV</span>
          <strong>{formatLkr(vm.summary.activeCapexNetBookValue)}</strong>
          <span className="secondary-text">
            Dep: {formatLkr(vm.summary.monthlyDepreciationTotal)} / mo
          </span>
        </article>
      </section>

      <section className="table-panel panel panel-strong">
        <div className="table-panel-header">
          <h2>Expense &amp; Asset Ledger</h2>
        </div>

        <FilterTabs tabs={typeTabs} activeKey={vm.expenseType} onChange={vm.handleTabChange} />

        <div className="table-filter-controls">
          <input
            type="search"
            className="text-input"
            placeholder="Search voucher, title, vendor, asset…"
            aria-label="Search expenses"
            value={vm.searchInput}
            onChange={(e) => vm.setSearchInput(e.target.value)}
          />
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
