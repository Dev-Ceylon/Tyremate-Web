import type { ViolationGroup } from "../models/violation";

interface ViolationSummaryCardProps {
  violation: ViolationGroup;
  totalValue: number;
  formatMoney: (amount: number) => string;
  formatDate: (date: string | null | undefined) => string;
  onViewSO?: (soId: number) => void;
}

export function ViolationSummaryCard({
  violation,
  totalValue,
  formatMoney,
  formatDate,
  onViewSO,
}: ViolationSummaryCardProps) {
  const tyreDesc = [violation.TyreSize, violation.TyrePattern].filter(Boolean).join(" - ");

  return (
    <section className="info-panel panel panel-strong">
      <div className="panel-header violation-card-header">
        <div>
          <h2>Order &amp; Inventory Line Item Context</h2>
          <p className="secondary-text">Detailed transactional link to the underlying sales order and product record.</p>
        </div>
        {onViewSO && (
          <button
            type="button"
            className="secondary-action"
            onClick={() => onViewSO(violation.SoID)}
          >
            <span>Open Sales Order #{violation.SoID}</span>
            <span className="violation-arrow-icon" aria-hidden="true">↗</span>
          </button>
        )}
      </div>

      <div className="violation-context-grid">
        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">📋</span>
            Sales Order
          </span>
          <span className="violation-context-val">
            {onViewSO ? (
              <button
                type="button"
                className="violation-pill-link"
                onClick={() => onViewSO(violation.SoID)}
              >
                <span>SO-#{violation.SoID}</span>
                <span className="violation-arrow-icon" aria-hidden="true">↗</span>
              </button>
            ) : (
              <span>SO-#{violation.SoID}</span>
            )}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">🔢</span>
            SO Line ID
          </span>
          <span className="violation-context-val">
            {violation.SoTyreID ? `#${violation.SoTyreID}` : "Line N/A"}
          </span>
        </div>

        <div className="violation-context-row">
          <span className="violation-context-key">
            <span className="violation-context-key-icon" aria-hidden="true">🛞</span>
            Tyre Master Record
          </span>
          <span className="violation-context-val" title={tyreDesc || undefined}>
            <span>Tyre #{violation.TyreID}</span>
            {tyreDesc ? <span className="secondary-text">({tyreDesc})</span> : null}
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
