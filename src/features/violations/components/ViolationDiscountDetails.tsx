import type { ViolationGroup } from "../models/violation";

interface ViolationDiscountDetailsProps {
  violation: ViolationGroup;
  isOVMAX: boolean;
  totalValue: number;
  formatMoney: (amount: number) => string;
}

export function ViolationDiscountDetails({
  violation,
  isOVMAX,
  totalValue,
  formatMoney,
}: ViolationDiscountDetailsProps) {
  if (!isOVMAX || violation.MaxDiscountAllowed === null) return null;

  const maxAllowedPercent = violation.MaxDiscountAllowed ?? 0;
  const appliedPercent = violation.AppliedDiscount ?? 0;
  const excessPercent = violation.DiscountExcess ?? 0;

  const maxAllowedAmount = (totalValue * maxAllowedPercent) / 100;
  const appliedAmount = (totalValue * appliedPercent) / 100;
  const excessLossAmount = (totalValue * excessPercent) / 100;

  return (
    <section className="info-panel panel panel-strong">
      <div className="panel-header">
        <div>
          <h2>Discount Policy Analysis</h2>
          <p className="secondary-text">Authorized discount thresholds and margin variance breakdown.</p>
        </div>
        <span className="badge badge-violation ovmx">OVMAX</span>
      </div>

      <div className="violation-impact-grid">
        <div className="violation-impact-metric highlight">
          <span className="violation-impact-label">Authorized Max</span>
          <span className="violation-impact-val">{maxAllowedPercent}%</span>
        </div>
        <div className="violation-impact-metric">
          <span className="violation-impact-label">Applied Discount</span>
          <span className="violation-impact-val">{appliedPercent}%</span>
        </div>
        <div className="violation-impact-metric danger">
          <span className="violation-impact-label">Unauthorized Excess</span>
          <span className="violation-impact-val">+{excessPercent}%</span>
        </div>
      </div>

      <div className="violation-callout danger">
        <span className="violation-callout-icon" aria-hidden="true">⚠️</span>
        <div>
          <strong>Over-Discount Policy Alert:</strong> The applied discount of{" "}
          <strong>{appliedPercent}%</strong> exceeds the authorized maximum allowance of{" "}
          <strong>{maxAllowedPercent}%</strong> by <strong>{excessPercent}%</strong>, resulting in a margin variance of{" "}
          <strong>{formatMoney(excessLossAmount)}</strong> on this line item.
        </div>
      </div>

      <table className="violation-financial-table">
        <tbody>
          <tr>
            <td>Total Line Order Value (MRP with VAT)</td>
            <td>{formatMoney(totalValue)}</td>
          </tr>
          <tr>
            <td>Authorized Maximum Discount Amount ({maxAllowedPercent}%)</td>
            <td>{formatMoney(maxAllowedAmount)}</td>
          </tr>
          <tr>
            <td>Applied Discount Amount ({appliedPercent}%)</td>
            <td>{formatMoney(appliedAmount)}</td>
          </tr>
          <tr>
            <td className="text-danger font-bold">Excess Discount Impact (Margin Shortfall)</td>
            <td className="text-danger font-bold">{formatMoney(excessLossAmount)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

export default ViolationDiscountDetails;
