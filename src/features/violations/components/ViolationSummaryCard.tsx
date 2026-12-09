import type { ViolationGroup } from "../models/violation";
import { getViolationItem, getViolationSource } from "../utils/violationDisplay";

interface ViolationSummaryCardProps {
  violation: ViolationGroup;
  totalValue: number;
  formatMoney: (amount: number) => string;
  formatDate: (date: string | null | undefined) => string;
  onViewSO?: (soId: number) => void;
  onViewInquiry?: (inquiryId: number) => void;
}

export function ViolationSummaryCard({
  violation,
  totalValue,
  formatMoney,
  formatDate,
  onViewSO,
  onViewInquiry,
}: ViolationSummaryCardProps) {
  const source = getViolationSource(violation);
  const item = getViolationItem(violation);
  const canOpenSource =
    (source.kind === "inquiry" && source.id != null && Boolean(onViewInquiry)) ||
    (source.kind === "so" && source.id != null && Boolean(onViewSO));
  const handleOpenSource = () => {
    if (source.kind === "inquiry" && source.id != null) {
      onViewInquiry?.(source.id);
    } else if (source.kind === "so" && source.id != null) {
      onViewSO?.(source.id);
    }
  };
  const lineIdValue = source.kind === "inquiry"
    ? (violation.InquiryItemID ? `#${violation.InquiryItemID}` : "Line N/A")
    : (violation.SoTyreID ? `#${violation.SoTyreID}` : "Line N/A");

  return (
    <section className="info-panel panel panel-strong">
      <div className="panel-header violation-card-header">
        <div>
          <h2>{source.kind === "inquiry" ? "Inquiry & Inventory Line Item Context" : "Order & Inventory Line Item Context"}</h2>
          <p className="secondary-text">
            Detailed transactional link to the underlying {source.kind === "inquiry" ? "inquiry" : "sales order"} and product record.
          </p>
        </div>
        {canOpenSource && (
          <button
            type="button"
            className="secondary-action"
            onClick={handleOpenSource}
          >
            <span>{source.openLabel}</span>
            <span className="violation-arrow-icon" aria-hidden="true">↗</span>
          </button>
        )}
      </div>

      <div className="violation-context-grid">
        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">📋</span>
            {source.label}
          </span>
          <span className="violation-context-val">
            {canOpenSource ? (
              <button
                type="button"
                className="violation-pill-link"
                onClick={handleOpenSource}
              >
                <span>{source.code}</span>
                <span className="violation-arrow-icon" aria-hidden="true">↗</span>
              </button>
            ) : (
              <span>{source.code}</span>
            )}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">🔢</span>
            {source.kind === "inquiry" ? "Inquiry Line ID" : "SO Line ID"}
          </span>
          <span className="violation-context-val">
            {lineIdValue}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">{item.icon}</span>
            {item.label} Master Record
          </span>
          <span className="violation-context-val" title={item.subtitle || undefined}>
            <span>{item.title}</span>
            {item.subtitle ? <span className="secondary-text">({item.subtitle})</span> : null}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">📦</span>
            Line Quantity
          </span>
          <span className="violation-context-val font-bold">
            {violation.Qty} {violation.Qty === 1 ? "unit" : "units"}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">🏷️</span>
            Unit Selling Price
          </span>
          <span className="violation-context-val">
            {formatMoney(violation.Price)}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">💰</span>
            Total Line Value
          </span>
          <span className="violation-context-val font-bold violation-tile-value-highlight">
            {formatMoney(totalValue)}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">👤</span>
            Sales Representative
          </span>
          <span className="violation-context-val">
            <div className="violation-rep-chip">
              <span className="violation-rep-avatar">
                {(violation.ResponsibleUser || "U").charAt(0).toUpperCase()}
              </span>
              <span>{violation.ResponsibleUser || "—"}</span>
            </div>
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">📅</span>
            Created Timestamp
          </span>
          <span className="violation-context-val">
            {formatDate(violation.CreatedDateTime)}
          </span>
        </div>
      </div>
    </section>
  );
}

export default ViolationSummaryCard;
