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
      <div className="panel-header">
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
            Open Sales Order #{violation.SoID} →
          </button>
        )}
      </div>

      <dl className="detail-list">
        <div>
          <dt>Sales Order</dt>
          <dd>
            {onViewSO ? (
              <button
                type="button"
                className="violation-stat-so-link"
                onClick={() => onViewSO(violation.SoID)}
              >
                SO-#{violation.SoID}
              </button>
            ) : (
              <span>SO-#{violation.SoID}</span>
            )}
          </dd>
        </div>

        <div>
          <dt>SO Line ID</dt>
          <dd>{violation.SoTyreID ? `#${violation.SoTyreID}` : "Line N/A"}</dd>
        </div>

        <div>
          <dt>Tyre Master Record</dt>
          <dd>
            <strong>Tyre #{violation.TyreID}</strong>
            {tyreDesc ? <span className="secondary-text"> ({tyreDesc})</span> : null}
          </dd>
        </div>

        <div>
          <dt>Line Quantity</dt>
          <dd>
            <strong>{violation.Qty}</strong> units
          </dd>
        </div>

        <div>
          <dt>Unit Selling Price</dt>
          <dd>{formatMoney(violation.Price)}</dd>
        </div>

        <div>
          <dt>Total Line Value</dt>
          <dd className="font-bold">{formatMoney(totalValue)}</dd>
        </div>

        <div>
          <dt>Sales Representative</dt>
          <dd>{violation.ResponsibleUser || "—"}</dd>
        </div>

        <div>
          <dt>Created Timestamp</dt>
          <dd>{formatDate(violation.CreatedDateTime)}</dd>
        </div>
      </dl>
    </section>
  );
}

export default ViolationSummaryCard;
